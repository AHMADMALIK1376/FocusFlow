# Subject page redesign: folder cards (#37)

## Problem
The subject page (`/subjects/:id`) was a slim tinted header and seven equal panels in CSS columns. The owner
designed and approved a new one on the design canvas (https://claude.ai/artifact/TfwQ4SHizM19tFgC3S1QZx,
board `SubjectHub.dc.html`), in the same folder style as the new dashboard (#35).

## Layout
1. Back to Subjects.
2. **The subject's folder** (`Folder size="lg"`, the subject's own colour): the paper strip carries the course
   code and one dot per credit hour, with the term and credit hours at its right; the pocket has the name,
   teacher and credit hours, and pills for the next class (day, time, room), "On track" or "Attendance at risk",
   and the target grade. Edit and delete appear on hover (always on touch screens).
3. **Four small folders at a glance**: Attendance % (red when at risk), Assignments submitted, Grade, Next exam.
4. Two columns on a laptop (1.2 : 1), one on a phone:
   - left: **Attendance** (date and Present / Absent / Late / Not held in one row; a bead per recent class,
     oldest first, with the next class outlined; the four latest records as chips, "Show all" for the rest) and
     **Assignments** (progress ring and bar, add box, list);
   - right: **Class schedule** (a Mon–Sat strip with this subject's slots, the next one outlined, then each slot
     with room and length), **Grades**, **Exams & deadlines** and **Flashcards** as folders.
5. The Notes "coming soon" card is gone (Notes is off for v1).

## Decisions
- **The page owns each section's data** (`useSubjectAttendance`, `useKanban`, `useGrades`, `useExams`, `useDecks`)
  and passes it down, so the header folders and the sections read the same numbers from one fetch.
  **Rejected:** fetching again in the header (two requests and numbers that could disagree for a moment).
- **Sizes follow the canvas, not squeezed.** A first pass shrank everything to fit a laptop window with no page
  scroll; the owner rejected it as too compact. The page scrolls on short screens; long lists (records beyond
  four, assignments, grades, exams, decks) are capped and scroll inside their card so no card grows without end.
- **Subject colour** is the student's own `#RRGGBB` mixed into the card colour with `color-mix()`
  (`subjectFolderColors`), so the folder is opaque and readable; text stays in the theme's ink.
- Pure helpers in `features/subjects/subjectHub.js`, all tested: next class (today if still on or to come,
  next week once over), its label and date, beads, short dates read as local, the on-track line (75%),
  the week strip, class length, the subject's folder colours.
