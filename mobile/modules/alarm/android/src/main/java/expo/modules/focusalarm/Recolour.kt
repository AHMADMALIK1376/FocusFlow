package expo.modules.focusalarm

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import kotlin.math.abs

// Flo in the colour the student chose. The picture is drawn in coral; the other mascots keep their own colours.
internal object Recolour {
  const val CORAL = 0xFFEC706D.toInt()

  // Same sum as recolour() in src/theme/colour.js: a colour is some coral plus some white, and the coral part becomes the brand.
  fun of(colour: Int, brand: Int): Int {
    val r = Color.red(colour)
    val low = minOf(r, Color.green(colour), Color.blue(colour))
    val high = maxOf(r, Color.green(colour), Color.blue(colour))
    val part = (high - low) / (Color.red(CORAL) - Color.blue(CORAL)).toFloat()
    val white = high - part * Color.red(CORAL)
    fun one(x: Int) = Math.round(part * x + white).coerceIn(0, 255)
    return Color.argb(Color.alpha(colour), one(Color.red(brand)), one(Color.green(brand)), one(Color.blue(brand)))
  }

  // Two faces side by side, each half 270 wide. The white face with its pink cheeks is left alone, and so are the yellow
  // and green parts: only what is red or pink changes.
  fun flo(context: Context, brand: Int): Bitmap? {
    val picture = context.assets.open("alarm/faces/flo.webp").use {
      BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inMutable = true; inScaled = false })
    } ?: return null
    if (brand == CORAL) return picture
    val wide = picture.width
    val dots = IntArray(wide * picture.height)
    picture.getPixels(dots, 0, wide, 0, 0, wide, picture.height)
    for (i in dots.indices) {
      val dot = dots[i]
      val x = (i % wide % HALF - FACE_X) / FACE_W
      val y = (i / wide - FACE_Y) / FACE_H
      if (Color.alpha(dot) == 0 || x * x + y * y < 1f) continue
      val g = Color.green(dot)
      val b = Color.blue(dot)
      // Coral has as much green as blue, give or take: yellow and green do not.
      val spread = Color.red(dot) - minOf(g, b)
      if (spread > 6 && abs(g - b) * 4 < spread) dots[i] = of(dot, brand)
    }
    picture.setPixels(dots, 0, wide, 0, 0, wide, picture.height)
    return picture
  }

  private const val HALF = 270
  private const val FACE_X = 135f
  private const val FACE_Y = 187f
  private const val FACE_W = 71f
  private const val FACE_H = 60f
}
