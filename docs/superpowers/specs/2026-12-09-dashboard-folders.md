# Dashboard redesign: folder cards (#35)

## Problem
The owner designed and approved a new dashboard on a design canvas
(https://claude.ai/artifact/TfwQ4SHizM19tFgC3S1QZx, board `Main.dc.html`). The current `/dashboard`
(`Pages/Home.js`) is a different layout: a clock, a snapshot strip, a profile trading card, focus and
streak tiles and a progress chart. He asked for the approved design to replace it, fully responsive.

## The design, in one idea
Every card is a **folder**: a back panel with a slanted tab, a white sheet of paper tucked inside (its top
edge shows between the tab and the pocket, and carries the card's label), and a front pocket that holds the
content. Hovering a folder slides the paper up a little (not with reduced motion).

Layout, top to bottom:
1. Greeting: workspace label, "Good morning, *Name.*", date and how many classes today.
2. Three stat folders: **Attendance** (each subject in turn; solid red when that subject is at risk),
   **Today's class** (the class on now / next / later in turn), **CGPA**.
3. The attendance heatmap (unchanged component).
4. **Today's classes**: a small folder per class (course code, one dot per credit hour, that subject's
   attendance % in large type; solid red when at risk), the subject, room and teacher beside it, the
   start and end time at the right end of the row.
5. Right rail: **Daily routine** (a filled ring, one slice per item in its own colour, and a short
   scrolling timeline with the nearest item first, flagged when it is 20 minutes away or less),
   **Next exam** (folder: "N days left", the next few exams), **Assignments** (coral card).
6. Sidebar: the mascot peeks out of a small folder under the search bar; clicking it opens the picker.
7. Still at the bottom: the optional feature widgets the student switched on, and "Customize features".

## Decisions
- **One `Folder` component** (`components/dashboard/folder/Folder.js`) and one `MiniFolder` for the class
  rows, both with named tones (`coral`, `info`, `sage`, `neutral`, `brand`, `danger`). Tone colours are
  built from tokens with `color-mix()` so they are opaque (the paper must not show through the pocket)
  and follow the student's theme. No new hard-coded colours.
- **Real data only.** Course code and credit hours already exist on `SUBJECTS` (`code`, `credit_hours`);
  the dashboard endpoint now also returns them with `subjectId` for each of today's classes. Per-subject
  attendance comes from the existing attendance overview, matched by `subjectId` (then by name). When a
  value is missing the folder simply leaves it out. No database change.
- **Pure helpers** for every rule (`features/dashboard/folderData.js`): credit dots, matching attendance
  to a class, picking a tone, today's routine slices and timeline order, upcoming exams, open assignments.
  All unit-tested.
- **Responsive**: one column on phones, two-up folders from small screens, the right rail moves beside
  the main column only on large screens. Class rows wrap their time under the name on narrow screens.
  The sidebar is hidden below `lg`, so on phones and tablets the mascot folder sits beside the greeting.

## Removed from the dashboard (approved by the design)
The clock card, the snapshot strip (CGPA / next exam / cards due / classes tile), the profile trading card,
the focus ring, the streak tile and the progress chart. The components stay in the codebase (unused) so
they can come back as widgets later. The mascot picker moves to the sidebar folder.

## Rejected
- A `<svg>` stretched to each card's size for the folder outline: the tab's slanted edge distorts at
  different widths. The tab is a fixed-size SVG; the panel and pocket are plain boxes.
- Tinting folders with each subject's own colour: subject colours are arbitrary hex values and the text on
  them would not reliably read. The rows rotate through token tones instead.
