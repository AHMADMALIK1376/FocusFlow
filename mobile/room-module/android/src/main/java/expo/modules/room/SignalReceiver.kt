package expo.modules.room

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.bluetooth.le.BluetoothLeScanner
import android.bluetooth.le.ScanResult
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONObject

// Android calls this when it hears a room's signal, also with the app closed. It shows one notification per room.
class SignalReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    results(intent).mapNotNull(Signal::read).forEach { heard ->
      if (Rooms.note(context, heard)) show(context, heard)
    }
  }

  @Suppress("DEPRECATION")
  private fun results(intent: Intent): List<ScanResult> {
    val key = BluetoothLeScanner.EXTRA_LIST_SCAN_RESULT
    val list = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) intent.getParcelableArrayListExtra(key, ScanResult::class.java) else intent.getParcelableArrayListExtra(key)
    return list ?: emptyList()
  }

  @SuppressLint("DiscouragedApi") // the icon is made by the app's own settings, so it has no name here
  private fun show(context: Context, room: Signal.Heard) {
    val notifications = context.getSystemService(NotificationManager::class.java)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      notifications.createNotificationChannel(NotificationChannel(CHANNEL, "Sharing nearby", NotificationManager.IMPORTANCE_HIGH))
      Notification.Builder(context, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH)
    }
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(Rooms.link(context) + room.id)).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val tap = PendingIntent.getActivity(context, room.id.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    notifications.notify(
      room.id.hashCode(),
      builder
        .setSmallIcon(if (icon != 0) icon else context.applicationInfo.icon)
        .setContentTitle("${room.name.ifBlank { "Someone" }} is sharing nearby")
        .setContentText("Tap to see it")
        .setContentIntent(tap)
        .setAutoCancel(true)
        .build()
    )
  }

  private companion object {
    const val CHANNEL = "sharing-nearby"
  }
}

// What was heard with the app closed, kept on the phone so the test can show it later.
internal object Rooms {
  private const val KEEP = 20
  // Someone who keeps making up new rooms must not make the phone ring all day.
  private const val MOST = 5
  private const val WINDOW = 10 * 60 * 1000L

  private fun store(context: Context) = context.getSharedPreferences("room-signals", Context.MODE_PRIVATE)

  fun link(context: Context) = store(context).getString("link", "") ?: ""
  fun setLink(context: Context, link: String) = store(context).edit().putString("link", link).apply()

  // Where the tester says the phone is, so what is heard with the app closed is filed under the right place.
  fun setPlace(context: Context, place: String) = store(context).edit().putString("place", place).apply()

  // True when this room is new and should be told.
  @Synchronized
  fun note(context: Context, room: Signal.Heard): Boolean {
    val all = JSONObject(heard(context))
    val old = all.optJSONObject(room.id)
    val now = System.currentTimeMillis()
    val entry = (old ?: JSONObject().put("name", room.name).put("first", now).put("places", JSONObject()))
    entry.put("last", now)
    val places = entry.getJSONObject("places")
    val where = store(context).getString("place", null) ?: "not set"
    val here = places.optJSONObject(where) ?: JSONObject().put("first", now).put("strongest", room.strength)
    places.put(where, here.put("last", now).put("times", here.optInt("times") + 1).put("strongest", maxOf(here.getInt("strongest"), room.strength)))
    all.put(room.id, entry)
    val fresh = all.keys().asSequence().count { now - all.getJSONObject(it).getLong("first") < WINDOW }
    if (all.length() > KEEP) all.keys().asSequence().toList().minByOrNull { all.getJSONObject(it).getLong("last") }?.let(all::remove)
    store(context).edit().putString("heard", all.toString()).apply()
    return old == null && fresh <= MOST
  }

  fun heard(context: Context) = store(context).getString("heard", null) ?: "{}"
  fun forget(context: Context) = store(context).edit().remove("heard").apply()
}
