# Attendance redesign: skyline hero, Selected day, folders (#44)

## Problem
The Attendance page (`/attendance`) drew the 3D skyline across a wide card with the stats floating in its corners.
Most of the year is empty tiles (classes run Sep to Dec), so it looked bare. The owner kept the 3D graph and picked
layout B on the design canvas (board `AttendanceB.dc.html`).

## Layout
- Header unchanged: title, Viewpoint (Isometric / Skyline / Top), year, mascot.
- Hero card (soft peach): legend and a **Term / Full year** switch; the skyline; a note on dashed days; a **year strip**
  (a bar per week, the weeks in view outlined). Beside it (below on tablets and phones): **Selected day** folder and
  **Needs attention** folder.
- One stats strip: total, longest streak, current streak, busiest day.
- By subject (bead rows) as before, now fed by the overview the page already loaded.
- **Days off** and **Moved classes** folders side by side. Each has a **+** button; Days off also keeps **Public holidays**.

## Behaviour
- Term shows the weeks with classes plus one either side (at least 8 weeks); Full year shows everything; no classes means everything.
- Selected day: opens on the busiest day; click or tap a tower; arrows step through class days; papers and each class with its status.
- Needs attention: subjects the server marks at risk, how many classes in a row bring them back to the line; a calm message when none.

## Decisions
- No backend or API change; same data, same hover tooltip, camera, year picker, beads.
- Rules in `features/attendance/skylineRules.js` (tested): `termWindow`, `classesToRecover`, `neighbourDay`.
- Checked at 1440, 1024, 390 and 320 px: no sideways overflow, no console errors.
