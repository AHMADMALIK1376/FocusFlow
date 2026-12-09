# Deep Flow redesign: timer folder, numbers, week, roadmap (#39)

## Problem
Deep Flow (`/focus-mode`) was a timer card and, until the first session, an empty card saying so. The owner
designed and approved a new page on the design canvas (https://claude.ai/artifact/TfwQ4SHizM19tFgC3S1QZx,
board `FocusMode.dc.html`) in the folder style of the dashboard (#35) and the subject page (#37).

## Layout
- Header: "Deep Flow", one line under it, and a **daily goal** pill (today against the goal; tap to change it).
- **Timer folder** (left; coral back, near-white pocket): paper strip "Focus session" with Ready / Running /
  Paused; the task box; **subject chips** that fill in the task; the existing dial (H : M : S pills, drag knob,
  play); **25 / 50 / 90 min** between edit and reset.
- Right: four small folders (**Today**, **This week**, **Streak**, **Finished**), **Last 7 days** (a bar a day,
  today in coral, a dashed line at the goal), and the **Focus roadmap** (Today / Yesterday / dates; each session's
  time, Completed or Stopped early, logged against its goal as a bar, run again, delete; Clear history).
- Laptop: two columns. Tablet and phone: stacked.

## Decisions
- **Same behaviour**: start, pause, resume, stop early and save, finish and save, run again, delete, clear all.
  The page now keeps sessions in the API's own shape and formats them when drawing, so the numbers can be
  worked out from them.
- **Numbers from saved sessions only** (`features/focus/focusStats.js`, tested): a session belongs to the local
  day it ended; the week is today and the 6 days before; the streak counts days in a row with logged time and
  stays alive until today is over; the finish rate is completed of all.
- **Daily goal is a preference** (`focusGoalMinutes`, 15 min to 12 h, default 2 h), added like `subjectsView`:
  optional, no schema bump, synced with the account. **Rejected:** a server column (a migration for one number).
- **The play button is now a real button**: a filled coral disc (as designed) with a role, a name that says what
  it will do (Start / Pause / Resume) and Enter / Space. It was an unlabelled SVG group a keyboard could not reach.
- The "enter a name" and "set a time" pop-ups became a message under the task box.
