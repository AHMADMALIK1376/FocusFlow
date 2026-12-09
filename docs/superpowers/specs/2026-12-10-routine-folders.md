# Daily Routine redesign: day folder, timeline, consistency, new pop-ups (#41)

## Problem
Daily Routine (`/routine`) was a donut and a list, and adding, editing and removing used plain pop-ups (and
`alert()` for errors). The owner designed and approved a new page and three new pop-ups on the design canvas
(https://claude.ai/artifact/TfwQ4SHizM19tFgC3S1QZx, boards `RoutinePage.dc.html` and `RoutinePopups.dc.html`), in
the folder style of the dashboard (#35), the subject page (#37) and Deep Flow (#39). The pop-ups must never
scroll inside, across or down.

## Layout
- Header: "Daily Routine", one line under it, **Import timetable** and **Add activity**.
- Day tabs: **Whole week** and Mon to Sun with how many activities each has; today is marked.
- A day, on a laptop (two columns; stacked on tablet and phone):
  - **Day folder** (left; coral back, near-white pocket): paper strip "Thursday · Today" and the count; done /
    missed / to go; the donut (tap a slice to tick it, tap again to undo); a legend; the hint.
  - **Timeline**: each activity's time, name, Done / Missed / Upcoming and an edit button (a lock once missed);
    a "Now" line between past and coming; "Next: Gym in 1 h 39 m" for today.
  - **Consistency**: the last 8 of that weekday as squares per activity, and the run of weeks in a row.
- Whole week: a folder per day (ring, done / missed, first three activities, "+N more"); today's is coral; a tap opens it.
- Import timetable: the same folder pop-up (`ScanImportModal` with `look="folder"`, timetable only).

## Pop-ups (`components/routine/`)
- One shell, `RoutinePopup.js`: folder tab, tinted header (icon, eyebrow, title, one line), body, footer. Drawn on
  `<body>` above the app bar and the phone tab bar. Escape and a tap outside close it; focus moves in and back;
  the page behind does not scroll. The dialog itself never scrolls: two columns from `sm` (660 px), one column on
  phones, the preview hidden below `sm`. Checked at 390 x 844: the tallest (Edit) is 699 px.
- **Add** (coral): what, at (Morning / Afternoon / Evening), repeats on (circles plus Every day / Weekdays /
  Weekend), colour (12 swatches, an unused one picked first), a preview. Errors show inline.
- **Edit** (blue): the same fields, "Done N of the last 8 weeks", one colour or a colour per day, Delete activity.
- **Remove** (red): one activity or the whole week; which one; every day it repeats or only some days (opened from a
  day, it starts on that day); one sentence saying exactly what will happen; the button says it too.

## Decisions
- **Same behaviour and API**: create, update, delete (whole, some days, the whole week), tick by date. No backend
  change.
- **Rules in `features/routine/routinePlan.js`** (tested): colours, day names and presets, next up, weeks done, the
  removal sentence. The colour list moved there from the page and the Edit pop-up (one list, allow-listed once).
- **Errors are toasts or inline messages**, never `alert()`.
- **Dropped:** the page mascot in the header (as on Deep Flow; it lives in the sidebar folder).

## Tests
`routinePlan.test.js`, `RoutinePopups.test.js`, `Pages/DailyRoutine.test.js`; guard tests updated for the moved
colours and the new pop-up files.
