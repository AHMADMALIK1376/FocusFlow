package expo.modules.focusalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

// Woken by Android when an alarm is due, and after a restart, an app update, a clock change or a new permission,
// when the next alarm has to be set again.
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Alarms.FIRE) {
      val due = Alarms.takeDue(context)
      if (due.isNotEmpty()) RingService.ring(context, due)
    }
    Alarms.schedule(context)
  }
}
