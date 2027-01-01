package expo.modules.focusalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import kotlin.math.max

// The alarms waiting on this phone. The app hands over the coming week's; only the next one is set with Android,
// and each one sets the one after it. Saved, so they come back after a restart or an update.
//
// An alarm: { id, at (when it rings), start (when the class starts, or the work is due), kind (see Kind.kt), title, hours, place,
// tag, chip, answers: [{ label, url }] }, times in milliseconds. `chip` replaces "Starts in 10 minutes". A wake-up alarm can have its own tone, and
// repeat: { hour, minute, days (1 is Sunday) }: it is set again each time, without the app.
internal object Alarms {
  private const val WEEK = "week" // from the app: replaced each time the app looks at the timetable
  private const val WAKES = "wakes" // the student's own wake-up alarms: replaced when one of them changes
  private const val EXTRA = "extra" // snoozed ones and the test: kept when the week is replaced
  private val LISTS = listOf(WEEK, WAKES, EXTRA)
  private const val OPTIONS = "options" // { tone, vibrate, snooze, mascot, background, full, grow, silent, colours: { ... }, mornings: { "2026-11-10": { chip, hours, place } } }

  private fun prefs(context: Context) = context.getSharedPreferences("focus_alarm", Context.MODE_PRIVATE)
  private fun list(context: Context, key: String): List<JSONObject> {
    val saved = JSONArray(prefs(context).getString(key, "[]"))
    return List(saved.length()) { saved.getJSONObject(it) }
  }
  private fun save(context: Context, key: String, alarms: List<JSONObject>) =
    prefs(context).edit().putString(key, JSONArray(alarms).toString()).commit()

  fun options(context: Context) = JSONObject(prefs(context).getString(OPTIONS, "{}")!!)
  // Just after it opens, the app does not know the timetable yet and sends no mornings: the ones from before stay.
  fun saveOptions(context: Context, options: String) {
    val next = JSONObject(options)
    if (!next.has("mornings")) options(context).optJSONObject("mornings")?.let { next.put("mornings", it) }
    prefs(context).edit().putString(OPTIONS, next.toString()).commit()
  }

  fun replaceWeek(context: Context, week: String) {
    prefs(context).edit().putString(WEEK, week).commit()
    schedule(context)
  }

  fun replaceWakes(context: Context, wakes: String) {
    prefs(context).edit().putString(WAKES, wakes).commit()
    schedule(context)
  }

  fun add(context: Context, alarm: JSONObject) {
    save(context, EXTRA, list(context, EXTRA).filter { it.optString("id") != alarm.optString("id") } + alarm)
    schedule(context)
  }

  fun clear(context: Context, keepWakes: Boolean) {
    if (keepWakes) prefs(context).edit().remove(WEEK).remove(EXTRA).commit() else prefs(context).edit().clear().commit()
    schedule(context)
  }

  // The alarms that should be ringing now. They are taken off the list, and so are those whose class has started.
  fun takeDue(context: Context, now: Long = System.currentTimeMillis()): List<JSONObject> {
    val due = ArrayList<JSONObject>()
    for (key in LISTS) {
      val (past, coming) = list(context, key).partition { it.getLong("at") <= now + EARLY_MS }
      if (past.isEmpty()) continue
      due += past.filter { stillUseful(it, now) }
      save(context, key, coming + past.mapNotNull { again(it, now) })
    }
    return due.sortedBy { it.getLong("start") }
  }

  // The next time of an alarm that repeats.
  private fun again(alarm: JSONObject, now: Long): JSONObject? {
    val rule = alarm.optJSONObject("repeat") ?: return null
    val days = rule.getJSONArray("days").let { d -> List(d.length()) { d.getInt(it) } }
    val time = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, rule.getInt("hour")); set(Calendar.MINUTE, rule.getInt("minute")); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }
    val after = max(now + EARLY_MS, alarm.getLong("at"))
    repeat(9) {
      if (time.timeInMillis > after && time.get(Calendar.DAY_OF_WEEK) in days) return JSONObject(alarm.toString()).put("at", time.timeInMillis).put("start", time.timeInMillis)
      time.add(Calendar.DAY_OF_YEAR, 1)
    }
    return null
  }

  // An alarm the phone slept through (it was off) still rings late, as long as the class has not begun.
  private fun stillUseful(alarm: JSONObject, now: Long) = max(alarm.getLong("start"), alarm.getLong("at") + GRACE_MS) > now

  fun allowed(context: Context) =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || context.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

  fun schedule(context: Context) {
    val manager = context.getSystemService(AlarmManager::class.java)
    val fire = PendingIntent.getBroadcast(
      context, 0, Intent(context, AlarmReceiver::class.java).setAction(FIRE), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val now = System.currentTimeMillis()
    // One that repeats and was slept through (the phone was off) moves on to its next day.
    val wakes = list(context, WAKES)
    if (wakes.any { !stillUseful(it, now) }) save(context, WAKES, wakes.mapNotNull { if (stillUseful(it, now)) it else again(it, now) })
    val next = LISTS.flatMap { list(context, it) }.filter { stillUseful(it, now) }.minOfOrNull { it.getLong("at") }
    if (next == null || !allowed(context)) {
      manager.cancel(fire)
      return
    }
    // setAlarmClock is the one that always rings on time, also when the phone is saving battery.
    manager.setAlarmClock(AlarmManager.AlarmClockInfo(max(next, now + 500), openApp(context)), fire)
  }

  // By the app's own name, not by its icon: the icon of today may be switched off when this is tapped (modules/app-icon).
  fun openApp(context: Context): PendingIntent? = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
    PendingIntent.getActivity(context, 1, it.setClassName(context, "${context.packageName}.MainActivity"), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  const val FIRE = "expo.modules.focusalarm.FIRE"
  private const val EARLY_MS = 2000L
  private const val GRACE_MS = 60000L
}
