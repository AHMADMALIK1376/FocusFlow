package expo.modules.textreader

import android.content.Context
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.max
import kotlin.math.min

// Reads the words in a picture on the phone itself (Google ML Kit, no internet) and says where each one
// sits, so a timetable can be put back together row by row.
class TextReaderModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TextReader")

    AsyncFunction("read") { uri: String, promise: Promise ->
      val image = try {
        open(Uri.parse(uri))
      } catch (e: Exception) {
        promise.reject("ERR_OPEN_PICTURE", "This picture could not be opened.", e)
        return@AsyncFunction
      }
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      reader.process(image)
        .addOnSuccessListener { result ->
          promise.resolve(
            result.textBlocks.flatMap { it.lines }.flatMap { it.elements }.mapNotNull { word ->
              word.boundingBox?.let {
                mapOf("text" to word.text, "x0" to it.left, "y0" to it.top, "x1" to it.right, "y1" to it.bottom)
              }
            }
          )
        }
        .addOnFailureListener { promise.reject("ERR_READ_PICTURE", "This picture could not be read.", it) }
        .addOnCompleteListener { reader.close() }
    }
  }

  // Small portal text reads better when it is enlarged, and very large photos only cost memory.
  private fun open(uri: Uri): InputImage {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return InputImage.fromFilePath(context, uri)
    val source = ImageDecoder.createSource(context.contentResolver, uri)
    val picture = ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
      val longest = max(info.size.width, info.size.height)
      val scale = min(MAX_SIDE.toFloat() / longest, min(3f, max(1f, 2160f / info.size.width)))
      decoder.setTargetSize(max(1, (info.size.width * scale).toInt()), max(1, (info.size.height * scale).toInt()))
      decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
    }
    val plain = if (picture.config == Bitmap.Config.ARGB_8888) picture else picture.copy(Bitmap.Config.ARGB_8888, false)
    return InputImage.fromBitmap(plain, 0)
  }

  private companion object {
    const val MAX_SIDE = 4096
  }
}
