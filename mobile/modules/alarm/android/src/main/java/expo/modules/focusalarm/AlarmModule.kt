package expo.modules.focusalarm

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

// What the app can ask for: see src/lib/alarms.js.
class AlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val handler = Handler(Looper.getMainLooper())
  private var sample: Sound? = null
  private val hush = Runnable { sample?.stop(); sample = null }

  override fun definition() = ModuleDefinition {
    Name("FocusAlarm")

    AsyncFunction("set") { week: String, options: String ->
      Alarms.saveOptions(context, options)
      Alarms.replaceWeek(context, week)
    }

    AsyncFunction("add") { alarm: String, options: String ->
      Alarms.saveOptions(context, options)
      Alarms.add(context, JSONObject(alarm))
    }

    AsyncFunction("setWakes") { wakes: String, options: String ->
      Alarms.saveOptions(context, options)
      Alarms.replaceWakes(context, wakes)
    }

    AsyncFunction("clear") { keepWakes: Boolean ->
      if (!keepWakes) RingService.send(context, RingService.STOP)
      Alarms.clear(context, keepWakes)
    }

    // Which of the phone's own settings still stand in the way.
    AsyncFunction("status") {
      val notifications = context.getSystemService(NotificationManager::class.java)
      mapOf(
        "exact" to Alarms.allowed(context),
        "fullScreen" to (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || notifications.canUseFullScreenIntent()),
        "notifications" to notifications.areNotificationsEnabled(),
        "volume" to (context.getSystemService(AudioManager::class.java).getStreamVolume(AudioManager.STREAM_ALARM) > 0)
      )
    }

    AsyncFunction("openSettings") { which: String ->
      val app = Uri.parse("package:${context.packageName}")
      val page = when {
        which == "exact" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app)
        which == "fullScreen" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE -> Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, app)
        which == "volume" -> Intent(Settings.ACTION_SOUND_SETTINGS)
        else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app)
      }
      try {
        context.startActivity(page.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (_: ActivityNotFoundException) {
        context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }

    // A few seconds of a tone, to choose one.
    AsyncFunction("preview") { tone: String ->
      handler.post {
        handler.removeCallbacks(hush)
        hush.run()
        sample = Sound(context).apply { play(tone, false) }
        handler.postDelayed(hush, 6000)
      }
      Unit
    }

    AsyncFunction("stopPreview") {
      handler.post(hush)
      Unit
    }

    OnDestroy { handler.post(hush) }
  }
}
