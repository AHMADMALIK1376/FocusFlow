package expo.modules.focusalarm

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.os.SystemClock
import android.provider.Settings
import android.view.View
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.sin

// The student's mascot beating a drum, a stroke every 0.36 seconds like the drum tones. Each picture holds two faces
// side by side, and the face changes with the beat. The drum, sticks and arm colours are artwork, not app colours.
internal class DrummerView(context: Context, mascot: String, private val c: Colours) : View(context) {
  private class Buddy(val picture: Int, sleeve: String, hand: String) {
    val sleeve = Color.parseColor(sleeve)
    val hand = Color.parseColor(hand)
  }

  private val buddy = BUDDIES[mascot] ?: BUDDIES.getValue("flo")
  private val faces: Bitmap = BitmapFactory.decodeResource(resources, buddy.picture, BitmapFactory.Options().apply { inScaled = false })
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
  private val began = SystemClock.uptimeMillis()
  private val still = Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f // "Remove animations"
  private val from = Rect()
  private val box = RectF()
  private val path = Path()

  init { contentDescription = "Your study buddy beating a drum" }

  // The design's board: 320 wide and 300 high, as large as the room allows.
  override fun onDraw(canvas: Canvas) {
    val time = if (still) BEAT_MS * 0.5f else (SystemClock.uptimeMillis() - began).toFloat()
    val beats = time / BEAT_MS
    val swing = 1 - abs(beats % 2 - 1) // 0 to 1 and back: the left stick is down at 1, the right one at 0
    val scale = min(width / 320f, height / 300f)
    canvas.save()
    canvas.translate((width - 320 * scale) / 2, (height - 300 * scale) / 2)
    canvas.scale(scale, scale)
    disc(canvas, time)
    mascot(canvas, swing, beats.toInt() % 2)
    drum(canvas, if (still) 1f else 1 - 0.14f * abs(sin(beats * PI)).toFloat())
    arm(canvas, false, swing)
    arm(canvas, true, 1 - swing)
    canvas.restore()
    if (!still) postInvalidateOnAnimation()
  }

  private fun fill(colour: Int) { paint.style = Paint.Style.FILL; paint.color = colour }
  private fun line(colour: Int, width: Float) { paint.style = Paint.Style.STROKE; paint.color = colour; paint.strokeWidth = width }

  private fun disc(canvas: Canvas, time: Float) {
    if (!still) for (i in 0..2) {
      val grown = (time / 1800f + i / 3f) % 1
      line(faded(c.logo, 0.44f * (1 - grown)), 3f)
      canvas.drawCircle(160f, 132f, 118f * (1 + 0.7f * grown), paint)
    }
    fill(c.logo)
    canvas.drawCircle(160f, 132f, 118f, paint)
  }

  private fun mascot(canvas: Canvas, swing: Float, face: Int) {
    val half = faces.width / 2
    val flo = faces.height > half
    val wide = if (flo) 200f else 262f
    val tall = wide * faces.height / half
    val top = if (flo) 4f else 220f - tall // the busts end behind the drum
    from.set(face * half, 0, (face + 1) * half, faces.height)
    canvas.save()
    canvas.translate(0f, 5 * swing)
    canvas.rotate(-2 + 4 * swing, 160f, 236f)
    box.set(160 - wide / 2, top, 160 + wide / 2, top + tall)
    canvas.drawBitmap(faces, from, box, paint)
    canvas.restore()
  }

