# Days with no classes: papers, holidays, and the nights in between

## Problem (reported by the owner, during his own midterms)
1. Midterms are on. The university cancels every class for the paper weeks, but FocusFlow still emails
   "Did you attend Compiler Construction?" after each timetabled slot. Nothing happened in that slot, so
   either the student marks a lie or he marks nothing - and marking nothing is read by the app as a missed
   class, which drags the attendance percentage down for classes that never existed.
2. The same thing on holidays. Monday 10 November is Iqbal Day; FocusFlow does not know that, so it asks
   about the day's classes anyway.
3. Some days off are never on any calendar: a day cancelled for heavy rain, an HEC notice, a university
   decision taken that morning. No feed can know these.
4. What the owner asked for: a way to tell FocusFlow when the papers start and how long they run, so those
   days are recorded as papers rather than missed classes; the attendance skyline should show a paper day
   as its own thing, with a hover that says which paper was sat; and a nightly message asking whether
   tomorrow is a normal day, a holiday, or papers.

## Decision: one idea, not three
Papers, public holidays, rain days and university breaks are the same shape of fact: **a range of dates on
which the timetable does not apply**. So there is one concept - a **calendar override** - with a `kind`
(`holiday`, `exam_period`, `no_class`), a date range and a label, and everything else is a way of creating
one or reacting to one. A separate "holiday table" and "exam period table" would duplicate every rule.

How reminders react (`utils/reminders.js`, `computeDue`):
- `holiday` / `no_class`: no class reminders, no attendance prompts, and the morning digest says what the
  day is instead of listing classes that are not happening.
- `exam_period`: the regular per-class attendance prompt is silent too (there are no classes), but the
  student is still sitting papers, so each of that day's exams gets **"Did you sit [paper]?"** instead. It
  reuses the existing attendance answer token and writes to the same `SUBJECT_ATTENDANCE` record, so the
  answer pages, the report email and the percentage all work with no new machinery.
- No override on a date: byte-for-byte the behaviour that shipped before this work, which is what the test
  "with no overrides, behaviour is exactly the pre-override default" pins down.

## Ways an override gets created
- **By hand, in the app** - a panel on the Attendance page: pick the kind, the range and a name.
- **From the nightly check-in** - at a time the student picks, on an evening before a day that has classes
  and no override yet, FocusFlow asks: normal classes, a holiday, or papers? Answering opens the same kind
  of no-login answer page every other reminder uses, with a date range and a name, and writes the override.
  It only asks when the answer could matter: never for a day with no timetabled classes (a Sunday), and
  never for a day already marked.
- **Automatically, later** (#21) - Google publishes a public Pakistan holiday feed, no sign-in needed, which
  can fill in the official days. It cannot know about papers or rain days, so it is a convenience on top of
  the manual ways, never a replacement for them.

## Rejected
- **Parsing an email reply** ("yes, holiday, 10 to 12 November"). The owner's first sketch. Free-text replies
  are unbounded - typos, date formats, multi-day ranges, "till Friday" - and the app has no AI and must stay
  rule-based. The answer pages already exist, already work without a login, and already carry the student's
  theme, so the check-in uses those instead.
- **Marking every paper day as "Excused" attendance.** It hides the problem instead of recording what
  happened, and it still needs the student to answer a prompt for a class that did not exist.
- **Reading the date sheet to infer the paper period automatically.** Tempting, since the date sheet is
  already scanned on the Exams page, but a date sheet says when papers are, not whether classes are
  cancelled - that differs by university, and at some, classes continue. The student is asked once instead.
- **A separate paper-attendance table.** Attendance is per subject per date everywhere else in the app
  (`SUBJECT_ATTENDANCE`); a second store would need its own summary, its own percentage and its own place
  in the skyline. The paper prompt writes a normal record for the subject, and the skyline can tell it was a
  paper day by looking at the override for that date.
- **Asking every night, whatever the day.** A message that is usually pointless gets ignored, and then the
  one that matters is ignored too.

## Build order
1. The override itself: table, API, and the `computeDue` rules. (#18, PR #23)
2. The nightly check-in, and the in-app panel to add and remove overrides. (#19)
3. The attendance skyline: paper and holiday days drawn differently, hover saying which paper or which
   holiday. (#20)
4. The Pakistan holiday feed. (#21)
