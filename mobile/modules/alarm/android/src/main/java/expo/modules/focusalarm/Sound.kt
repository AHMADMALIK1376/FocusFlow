package expo.modules.focusalarm

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator

// Plays a tone over and over at the phone's alarm volume, which is separate from silent mode and the media volume.
internal class Sound(private val context: Context) {
  private val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
  private val audio = context.getSystemService(AudioManager::class.java)
  private val handler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var focus: AudioFocusRequest? = null
  @Suppress("DEPRECATION")
  private val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator

  // loud: false plays nothing (the phone still shakes). grow: starts quiet and reaches full volume in 30 seconds.
  fun play(tone: String, vibrate: Boolean, loud: Boolean = true, grow: Boolean = false) {
    if (vibrate) shake()
    if (!loud) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attributes).build().also { audio.requestAudioFocus(it) }
    }
    runCatching {
      player = MediaPlayer().apply {
        setAudioAttributes(attributes)
        setDataSource(context, Uri.parse("android.resource://${context.packageName}/${TONES[tone] ?: R.raw.alarm_drums}"))
        isLooping = true
        prepare()
        start()
      }
      if (grow) louder(0)
    }
  }

  private fun louder(step: Int) {
    val volume = 0.12f + 0.88f * step / STEPS
    player?.setVolume(volume, volume) ?: return
    if (step < STEPS) handler.postDelayed({ louder(step + 1) }, 30000L / STEPS)
  }

  @Suppress("DEPRECATION")
  private fun shake() {
    val beat = longArrayOf(0, 350, 150, 350, 1150)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) vibrator.vibrate(VibrationEffect.createWaveform(beat, 0), attributes) else vibrator.vibrate(beat, 0, attributes)
  }

  fun stop() {
    handler.removeCallbacksAndMessages(null)
    runCatching { player?.stop() }
    player?.release()
    player = null
    vibrator.cancel()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) focus?.let { audio.abandonAudioFocusRequest(it) }
    focus = null
  }

  private companion object {
    const val STEPS = 60
    val TONES = mapOf(
      "drums" to R.raw.alarm_drums, "march" to R.raw.alarm_march, "school" to R.raw.alarm_school,
      "beep" to R.raw.alarm_beep, "chimes" to R.raw.alarm_chimes, "sunrise" to R.raw.alarm_sunrise,
    )
  }
}
