package expo.modules.focusalarm

import android.text.format.DateUtils
import org.json.JSONObject

// How each kind of alarm looks: the label at the top, the tag on the folder, the icon of its second detail,
// and what the mascot does. `scene` is its page in assets/alarm.
internal enum class Kind(val label: String, private val tag: String, val icon: Int, val doing: String) {
  WAKE("Wake-up alarm", "Wake up", R.drawable.alarm_school, "beating the drums"),
  CLASS("Class alarm", "Next class", R.drawable.alarm_school, "reading a book"),
  DEADLINE("Assignment alarm", "Due", R.drawable.alarm_book_open, "typing on a laptop"),
  EXAM("Exam alarm", "Exam", R.drawable.alarm_school, "filling in an exam paper"),
  DIGEST("Daily summary", "Today", R.drawable.alarm_square_kanban, "drinking a warm cup of tea"),
  ATTENDANCE("Attendance check", "Last class", R.drawable.alarm_book_open, "raising a hand in class"),
  MARKS("Marks check", "Your marks", R.drawable.alarm_award, "lifting a trophy"),
  ROUTINE("Routine alarm", "Daily routine", R.drawable.alarm_repeat, "holding a ringing clock"),
  LMS("New on your LMS", "New assignment", R.drawable.alarm_book_open, "opening a box with new work"),
  CHECKIN("Tomorrow check", "Tomorrow", R.drawable.alarm_graduation_cap, "holding a calendar under the moon");

  val scene = name.lowercase()

  fun tag(alarm: JSONObject) = alarm.optString("tag").ifEmpty {
    if ((this == DEADLINE || this == EXAM) && DateUtils.isToday(alarm.optLong("start"))) "$tag today" else tag
  }

  companion object {
    fun of(alarm: JSONObject) = entries.firstOrNull { it.scene == alarm.optString("kind") } ?: CLASS
  }
}
