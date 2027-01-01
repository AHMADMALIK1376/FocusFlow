package expo.modules.focusicon

import android.app.Activity
import android.app.Application
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED
import android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED
import android.os.Bundle
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The app's icon in the student's colour. Android cannot paint an icon, only choose between ready-made ones: each is a
// second name for the app in the manifest (plugins/with-app-icons.js), and exactly one of them is switched on.
// The switch waits until the app is left, because some phones close an app whose icon changes.
class AppIconModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FocusAppIcon")

    AsyncFunction("wear") { name: String ->
      val context = appContext.reactContext ?: return@AsyncFunction
      context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putString(WANTED, name).apply()
    }

    OnCreate { (appContext.reactContext?.applicationContext as? Application)?.registerActivityLifecycleCallbacks(leaving) }
    OnDestroy { (appContext.reactContext?.applicationContext as? Application)?.unregisterActivityLifecycleCallbacks(leaving) }
  }

  private val leaving = object : Application.ActivityLifecycleCallbacks {
    override fun onActivityStopped(activity: Activity) {
      if (activity.javaClass.simpleName == "MainActivity" && !activity.isChangingConfigurations) runCatching { change(activity.applicationContext) }
    }
    override fun onActivityCreated(activity: Activity, saved: Bundle?) {}
    override fun onActivityStarted(activity: Activity) {}
    override fun onActivityResumed(activity: Activity) {}
    override fun onActivityPaused(activity: Activity) {}
    override fun onActivitySaveInstanceState(activity: Activity, out: Bundle) {}
    override fun onActivityDestroyed(activity: Activity) {}
  }

  // The new icon goes on before the old one goes off, so the app is never without one.
  private fun change(context: Context) {
    val wanted = context.getSharedPreferences(FILE, Context.MODE_PRIVATE).getString(WANTED, null) ?: return
    val manager = context.packageManager
    @Suppress("DEPRECATION")
    val names = manager.getPackageInfo(context.packageName, PackageManager.GET_ACTIVITIES or PackageManager.MATCH_DISABLED_COMPONENTS)
      .activities.orEmpty().map { it.name }.filter { it.substringAfterLast('.').startsWith(PREFIX) }
    val next = names.find { it.endsWith(".$PREFIX$wanted") } ?: return
    for (name in listOf(next) + (names - next)) {
      val part = ComponentName(context.packageName, name)
      val want = name == next
      val isOn = when (manager.getComponentEnabledSetting(part)) {
        COMPONENT_ENABLED_STATE_ENABLED -> true
        COMPONENT_ENABLED_STATE_DISABLED -> false
        else -> name.endsWith(".$PREFIX$FIRST") // as written in the manifest
      }
      if (isOn != want) manager.setComponentEnabledSetting(part, if (want) COMPONENT_ENABLED_STATE_ENABLED else COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
    }
  }

  private companion object {
    const val FILE = "focus_app_icon"
    const val WANTED = "wanted"
    const val PREFIX = "Icon_"
    const val FIRST = "coral_cream"
  }
}
