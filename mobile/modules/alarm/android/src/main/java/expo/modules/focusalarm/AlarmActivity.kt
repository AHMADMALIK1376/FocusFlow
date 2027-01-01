package expo.modules.focusalarm

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.SpannableString
import android.text.format.DateFormat
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONObject
import java.util.Date

// The alarm itself, over the lock screen: the time, the mascot, what it is for, and Snooze and Stop or the answers to
// its question. Drawn without React Native so it is there at once, also when the app was closed. Design: the K1 screens.
class AlarmActivity : Activity() {
  private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
  private val handler = Handler(Looper.getMainLooper())
  private lateinit var clock: TextView
  private lateinit var starts: TextView
  private var half = 0 // the colour of AM and PM
  private var scene: MascotView? = null
  private val tick = object : Runnable {
    override fun run() {
      val alarm = RingService.ringing ?: return
      clock.text = SpannableString(DateFormat.getTimeFormat(this@AlarmActivity).format(Date())).apply {
        val from = indexOfFirst { it.isWhitespace() }
        if (from > 0) for (span in listOf(RelativeSizeSpan(0.32f), ForegroundColorSpan(half))) setSpan(span, from, length, 0)
      }
      starts.text = RingService.chip(alarm)
      starts.visibility = if (starts.text.isEmpty()) View.GONE else View.VISIBLE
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
    scene?.close()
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
    scene?.close()
    scene = null
    val alarm = RingService.ringing ?: return finish()
    val options = Alarms.options(this)
    val kind = Kind.of(alarm)
    val c = Colours(options.optJSONObject("colours") ?: JSONObject())
    val plain = options.optString("background") == "plain"
    val asks = RingService.asks(alarm)
    val ink = if (plain) c.ink else c.logo
    // A small phone or large text: the drawing gives way first, and the page scrolls if that is not enough.
    val tight = resources.configuration.let { it.screenHeightDp < 700 || it.fontScale > 1.15f || it.orientation == Configuration.ORIENTATION_LANDSCAPE }

    val page = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; clipChildren = false; clipToPadding = false; setPadding(dp(16), dp(20), dp(16), dp(24)) }
    fun add(view: View, width: Int = WRAP_CONTENT, top: Int = 0, height: Int = WRAP_CONTENT, weight: Float = 0f) =
      page.addView(view, LinearLayout.LayoutParams(width, height, weight).apply { topMargin = dp(top) })

    val label = if (plain) c.brandInk else c.logo
    add(words(kind.label.uppercase(), 12.5f, label, heading).apply {
      setPadding(dp(14), dp(6), dp(14), dp(6))
      background = round(if (plain) faded(c.brand, 0.16f) else faded(c.logo, 0.2f), 40)
      icon(R.drawable.alarm_bell, label, 16)
    })
    clock = words("", 0f, ink, heading).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, if (tight) 56f else if (asks) 70f else 80f) // large already, so it does not grow with the phone's text size
      setShadowLayer(1f, 0f, dp(3).toFloat(), if (plain) c.highlight else faded(c.brandInk, 0.6f))
    }
    half = if (plain) c.brandInk else c.logo
    add(clock, MATCH_PARENT, 8)
    add(words(DateFormat.format(DateFormat.getBestDateTimePattern(resources.configuration.locales(), "EEEEMMMMd"), Date()).toString(), 14f, if (plain) c.muted else c.logo), MATCH_PARENT, 4)
    val mascot = MascotView(this, kind, options.optString("mascot"), if (plain) null else c.logo, c.own)
    scene = mascot
    add(mascot, MATCH_PARENT, 14, dp(if (tight) 200 else 280), 1f)
    add(folder(alarm, kind, c, plain), MATCH_PARENT, if (tight) -8 else -18)
    add(if (asks) answers(alarm, c, plain) else row(
      second("Snooze\n${options.optInt("snooze", 5)} minutes", c, plain) { RingService.send(this, RingService.SNOOZE) },
      main("Stop", c, plain) { RingService.send(this, RingService.STOP) }
    ), MATCH_PARENT, 20)

    val edges = if (plain) intArrayOf(c.canvas, c.canvas, c.canvas) else intArrayOf(c.heroStart, c.brand, c.brandInk)
    bars(edges)
    setContentView(ScrollView(this).apply {
      isFillViewport = true
      background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, edges)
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

  // The phone's own bars take the colours of the page, with dark icons on a light one.
  private fun bars(edges: IntArray) {
    @Suppress("DEPRECATION")
    window.statusBarColor = edges.first()
    @Suppress("DEPRECATION")
    window.navigationBarColor = edges.last()
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
    val both = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
    window.decorView.post { window.insetsController?.setSystemBarsAppearance(if (Color.luminance(edges.last()) > 0.5f) both else 0, both) }
  }

  // The folder card: a back with a tab, a sheet with the label, and a pocket with the name and the details.
  private fun folder(alarm: JSONObject, kind: Kind, c: Colours, plain: Boolean): View {
    starts = words("", 11.5f, c.brandInk).apply {
      setPadding(dp(9), dp(3), dp(9), dp(3))
      background = round(faded(c.brandInk, 0.14f), 20)
    }
    val sheet = LinearLayout(this).apply {
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(12), dp(8), dp(9), dp(20))
      background = round(c.surface, 10)
      addView(words(kind.tag(alarm).uppercase(), 12f, c.ink, heading).apply { gravity = Gravity.START or Gravity.CENTER_VERTICAL; icon(R.drawable.alarm_calendar_days, c.brandInk, 14) }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
      addView(starts)
    }
    val details = listOf("hours" to R.drawable.alarm_clock, "place" to kind.icon).filter { alarm.optString(it.first).isNotEmpty() }.map { (key, icon) ->
      words(alarm.optString(key), 13.5f, c.ink).apply { gravity = Gravity.START or Gravity.CENTER_VERTICAL; icon(icon, c.brandInk, 16) }
    }
    // Beside each other when they fit, otherwise under each other.
    val room = resources.displayMetrics.widthPixels - dp(32 + 32 + 16)
    val beside = details.sumOf { it.measure(0, 0); it.measuredWidth } <= room
    val pocket = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(16), dp(14), dp(16), dp(15))
      background = round(c.surface, 18)
      elevation = dp(3).toFloat()
      addView(words(alarm.optString("title"), 22f, c.ink, heading).apply { gravity = Gravity.START })
      if (details.isNotEmpty()) addView(LinearLayout(context).apply {
        orientation = if (beside) LinearLayout.HORIZONTAL else LinearLayout.VERTICAL
        for ((i, view) in details.withIndex()) addView(view, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply {
          topMargin = dp(if (beside || i == 0) 8 else 6)
          if (beside && i > 0) leftMargin = dp(16)
        })
      })
    }
    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      background = FolderBack(if (plain) c.folder else faded(c.logo, 0.72f), resources.displayMetrics.density)
      addView(sheet, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { setMargins(dp(10), dp(24), dp(10), 0) })
      addView(pocket, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = -dp(12) })
    }
  }

  // The answers to a question, two in a row, and one to be asked again later.
  private fun answers(alarm: JSONObject, c: Colours, plain: Boolean): View {
    val list = alarm.getJSONArray("answers")
    val buttons = List(list.length()) { i ->
      val answer = list.getJSONObject(i)
      val press = { answer(answer.optString("url")) }
      if (i == 0) main(answer.optString("label"), c, plain, press) else second(answer.optString("label"), c, plain, press)
    } + second("Ask me later", c, plain) { RingService.send(this, RingService.SNOOZE) }
    val rows = when (buttons.size) { 2 -> buttons.chunked(1); else -> buttons.chunked(2) }
    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      for ((i, row) in rows.withIndex()) addView(row(*row.toTypedArray()), LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(if (i > 0) 10 else 0) })
    }
  }

  // Stops the alarm. An answer the app has to save, or a page to fill in, opens the app there once the phone is unlocked.
  private fun answer(url: String) {
    if (url.isNotEmpty()) {
      val open = Intent(Intent.ACTION_VIEW, Uri.parse("focusflow://$url")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      val app = applicationContext
      val locked = getSystemService(KeyguardManager::class.java).isKeyguardLocked
      if (locked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        // The question stays until the phone is unlocked, so a changed mind loses nothing. The sound stops at once.
        RingService.hush()
        getSystemService(KeyguardManager::class.java).requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
          override fun onDismissSucceeded() { app.startActivity(open); RingService.send(app, RingService.STOP) }
        })
        return
      }
      app.startActivity(open)
    }
    RingService.send(this, RingService.STOP)
  }

  private fun row(vararg buttons: View) = LinearLayout(this).apply {
    orientation = LinearLayout.HORIZONTAL
    isBaselineAligned = false
    clipChildren = false
    for ((i, button) in buttons.withIndex()) addView(button, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f).apply { if (i > 0) leftMargin = dp(12) })
  }

  private fun main(words: String, c: Colours, plain: Boolean, press: () -> Unit) =
    if (plain) button(words, intArrayOf(c.heroStart, c.brand), c.onBrand, null, press) else button(words, intArrayOf(c.surface, c.surface), c.brandInk, null, press)
  private fun second(words: String, c: Colours, plain: Boolean, press: () -> Unit) =
    if (plain) button(words, intArrayOf(c.surface, c.surface), c.ink, null, press).apply { elevation = dp(2).toFloat() }
    else button(words, faded(c.logo, 0.22f).let { intArrayOf(it, it) }, c.logo, faded(c.logo, 0.6f), press)

  private fun round(colour: Int, corner: Int) = GradientDrawable().apply { setColor(colour); cornerRadius = dp(corner).toFloat() }

  private fun TextView.icon(id: Int, colour: Int, size: Int) {
    val picture = resources.getDrawable(id, theme).mutate().apply { setTint(colour); setBounds(0, 0, dp(size), dp(size)) }
    setCompoundDrawablesRelative(picture, null, null, null)
    compoundDrawablePadding = dp(6)
  }

  private fun button(words: String, fill: IntArray, ink: Int, edge: Int?, press: () -> Unit): View = words(words, 17f, ink, heading).apply {
    minHeight = dp(56)
    setPadding(dp(12), dp(10), dp(12), dp(10))
    val shape = GradientDrawable(GradientDrawable.Orientation.TL_BR, fill).apply { cornerRadius = dp(31).toFloat(); if (edge != null) setStroke(dp(2), edge) }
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
  val onBrand = of("onBrand", Color.WHITE)
  val canvas = of("canvas", Color.WHITE)
  val muted = of("muted", Color.DKGRAY)
  val highlight = of("highlight", Color.TRANSPARENT)
  val own = of("own", Recolour.CORAL) // the brand colour as chosen: Flo wears it
  val folder = of("folder", Color.LTGRAY)
}