  private fun drum(canvas: Canvas, skin: Float) {
    fill(DRUM)
    shape { moveTo(66f, 214f); lineTo(66f, 268f); cubicTo(66f, 290f, 254f, 290f, 254f, 268f); lineTo(254f, 214f); close() }
    canvas.drawPath(path, paint)
    line(CREAM, 4f)
    shape { moveTo(68f, 232f); for (i in 1..6) lineTo(68f + i * 30.7f, if (i % 2 == 1) 280f else 236f) }
    canvas.drawPath(path, paint)
    fill(GOLD)
    shape { moveTo(64f, 262f); cubicTo(64f, 292f, 256f, 292f, 256f, 262f); lineTo(256f, 272f); cubicTo(256f, 300f, 64f, 300f, 64f, 272f); close() }
    canvas.drawPath(path, paint)
    shape { moveTo(62f, 212f); cubicTo(62f, 240f, 258f, 240f, 258f, 212f); lineTo(258f, 222f); cubicTo(258f, 251f, 62f, 251f, 62f, 222f); close() }
    canvas.drawPath(path, paint)
    fill(GOLD_LIGHT)
    box.set(62f, 190f, 258f, 232f)
    canvas.drawOval(box, paint)
    fill(SKIN)
    box.set(73f, 210f - 16 * skin, 247f, 210f + 16 * skin)
    canvas.drawOval(box, paint)
  }

  // down: 1 when the stick is on the skin, 0 at the top of the stroke.
  private fun arm(canvas: Canvas, right: Boolean, down: Float) {
    canvas.save()
    if (right) { canvas.translate(320f, 14f); canvas.scale(-1f, 1f) } else canvas.translate(0f, 14f)
    val up = 1 - down * down
    canvas.rotate(15 * up, 104f, 176f)
    line(buddy.sleeve, 21f)
    shape { moveTo(104f, 176f); cubicTo(78f, 186f, 62f, 190f, 58f, 172f) }
    canvas.drawPath(path, paint)
    canvas.rotate(-30 * up, 60f, 168f)
    line(WOOD_DARK, 7f)
    canvas.drawLine(50f, 160f, 128f, 206f, paint)
    line(WOOD, 3f)
    canvas.drawLine(52f, 160f, 124f, 202.5f, paint)
    fill(CREAM)
    canvas.drawCircle(129f, 206.5f, 7.5f, paint)
    line(WOOD_DARK, 2f)
    canvas.drawCircle(129f, 206.5f, 7.5f, paint)
    fill(buddy.hand)
    canvas.drawCircle(60f, 168f, 14f, paint)
    canvas.restore()
  }

  private inline fun shape(draw: Path.() -> Unit) { path.rewind(); path.draw() }

  private companion object {
    const val BEAT_MS = 360f
    val DRUM = Color.parseColor("#c94b48")
    val CREAM = Color.parseColor("#fff3dc")
    val GOLD = Color.parseColor("#ffd400")
    val GOLD_LIGHT = Color.parseColor("#ffe250")
    val SKIN = Color.parseColor("#fffdf9")
    val WOOD = Color.parseColor("#c98f57")
    val WOOD_DARK = Color.parseColor("#8a5a34")
    val BUDDIES = mapOf(
      "flo" to Buddy(R.drawable.alarm_flo, "#e8706c", "#e8706c"),
      "cap" to Buddy(R.drawable.alarm_cap, "#2f6b41", "#f7c39b"),
      "beard" to Buddy(R.drawable.alarm_beard, "#26262c", "#e9a578"),
      "sloth" to Buddy(R.drawable.alarm_sloth, "#b39b7f", "#8b7359"),
      "radio" to Buddy(R.drawable.alarm_radio, "#8a4a22", "#e8d9b8"),
      "rocket" to Buddy(R.drawable.alarm_rocket, "#d93a3f", "#f3ead2"),
      "goggle" to Buddy(R.drawable.alarm_goggle, "#ee7d1d", "#4a4746"),
      "toaster" to Buddy(R.drawable.alarm_toaster, "#8fc3f0", "#c8d0da"),
      "antenna" to Buddy(R.drawable.alarm_antenna, "#a5502c", "#5b3324"),
      "box" to Buddy(R.drawable.alarm_box, "#e2646c", "#f3ece1"),
      "violet" to Buddy(R.drawable.alarm_violet, "#a98be0", "#e6dcf5"),
    )
  }
}
