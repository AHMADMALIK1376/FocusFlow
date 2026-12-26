package expo.modules.focusalarm

import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.drawable.Drawable

// The back of a folder card: a panel with rounded corners and a slanted tab at the top left (as in ui/Folder.js).
internal class FolderBack(colour: Int, private val density: Float) : Drawable() {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = colour }

  override fun draw(canvas: Canvas) {
    val w = bounds.width() / density
    val h = bounds.height() / density
    val shape = Path().apply {
      moveTo(0f, 12f); quadTo(0f, 0f, 12f, 0f); lineTo(84f, 0f); quadTo(90f, 0f, 93.5f, 4.5f); lineTo(99f, 12f); quadTo(102f, 15f, 108f, 15f)
      lineTo(w - 20, 15f); quadTo(w, 15f, w, 35f); lineTo(w, h - 20); quadTo(w, h, w - 20, h); lineTo(20f, h); quadTo(0f, h, 0f, h - 20)
      close()
    }
    canvas.save()
    canvas.translate(bounds.left.toFloat(), bounds.top.toFloat())
    canvas.scale(density, density)
    canvas.drawPath(shape, paint)
    canvas.restore()
  }

  override fun setAlpha(alpha: Int) { paint.alpha = alpha }
  override fun setColorFilter(filter: ColorFilter?) { paint.colorFilter = filter }
  @Deprecated("Deprecated in Java")
  override fun getOpacity() = PixelFormat.TRANSLUCENT
}
