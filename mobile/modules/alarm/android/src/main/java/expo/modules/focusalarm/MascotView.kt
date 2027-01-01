package expo.modules.focusalarm

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.os.SystemClock
import android.provider.Settings
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import java.io.ByteArrayOutputStream
import java.util.Locale
import kotlin.math.min

// The student's mascot doing something different for each kind of alarm. The moving pictures are small pages in
// assets/alarm, drawn by the phone's web view. Until one is ready, or if the phone cannot show it, the mascot stands still.
@SuppressLint("ViewConstructor")
internal class MascotView(context: Context, kind: Kind, mascot: String, circle: Int?, private val own: Int) : FrameLayout(context) {
  private val id = if (runCatching { context.assets.open("alarm/faces/$mascot.webp").close() }.isSuccess) mascot else "flo"
  private val faces: Bitmap? = runCatching {
    if (id == "flo") Recolour.flo(context, own) else context.assets.open("alarm/faces/$id.webp").use { BitmapFactory.decodeStream(it) }
  }.getOrNull()
  private val still = Standing(context, id, faces)
  private var page: WebView? = null

  init {
    clipChildren = false
    contentDescription = "Your study buddy, ${kind.doing}"
    if (circle != null) addView(Circle(context, circle))
    addView(still)
    // Some phones have no web view, or one that is being updated just now.
    runCatching { open(kind) }
  }

  @SuppressLint("SetJavaScriptEnabled") // our own page from inside the app; its script only picks the mascot
  private fun open(kind: Kind) {
    val web = WebView(context)
    page = web
    web.setBackgroundColor(Color.TRANSPARENT)
    web.isVerticalScrollBarEnabled = false
    web.isHorizontalScrollBarEnabled = false
    web.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    web.settings.javaScriptEnabled = true
    web.settings.blockNetworkLoads = true
    web.webViewClient = object : WebViewClient() {
      override fun onPageCommitVisible(view: WebView, url: String) { still.visibility = View.INVISIBLE }
      override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { close(); return true }
    }
    if (id == "flo" && own != Recolour.CORAL && faces != null) web.addJavascriptInterface(Picture(faces), "Flo")
    addView(web)
    val colour = if (own == Recolour.CORAL) "" else String.format(Locale.US, "&c=%06x", own and 0xFFFFFF)
    web.loadUrl("file:///android_asset/alarm/${kind.scene}.html?m=$id$colour")
  }

  // Hands the page Flo's picture in the student's colour: a page from the app's assets can only read the coral file.
  private class Picture(private val faces: Bitmap) {
    @JavascriptInterface
    fun get(): String {
      val png = ByteArrayOutputStream().also { faces.compress(Bitmap.CompressFormat.PNG, 100, it) }
      return "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP)
    }
  }

  fun close() {
    still.visibility = View.VISIBLE
    page?.let { removeView(it); it.destroy() }
    page = null
  }

  // Everything is drawn on the design's board of 320 by 300, as large as the room allows, standing on the folder below.
  override fun onMeasure(width: Int, height: Int) {
    super.onMeasure(width, height)
    val scale = min(measuredWidth / 320f, measuredHeight / 300f)
    for (i in 0 until childCount) {
      (getChildAt(i).layoutParams as LayoutParams).gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
      getChildAt(i).measure(MeasureSpec.makeMeasureSpec((320 * scale).toInt(), MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec((300 * scale).toInt(), MeasureSpec.EXACTLY))
    }
  }

  // A light circle with rings running out of it. Only on the coral background, where a coral mascot would be hard to see.
  private class Circle(context: Context, private val colour: Int) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val moves = Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) != 0f // "Remove animations"

    override fun onDraw(canvas: Canvas) {
      canvas.scale(width / 320f, width / 320f)
      paint.style = Paint.Style.STROKE
      paint.strokeWidth = 3f
      if (moves) for (i in 0..2) {
        val grown = (SystemClock.uptimeMillis() % 1800 / 1800f + i / 3f) % 1
        paint.color = faded(colour, 0.44f * (1 - grown))
        canvas.drawCircle(160f, 132f, 118f * (1 + 0.7f * grown), paint)
      }
      paint.style = Paint.Style.FILL
      paint.color = colour
      canvas.drawCircle(160f, 132f, 118f, paint)
      if (moves) postInvalidateOnAnimation()
    }
  }

  // The mascot alone, where the moving page shows it. A picture holds two faces side by side; Flo's is taller.
  private class Standing(context: Context, id: String, private val faces: Bitmap?) : View(context) {
    private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val box = if (id == "flo") RectF(60f, 4f, 260f, 248f) else RectF(25f, -50f, 295f, 220f)

    override fun onDraw(canvas: Canvas) {
      val picture = faces ?: return
      canvas.scale(width / 320f, width / 320f)
      canvas.drawBitmap(picture, Rect(0, 0, picture.width / 2, picture.height), box, paint)
    }
  }
}
