package expo.modules.focusalarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

// Rings until it is stopped, snoozed, or RING_MS has passed. It runs in the foreground so Android keeps it going
// with the app closed, and its notification is what brings the alarm screen up over the lock screen.
class RingService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val giveUp = Runnable { missed(); end() }
  private var sound: Sound? = null
  private var awake: PowerManager.WakeLock? = null
  private var alarm: JSONObject? = null
  private val waiting = ArrayDeque<JSONObject>() // due while another one was ringing: each has its own question or class

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      RING -> {
        val due = JSONArray(intent.getStringExtra(ALARMS)!!)
        for (i in 0 until due.length()) waiting += due.getJSONObject(i)
        val now = alarm
        if (now == null) end() else foreground(now) // Android wants an answer to every start
      }
      SNOOZE -> { snooze(); end() }
      else -> end()
    }
    return START_NOT_STICKY
  }

  private fun foreground(alarm: JSONObject) {
    val notification = notification(alarm)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) startForeground(ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
    else startForeground(ID, notification)
  }

  private fun start(next: JSONObject) {
    alarm = next
    ringing = next
    foreground(next)
    awake?.release()
    awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "focusflow:alarm").apply { acquire(RING_MS + 5000) }
    val options = Alarms.options(this)
    sound?.stop()
    // In the middle of a call it stays quiet and only shakes the phone.
    val inCall = getSystemService(AudioManager::class.java).mode != AudioManager.MODE_NORMAL
    sound = Sound(this).apply { play(next.optString("tone").ifEmpty { options.optString("tone") }, options.optBoolean("vibrate", true) || inCall, loud = !inCall && (options.optBoolean("silent", true) || getSystemService(AudioManager::class.java).ringerMode == AudioManager.RINGER_MODE_NORMAL), grow = options.optBoolean("grow", true)) }
    playing = sound
    handler.removeCallbacks(giveUp)
    handler.postDelayed(giveUp, RING_MS)
    onChange?.invoke()
    // With the app open there is no lock screen to cover, so the alarm screen is opened directly. Android ignores this otherwise.
    if (options.optBoolean("full", true)) runCatching { startActivity(screen()) }
  }

  private fun snooze() {
    val now = System.currentTimeMillis()
    alarm?.let {
      val minutes = if (asks(it)) LATER else Alarms.options(this).optInt("snooze", 5)
      Alarms.add(this, JSONObject(it.toString()).apply { remove("repeat") }.put("at", now + minutes * 60000L))
    }
  }

  // Stops this one. The next one waiting starts to ring, or the service ends.
  private fun end() {
    handler.removeCallbacks(giveUp)
    waiting.removeFirstOrNull()?.let { return start(it) }
    sound?.stop()
    sound = null
    playing = null
    awake?.let { if (it.isHeld) it.release() }
    awake = null
    alarm = null
    ringing = null
    onChange?.invoke()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    waiting.clear()
    if (alarm != null) end()
    super.onDestroy()
  }

  private fun screen() = Intent(this, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
  private fun button(action: String, code: Int) =
    PendingIntent.getService(this, code, Intent(this, RingService::class.java).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

  private fun builder(channel: String, name: String, importance: Int): Notification.Builder {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      return Notification.Builder(this).setPriority(Notification.PRIORITY_MAX)
    }
    // Silent: the sound is played here, so it can loop and use the alarm volume.
    getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(channel, name, importance).apply { setSound(null, null) })
    return Notification.Builder(this, channel)
  }

  private fun icon() = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon

  private fun colour() = Colours(Alarms.options(this).optJSONObject("colours") ?: JSONObject()).brand

  private fun notification(alarm: JSONObject): Notification {
    val open = PendingIntent.getActivity(this, 2, screen(), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val note = builder("alarms", "Alarms", 4 /* high: shows over other apps */)
      .setSmallIcon(icon())
      .setColor(colour())
      .setContentTitle(alarm.optString("title"))
      .setContentText(listOf(chip(alarm), detail(alarm)).filter { it.isNotEmpty() }.joinToString(". "))
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setContentIntent(open)
      .addAction(Notification.Action.Builder(null, if (asks(alarm)) "Ask me later" else "Snooze", button(SNOOZE, 3)).build())
      .addAction(Notification.Action.Builder(null, "Stop", button(STOP, 4)).build())
    if (Alarms.options(this).optBoolean("full", true)) note.setFullScreenIntent(open, true)
    return note.build()
  }

  private fun missed() {
    val was = alarm ?: return
    val note = builder("missed-alarms", "Missed alarms", 3).setSmallIcon(icon()).setColor(colour()).setAutoCancel(true)
      .setContentTitle("Missed alarm: ${was.optString("title")}").setContentText(detail(was)).setContentIntent(Alarms.openApp(this)).build()
    getSystemService(NotificationManager::class.java).notify(ID + 1, note)
  }

  companion object {
    private const val ID = 7301
    private const val RING = "ring"
    private const val ALARMS = "alarms"
    const val LATER = 30 // minutes until a question is asked again
    const val SNOOZE = "snooze"
    const val STOP = "stop"
    private const val RING_MS = 3 * 60000L

    var ringing: JSONObject? = null // what the alarm screen shows
      private set
    var onChange: (() -> Unit)? = null
    private var playing: Sound? = null

    // Quiet, while the question stays on the screen.
    fun hush() { playing?.stop(); playing = null }

    // Two classes at the same time ring as one alarm that names both. Questions, and other kinds, ring one after the other.
    fun ring(context: Context, due: List<JSONObject>) {
      val rings = due.groupBy { if (asks(it)) it.optString("id") else it.optString("kind") }.values.map { same ->
        JSONObject(same.first().toString()).put("title", same.map { it.optString("title") }.distinct().joinToString(" and ")).also { if (it.optString("kind") == "wake") morning(context, it) }
      }
      val intent = Intent(context, RingService::class.java).setAction(RING).putExtra(ALARMS, JSONArray(rings).toString())
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
    }

    fun send(context: Context, action: String) {
      if (ringing != null) context.startService(Intent(context, RingService::class.java).setAction(action))
    }

    // A wake-up alarm says what the day holds, as far as the app knew it last.
    private fun morning(context: Context, alarm: JSONObject) {
      val today = Alarms.options(context).optJSONObject("mornings")?.optJSONObject(SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())) ?: return
      for (key in today.keys()) alarm.put(key, today.get(key))
    }

    fun asks(alarm: JSONObject) = (alarm.optJSONArray("answers")?.length() ?: 0) > 0

    // The small label on the folder. Empty when there is nothing to say.
    fun chip(alarm: JSONObject) = alarm.optString("chip").ifEmpty { if (alarm.optString("kind") == "wake") "" else startsIn(alarm) }

    fun detail(alarm: JSONObject) = listOf(alarm.optString("hours"), alarm.optString("place")).filter { it.isNotEmpty() }.joinToString(", ")

    private fun startsIn(alarm: JSONObject): String {
      val what = if (alarm.optString("kind") == "deadline") "Due" else "Starts"
      val minutes = Math.round((alarm.optLong("start") - System.currentTimeMillis()) / 60000.0)
      return when {
        minutes < 1 -> "$what now"
        minutes == 1L -> "$what in 1 minute"
        minutes < 60 -> "$what in $minutes minutes"
        minutes % 60 == 0L -> if (minutes == 60L) "$what in 1 hour" else "$what in ${minutes / 60} hours"
        else -> "$what in ${minutes / 60} h ${minutes % 60} min"
      }
    }
  }
}
