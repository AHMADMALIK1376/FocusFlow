package expo.modules.focusalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max

// The alarms waiting on this phone. The app hands over the coming week's; only the next one is set with Android,
// and each one sets the one after it. Saved, so they come back after a restart or an update.
//
// An alarm: { id, at (when it rings), start (when the class starts, or the work is due), kind (class, exam or deadline),
// title, hours, place }, times in milliseconds.
internal object Alarms {
  private const val WEEK = "week" // from the app: replaced each time the app looks at the timetable
  private const val EXTRA = "extra" // snoozed ones and the test: kept when the week is replaced
  private const val OPTIONS = "options" // { tone, vibrate, snooze, mascot, full, grow, silent, colours: { ... } }

  private fun prefs(context: Context) = context.getSharedPreferences("focus_alarm", Context.MODE_PRIVATE)
  private fun list(context: Context, key: String): List<JSONObject> {
    val saved = JSONArray(prefs(context).getString(key, "[]"))
    return List(saved.length()) { saved.getJSONObject(it) }
  }
  private fun save(context: Context, key: String, alarms: List<JSONObject>) =
    prefs(context).edit().putString(key, JSONArray(alarms).toString()).commit()

  fun options(context: Context) = JSONObject(prefs(context).getString(OPTIONS, "{}")!!)
  fun saveOptions(context: Context, options: String) = prefs(context).edit().putString(OPTIONS, options).commit()

  fun replaceWeek(context: Context, week: String) {
    prefs(context).edit().putString(WEEK, week).commit()
    schedule(context)
  }

  fun add(context: Context, alarm: JSONObject) {
    save(context, EXTRA, list(context, EXTRA).filter { it.optString("id") != alarm.optString("id") } + alarm)
    schedule(context)
  }

  fun clear(context: Context) {
    prefs(context).edit().clear().commit()
    schedule(context)
  }

  // The alarms that should be ringing now. They are taken off the list, and so are those whose class has started.
  fun takeDue(context: Context, now: Long = System.currentTimeMillis()): List<JSONObject> {
    val due = ArrayList<JSONObject>()
    for (key in listOf(WEEK, EXTRA)) {
      val (past, coming) = list(context, key).partition { it.getLong("at") <= now + EARLY_MS }
      if (past.isEmpty()) continue
      due += past.filter { stillUseful(it, now) }
      save(context, key, coming)
    }
    return due.sortedBy { it.getLong("start") }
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
    val next = (list(context, WEEK) + list(context, EXTRA)).filter { stillUseful(it, now) }.minOfOrNull { it.getLong("at") }
    if (next == null || !allowed(context)) {
      manager.cancel(fire)
      return
    }
    // setAlarmClock is the one that always rings on time, also when the phone is saving battery.
    manager.setAlarmClock(AlarmManager.AlarmClockInfo(max(next, now + 500), openApp(context)), fire)
  }

  fun openApp(context: Context): PendingIntent? = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
    PendingIntent.getActivity(context, 1, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  const val FIRE = "expo.modules.focusalarm.FIRE"
  private const val EARLY_MS = 2000L
  private const val GRACE_MS = 60000L
}
