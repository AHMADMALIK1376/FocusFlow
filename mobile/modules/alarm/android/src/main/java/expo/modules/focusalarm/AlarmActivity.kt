package expo.modules.focusalarm

import android.app.Activity
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.format.DateFormat
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
import android.view.WindowManager
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONObject
import java.util.Date

// The alarm itself, over the lock screen: the time, the mascot on the drum, what it is for, Snooze and Stop.
// Drawn without React Native so it is there at once, also when the app was closed. Design: screen K1.
class AlarmActivity : Activity() {
  private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
  private val handler = Handler(Looper.getMainLooper())
  private lateinit var clock: TextView
  private lateinit var starts: TextView
  private val tick = object : Runnable {
    override fun run() {
      val alarm = RingService.ringing ?: return
      clock.text = DateFormat.getTimeFormat(this@AlarmActivity).format(Date())
      starts.text = RingService.startsIn(alarm)
      handler.postDelayed(this, 1000)
    }
  }

  override fun onCreate(saved: Bundle?) {
    super.onCreate(saved)
    @Suppress("DEPRECATION")
    window.addFlags(
      WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
    )
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    }
    RingService.onChange = change
    show()
  }

  private val change: () -> Unit = { runOnUiThread { show() } }

  override fun onDestroy() {
    if (RingService.onChange === change) RingService.onChange = null
    handler.removeCallbacksAndMessages(null)
    super.onDestroy()
  }

  private fun font(id: Int) = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) resources.getFont(id) else Typeface.DEFAULT_BOLD
  private val heading by lazy { font(R.font.fredoka_bold) }
  private val body by lazy { font(R.font.poppins_semibold) }

  private fun words(text: String, size: Float, colour: Int, face: Typeface = body) = TextView(this).apply {
    this.text = text
    textSize = size
    setTextColor(colour)
    typeface = face
    gravity = Gravity.CENTER
    includeFontPadding = false
  }

  private fun show() {
    handler.removeCallbacksAndMessages(null)
    val alarm = RingService.ringing ?: return finish()
    val options = Alarms.options(this)
    val c = Colours(options.optJSONObject("colours") ?: JSONObject())
    // A small phone or large text: the drawing gives way first, and the page scrolls if that is not enough.
    val tight = resources.configuration.let { it.screenHeightDp < 700 || it.fontScale > 1.15f || it.orientation == Configuration.ORIENTATION_LANDSCAPE }

    val page = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; setPadding(dp(16), dp(20), dp(16), dp(24)) }
    fun add(view: View, width: Int = WRAP_CONTENT, top: Int = 0, height: Int = WRAP_CONTENT, weight: Float = 0f) =
      page.addView(view, LinearLayout.LayoutParams(width, height, weight).apply { topMargin = dp(top) })

    add(words(when (alarm.optString("kind")) { "exam" -> "EXAM ALARM"; "deadline" -> "DEADLINE ALARM"; "test" -> "TEST ALARM"; else -> "CLASS ALARM" }, 12.5f, c.logo, heading).apply {
      setPadding(dp(16), dp(7), dp(16), dp(7))
      background = GradientDrawable().apply { setColor(faded(c.logo, 0.2f)); cornerRadius = dp(40).toFloat() }
    })
    clock = words("", if (tight) 46f else 60f, c.logo, heading).apply { setShadowLayer(1f, 0f, dp(3).toFloat(), faded(c.brandInk, 0.6f)) }
    add(clock, MATCH_PARENT, 12)
    add(words(DateFormat.format(DateFormat.getBestDateTimePattern(resources.configuration.locales(), "EEEEMMMMd"), Date()).toString(), 14f, c.logo), MATCH_PARENT, 6)
    add(DrummerView(this, options.optString("mascot"), c), MATCH_PARENT, 14, dp(if (tight) 210 else 280), 1f)
    add(folder(alarm, c), MATCH_PARENT, if (tight) 0 else -14)

    val buttons = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; isBaselineAligned = false }
    val snooze = options.optInt("snooze", 5)
    buttons.addView(button("Snooze\n$snooze minutes", faded(c.logo, 0.22f), c.logo, faded(c.logo, 0.6f)) { RingService.send(this, RingService.SNOOZE) }, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f).apply { rightMargin = dp(6) })
    buttons.addView(button("Stop", c.surface, c.brandInk, null) { RingService.send(this, RingService.STOP) }, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f).apply { leftMargin = dp(6) })
    add(buttons, MATCH_PARENT, 20)

    setContentView(ScrollView(this).apply {
      isFillViewport = true
      background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(c.heroStart, c.brand, c.brandInk))
      addView(page, MATCH_PARENT, WRAP_CONTENT)
      setOnApplyWindowInsetsListener { v, insets ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
          v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
        }
        insets
      }
    })
    tick.run()
  }

  // The folder card: a back with a tab, a sheet with the label, and a pocket with the name, the time and the room.
  private fun folder(alarm: JSONObject, c: Colours): View {
    starts = words("", 11.5f, c.brandInk).apply {
      setPadding(dp(9), dp(3), dp(9), dp(3))
      background = GradientDrawable().apply { setColor(faded(c.brandInk, 0.14f)); cornerRadius = dp(20).toFloat() }
    }
    val tag = when (alarm.optString("kind")) { "exam" -> "EXAM"; "deadline" -> "DEADLINE"; "test" -> "TEST"; else -> "NEXT CLASS" }
    val sheet = LinearLayout(this).apply {
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(12), dp(8), dp(9), dp(20))
      background = GradientDrawable().apply { setColor(c.surface); cornerRadius = dp(10).toFloat() }
      addView(words(tag, 12f, c.ink, heading).apply { gravity = Gravity.START }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
      addView(starts)
    }
    val pocket = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(16), dp(15), dp(16), dp(16))
      background = GradientDrawable().apply { setColor(c.surface); cornerRadius = dp(18).toFloat() }
      elevation = dp(3).toFloat()
      addView(words(alarm.optString("title"), 22f, c.ink, heading).apply { gravity = Gravity.START })
      val detail = listOf(alarm.optString("hours"), alarm.optString("place")).filter { it.isNotEmpty() }.joinToString("  ·  ")
      if (detail.isNotEmpty()) addView(words(detail, 14f, c.ink).apply { gravity = Gravity.START; setPadding(0, dp(7), 0, 0) })
    }
    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      background = FolderBack(faded(c.logo, 0.72f), resources.displayMetrics.density)
      addView(sheet, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { setMargins(dp(10), dp(24), dp(10), 0) })
      addView(pocket, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = -dp(12) })
    }
  }

  private fun button(words: String, fill: Int, ink: Int, edge: Int?, press: () -> Unit): View = words(words, 18f, ink, heading).apply {
    minHeight = dp(64)
    setPadding(dp(12), dp(10), dp(12), dp(10))
    val shape = GradientDrawable().apply { setColor(fill); cornerRadius = dp(31).toFloat(); if (edge != null) setStroke(dp(2), edge) }
    background = RippleDrawable(ColorStateList.valueOf(faded(ink, 0.18f)), shape, null)
    isClickable = true
    isFocusable = true
    accessibilityDelegate = object : View.AccessibilityDelegate() {
      override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
        super.onInitializeAccessibilityNodeInfo(host, info)
        info.className = "android.widget.Button"
      }
    }
    setOnClickListener { press() }
  }

  @Suppress("DEPRECATION")
  private fun Configuration.locales() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) locales[0] else locale
}

internal fun faded(colour: Int, amount: Float) = Color.argb((amount * 255).toInt(), Color.red(colour), Color.green(colour), Color.blue(colour))

// The app's own colours, sent along with the alarms.
internal class Colours(private val from: JSONObject) {
  private fun of(name: String, otherwise: Int) = runCatching { Color.parseColor(from.getString(name)) }.getOrDefault(otherwise)
  val heroStart = of("heroStart", Color.GRAY)
  val brand = of("brand", Color.DKGRAY)
  val brandInk = of("brandInk", Color.BLACK)
  val surface = of("surface", Color.WHITE)
  val ink = of("ink", Color.BLACK)
  val logo = of("logo", Color.WHITE)
  val sun = of("sun", Color.YELLOW)
}
