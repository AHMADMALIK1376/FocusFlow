# Decision log

Every meaningful code or design choice made while building FocusFlow with Claude, newest first.
Each entry: what was decided, the reason, and what was rejected.
Update this file with every change.

---

## 2027-01-02 — The server creates the notifications table itself
- **At every start the server runs the two `IF NOT EXISTS` statements** for `NOTIFICATIONS` (`config/notificationsTable.js`, also used by the script). They add what is missing and touch no other data. If they fail, the server still starts and the page says "Almost ready".
- **Why:** the owner asked for the setup to be done for them and had no computer at hand. This is an exception for this one table; other database changes stay scripts the owner runs. Rejected: running every script at start, because a mistake there would reach real data with nobody watching.

## 2027-01-01 — A notifications page, on the website and in the app
- **Every reminder is also saved in a new table, `NOTIFICATIONS`**, with its text, whether it was read and the answer given. The log we had (`NOTIFICATION_LOG`) keeps only a key, so there was nothing to show. Rejected: adding columns to the log, because a failed reminder is deleted from it and tried again, which would lose "read" and repeat the row.
- **Saving is best effort.** If the table is missing or the write fails, the reminder still goes out. The page then says it is being set up. Migration: `backend/scripts/migrate-notification-inbox.js`.
- **Kept for 30 days**, at most 100 shown, so the free database stays small.
- **Two states, three views:** All, Unread, Read. Rejected: an archive, which is one more thing to manage.
- **"Did you attend?" and "Did you submit?" are answered in the list**, by the same code as the pop-up and the email. The signed answer link now also names its notification, so an answer given anywhere shows as "You answered: ...". The email snapshot was captured again; only that link differs.
- **One file of rules for both apps** (`features/notifications/inboxLogic.js`), like the other study rules.
- **The bell asks the server when the app opens, when it comes back on screen, and every 5 minutes.** Rejected: a live connection, which the free server would drop.
- **The page is opened from the bell only**, not from the sidebar, which keeps its ten pages.
- **Before the script is run, changes answer 409, not 503**, because the website reads 503 as "the server is down".

## 2027-01-01 — The language selector is gone; FocusFlow is English only
- **Android app:** the Language page and its row in Settings are removed too. They only ever said "English" and listed languages the app did not have.
- **Removed:** the Language card in Settings, `LanguageSelect`, the eight other translations and their template, and the right-to-left switching. The owner asked for it: only a few labels were ever translated, so choosing a language gave a half-translated app.
- **People who had chosen another language** open in English. The saved choice (`focusflow:i18n.language`) is no longer read and is deleted from the browser on the next visit. An old `?open=language` link opens Settings with no pop-up.
- **Kept:** `i18next` with `locales/en.json`, which still holds the menu and card labels. Rejected: taking the library out too, which would edit every screen that uses a label and change nothing anyone can see.

## 2027-01-01 — LMS: signing in comes back to the app by itself and says it worked
- **Problem:** the owner signed in on the LMS from the app and then nothing happened. Two causes in how Moodle and Android work: Moodle's default setting `forcedurlscheme` sends the key to `moodlemobile://` (the Moodle app's name) whatever name was asked for, so Android never offers it to FocusFlow; and Chrome can refuse to open an app at the end of a chain of automatic redirects, which is what a Microsoft sign-in is. Which of the two the university's LMS hits was not seen, because the LMS cannot be reached from the build machine.
- **Fix:** the sign-in page opens inside the app (`settings/lms-sign-in.js`, the same kind of page the attendance reader uses). The app sees the key's link itself, whatever name it carries, closes the page, and has the server try the key. If the sign-in ends on the LMS's home page, the key is asked for again, twice at most.
- **Then the student sees it worked:** "LMS login successful", "Connection test passed: your LMS answered as <name>" (the server really asked the LMS with the new key), and how many courses were found. `POST /api/lms/connect` now also answers with the student's name on the LMS.
- **One sign-in for both:** the attendance reader shares the page's sign-in, so it does not ask again straight away.
- **A key link from outside the app is now always ignored,** so a stranger's link can never connect their LMS. Nothing runs on Microsoft's page; on the LMS's own login page the Microsoft button is pressed once.
- **Website:** a phone browser cannot hand the sign-in back, so the card now says to connect from the Android app; the connection belongs to the account and shows on both.
- **Rejected:** keeping the browser tab and also claiming `moodlemobile://` (it would fight with the Moodle app on the student's phone, and Chrome could still block the return).

## 2027-01-01 — The chosen colour, everywhere
- **One colour for the phone and the account.** The Android app kept its own colour; now it is the account's (`preferences.theme`, the Design Studio's), so the website, emails and notifications match it. Whichever side changed last wins. The phone remembers whose colour it holds (`look.owner`), so the next student who signs in on it gets their own and never has theirs replaced. Saves go one at a time and are checked against the newest copy. The website also loads the account again when its tab comes back into view, or its next save would put the old colour back. The first time they differ, the phone's colour is used only when the account still has the normal one. Light/Dark/System stays on the phone. Colours mixed on the website show in the app as "Your colours". Rejected: a second, app-only colour for emails, which would leave the website different.
- **Flo and the logo are recoloured by one sum, not drawn again:** a coral shade is some coral plus some white, and only the coral part becomes the chosen colour (`recolour()`; the same sum in `Recolour.kt` and `brandArt.js`). Coral stays exactly as drawn, and the face, cheeks and leaf never change. Only Flo: the ten other mascots keep their own colours. Rejected: a hue turn (grey, black and pale palettes come out wrong) and 25 sets of pictures.
- **The phone's app icon is one of 25 ready-made ones** (coral and the 24 palettes), because Android cannot draw an icon while it runs. Each is an `activity-alias`, switched when the app is left: Android may close an app whose icon changes, so never while it is in use. Self-mixed colours get the nearest one. **A name in `modules/app-icon/icons.json` must never be removed:** a phone wearing it would lose its icon. `MainActivity` itself no longer has an icon, so a home-screen shortcut from an older version may have to be placed once more.
- **Emails:** the logo, and in a chosen colour also the yellow tiles, take that colour. The password-reset email follows too. The sign-up code stays coral, because nobody has picked a colour yet. Default emails are unchanged (snapshot test).
- **Website notifications and the installed website's icon** are made by the server at `/api/brand/...png?t=<colours>`. This replaces the 2026-10-08 rule that both stay coral. The address holds the colours and nothing about the student, so it can be public and cached. Painting takes the server a moment, so at most 60 new pictures are painted a minute and ready ones are always served. Rejected: storing a picture per student. Browsers decide when an installed icon is renewed; Chrome on Android offers it as an update in its menu.
- **The alarm background is called "Your colour", not "Coral",** because it follows the chosen colour.

## 2026-12-27 — Android app: the website's pages, page by page
- **Subjects, a subject's page, Exams & Deadlines, Deep Flow (timer), Attendance skyline and Daily Routine now have the website's phone layout**, as the owner asked with screenshots. The app keeps its own bottom bar and has no top bar. Assignments and Week stay in the Plan tab, above Exams & Deadlines.
- **Nothing in a card scrolls sideways.** Where the website lets a phone swipe, the app makes it fit: the skyline is always as wide as its card, a full year is two pictures (January to June, July to December), and the exam calendar shows a coloured mark per item and lists a tapped day under it. Rejected: the same swipe, which the owner did not want.
- **Text wraps instead of ending in dots**, also where the website cuts it.
- **Every edit form is a pop-up in a folder shape** (`ui/EditWindow.js`) that fits a 360 x 640 screen, with Cancel and Save always in sight. Each kind of thing has its own colour, and a subject has its own (`ui/windowTones.js`). Two new colour tokens: violet and teal.
- **"What are you focusing on?" is a drop-down**: saved entries first, then subjects, or type anything and save it. Saved entries are `focusPurposes` in the account's preferences, at most 20. Rejected: a new table.
- **A page's main action is a small outlined link beside its title, the others sit behind three dots** (`ui/HeadActions.js`), on every page, as the owner picked: the big buttons at the top were in the way. Rejected by the owner: a round plus with a menu, and a row of small chips. The round plus button is now only on the home page. "Add marks" on Grades asks for the subject first.
- **Every test file has its own number** (`mobile/app.config.js` reads GitHub's run number): in the file's name, as Android's version, and at the bottom of Settings. All files used to be `FocusFlow.apk` 1.0.0, so an older download installed as an "update" and nothing showed it. Rejected: raising the number in `app.json` by hand, which is easy to forget.
- **The mascot on every page is the buddy the student picked**; Flo only when none is.
- **Shared drawing rules:** the big skyline's data, cameras and shapes moved from the page to `features/attendance/skylineYear.js`, the exam towers to `features/exams/deadlineSkyline.js`, so web and phone cannot differ. The web pages look the same as before. The app changes camera at once, without the website's glide, which is heavy on a cheap phone.

## 2026-12-26 — Android app (`mobile/`), and account deletion
- **React Native with Expo, in JavaScript.** The phone design is its own, so the website could not simply be wrapped, and Google turns plain wrappers away. Rejected: Kotlin (a second language, every study rule written twice).
- **Study rules are imported from `frontend/src` (`@web/...`)**, not copied, so web and phone cannot disagree. Web scanner files that import buttons, icons or `services/api` get small stand-ins (`mobile/src/web`), swapped in `metro.config.js`.
- **Same cookie sign-in.** Android's cookie store keeps the HttpOnly cookie and the app's code never sees it. Rejected: a token kept by the app.
- **Reminders are set on the phone, a week ahead**, and set again whenever the app opens, comes back after an hour, or something changes. They work with no internet and a sleeping server. They follow holidays, paper weeks and moved classes by the server's own rules. Rejected for now: Firebase push (needs the owner's keys). They do not use the exact-alarm permission (only alarms do), so a reminder can be a few minutes late.
- **Alarms ring like the phone's own alarm** (`mobile/modules/alarm`, a small Kotlin module), as the owner asked: full screen over the lock screen, before classes (10 minutes), exams and the daily routine (1 hour) and deadlines (3 hours). They are off until the student turns them on, and live on the phone, not in the account. Rejected: a notification with a long sound (Android silences it and it cannot cover the lock screen) and paid or unmaintained alarm packages.
  - It asks for `SCHEDULE_EXACT_ALARM`, which the student allows, because Google keeps `USE_EXACT_ALARM` for apps that are mainly a clock or a calendar.
  - Only the next alarm is given to Android and each one sets the next. After a restart they are set again once the phone is unlocked.
  - **Ten kinds, each with its own moving mascot**, one for everything the server emails about, plus wake-up alarms. Each has its own switch and its own time. The animations are local pages in the module (`assets/alarm/*.html`) shown in a small web view, exactly as designed, with a still picture if the web view cannot start. Rejected: video files (large, and one per mascot) and drawing them again in Kotlin.
  - **Questions are answered on the alarm.** An answer opens the app, which saves it. Rejected: saving from Kotlin, which would need the sign-in outside the app.
  - **Wake-up alarms do not depend on the main switch**, and the phone repeats them by itself. A sign-in that runs out keeps them, so nobody oversleeps; logging out clears them.
  - **New LMS work: the phone asks the server about every 15 minutes** (Android's shortest), and less often when it saves battery. What it finds at night waits until 7 AM. Rejected for now: Firebase push, which is instant but needs another account and setup.
  - The background is coral or plain, one choice for every alarm.
  - The six tones are made by `make-tones.py`, so nobody else's sound is used.
- **Opening screen:** Flo flies in, lands and spins into the logo, on the plain page colour, as the owner picked ("A1 Splash, flying mascot", in place of "simple fade"). It is always Flo, as drawn. It keeps the design's speed (about 5 seconds; the design's still second at the end is left out), and a tap skips it. With "Remove animations" on, only the logo shows. Rejected: a video or Lottie file (a bigger app, and a second copy of the drawing). Android's own opening screen before it is the same colour with an empty picture, so no second logo shows.
- **The app has the website's look** (design canvas K1 to K3, Main, S1 to G6): Poppins text, folder cards mixed with plain and simple cards. The folder colours are `folder` in `mobile/src/theme/tokens.js`; other palettes work theirs out. The home page has the website's attendance skyline between CGPA and Today's classes: the owner had it removed at first and then asked for it back. It draws the website's own shapes, which now live in `frontend/src/features/attendance/skylineShapes.js`, so both always look the same. Forms, sign-in, empty and error screens keep their layout. White text on coral follows the website; it is less readable than the dark text used before.
- **The home page works out attendance per subject from the list of marked days it already has**, instead of asking the server for the overview too.
- **Scanner:** Google ML Kit's free text reader, on the phone, in a small Kotlin module that also gives word positions, so wrapped table rows stay whole. Rejected: Tesseract (slow on phones) and any online reader.
- **Focus timer** is saved as an end time, so it stays right when Android closes the app. A finished session waits on the phone until the server has it, and is never saved twice.
- **Saving on old data:** a form open on the phone's saved copy takes newer values for everything the person has not changed. Class times are only sent when they changed, because sending them makes the server forget moved classes.
- **Not in the app:** notes, budget, goals and study hours (switched off on the website too), and any language but English. Google sign-in comes later, when the owner has made the Android key in Google Cloud.
- **Account deletion** (`POST /api/auth/delete-account`), which Google Play requires, on web and phone. It needs the password, or the typed email for Google accounts; a wrong answer is 403, not 401, so it never looks like a sign-out. The `USERS` row goes and every table follows by `ON DELETE CASCADE`. No migration. Rejected: a waiting period (needs a new column and a job).
- **Emailed codes have 4 digits**, in the app as on the website, because that is what the server sends. The drawings show 6 boxes; the app followed them at first, so sign-up and password reset could not be finished. A test now compares the app with the server. Rejected: sending 6 digits, which would break the website's 4 boxes until both are deployed.
- **A sidebar opens from the logo** (`mobile/src/ui/Sidebar.js`), as the owner asked. The logo stands on the page itself and scrolls with it; the coral top bar from the design was removed at the owner's request, and its Settings and Log out are reached through the sidebar. The sidebar: it covers the app like LinkedIn's, and closes when a page is picked. It is the website's sidebar: coral, with the workspace, the mascot's folder, the same ten pages under Main and Workspace, and the profile, Settings and Log out at the bottom (no search box: the owner wants only the pages there) (`pages.test.js` compares the list with the website's `navItems.js`). It first listed fifteen pages, three of which opened Plan; the owner asked for the website's list. Assignments got a page of its own (`/assignments`, the same list as in Plan), so no two items open the same page. Alarms (Settings), Scan (the plus button and the three dots), Week (Plan), Days off (Attendance) and Progress (its tab) are reached from there. The bottom bar stays. It is plain and light, fixed to the bottom edge and round at the top corners, with thin icons and only the open tab's icon filled in coral (no box, mark or coloured name), after a picture the owner sent (at first it was a floating coral bar). Workspaces are switched from the home page's greeting and from the sidebar. Rejected: React Navigation's drawer (a new package and a second navigator around every screen for one panel).
- **Everything the website shows is in the app too**, as the owner asked: flashcards, daily routine, days off and moved classes, the university LMS and the deadline calendar. They use the website's rules (`routineDays`, `examsLogic`, `lmsLink`) and the same addresses.
- **LMS sign-in opens the browser and comes back by a `focusflow://token=...` link.** The link is accepted only if this phone started a sign-in in the last 30 minutes, once, so a stranger's link cannot connect their LMS to this account. The key goes to the server and is not saved on the phone.
- **A page downloads at most 230 KB from the server, and what is needed first is asked for first** (owner's rule). `useAll(paths, extra, later)`: `later` paths wait until the first ones are here, and `Part` shows grey shapes in their place. Measured with an account holding eight terms and 3,000 focus sessions: Today is the heaviest at 126 KB, 92 of it focus sessions; most pages are under 25 KB. Rejected for now: a server address for a short focus history (nothing is over the limit, and it would need a deploy before the app could use it).
- **No text is shortened with dots.** Names wrap and boxes grow: a week's hour grows until the longest name fits its class, name fields become taller, and with the phone's large text a list row puts its badge under the name. Only labels in fixed tabs and charts shrink a little instead. Headings grow less than body text (1.15 against 1.4 times).
- **The bottom bar could not open a page.** Expo Router 58 gives a custom bar `emitter` and `navigateToTab`, not `navigation`, so every tap failed and only Today was ever seen. `__tests__/tabs.test.js` now presses each button inside the real router; before, screens were only opened by their address.
- **Test versions go on GitHub Releases** when a tag `app-v*` is pushed, using the newest finished build. A build's own download is a zip behind a GitHub login, which is awkward on a phone. Rejected: a release on every push (the repository is public, so publishing stays a choice).
- **Store build** is a separate workflow run by hand. It takes the signing key from GitHub secrets and refuses to finish with the test key.

## 2026-12-26 — Android app: Present and Absent read from the LMS
- **What:** in Settings > University LMS the student chooses "I mark it" or "From the LMS". For the second, the app opens the university's LMS in a page of its own (`react-native-webview`), the student signs in there, and `lib/lmsReader.js` reads the Status column of each course's Attendance page. The text goes to the existing `POST /api/lms/attendance`. It is read again when the app opens, at most every six hours; if the LMS wants a new sign-in the app says so once a day.
- **The choice** is `attendanceFrom` in the account's preferences, and it switches the "Did you attend?" setting (`attendancePrompts`) off and back on, so the phone, emails and website agree. It is only saved after a first reading works. Disconnecting the LMS goes back to "I mark it".
- **Safety:** the script does nothing on any other site, so nothing of FocusFlow's acts on Microsoft's page; no password or LMS cookie leaves the phone; an answer counts only from the LMS's own address; a phone signed in to the LMS as another student is refused (`GET /api/lms/courses` says whose account is connected).
- **Rejected:** signing in from the server (needs the password); searching the whole row's text for "Present" (a class description can hold that word).

## 2026-12-26 — LMS: which course is which subject, for the Android app's attendance reader
- **`GET /api/lms/courses`** returns the student's LMS account number and the LMS course for each subject. The Android app opens the LMS in its own page, the student signs in there, and the app reads the Attendance pages and sends the text to the existing `POST /api/lms/attendance`. The account number lets the app refuse a phone that is signed in to the LMS as somebody else.
- **Why in the app:** the LMS gives Present/Absent to no other app, and reading it on the server would need the student's password or session. This way neither reaches the server. **Rejected:** signing in from the server.

## 2026-12-26 — LMS: one hidden course or assignment no longer disconnects the student
- **Problem:** if the LMS refused the marks of a single course, the sync treated it as a dead key and asked the student to reconnect; if it refused the status of a single assignment, the whole sync stopped. Both make the LMS look unconnected.
- **Fix:** the refused item is skipped and the rest continues. Before skipping, the sync asks `core_webservice_get_site_info`: if that is refused too, the key really is dead and the student is asked to reconnect. Marks already stored for a course that refuses are kept. An LMS that is down is still reported as before.
- **Rejected:** shortening the list of "dead key" codes, because Moodle uses the same codes for an expired key and for one hidden item.

## 2026-12-26 — Email verification asks verified people to log in
- **`/verify-email`** no longer starts a session for an account that is already verified; it answers 400 `ALREADY_VERIFIED` and asks the person to log in. A correct code on a new account still signs in. Rejected: a silent sign-in for convenience.

## 2026-12-14 — Dashboard "Your week" folder; Next exam moves under Assignments; By subject shows six
- **Your week** (`components/dashboard/folder/WeekFolder.js`) on the dashboard's right rail, where Next exam was: a tube per weekday with a bead per class in its subject's colour, today ringed, "11 subjects · 19 cr" and "13 classes · Mon is busiest". A folder with a plain front like the rest of the rail. Pointing at or tabbing to a bead pops up `SubjectPop` (the Subjects timetable's pop-up): times, room, teacher, credits, attendance ring and count, and how many classes get it back to 75%; clicking opens the subject. Built from `weekPlan()` and the attendance overview the dashboard already loads; `useSubjects` loads the schedules.
- **Rail order:** Daily routine, Your week, Assignments, Next exam (the owner asked for Next exam under Assignments).
- **Attendance > By subject:** six subjects show before the list scrolls (was five).
## 2026-12-14 — Exams & Deadlines: skyline hero, a folder per time, and a Folders / Calendar switch (canvas ExamsA + ExamsB)
- **Layout A** with B's calendar as a second view, as the owner asked. One summary strip (upcoming, this week, overdue, done) replaces the four stat tiles. The existing 3D `DeadlineSkyline` sits on a peach hero with a **Coming up** folder beside it.
- **Coming up** (`NextUpFolder`): a live days / hours / minutes countdown to the next exam, quiz or test that has not started (`nextUp()`), or the next open deadline when no exam is ahead; plus a line for anything else due today. Updates every 30 seconds.
- **Folders view:** Overdue (red back), Today (coral), This week (amber), Later (blue), Done (green, full width); plain fronts; empty buckets are hidden. Each list shows about five items and scrolls inside its folder (`.hover-scroll`). Items (`ExamItem`) keep the tick box, edit and delete, and add a subject-coloured edge, a type tag in the skyline's type colour, and a countdown tinted red / coral / amber.
- **Calendar view** (`ExamCalendar`): a month, Monday first (`monthWeeks()`), each item on its day in its type colour, today outlined, Today / previous / next month. Hover or focus pops up the details; click opens it for editing. On narrow screens the calendar scrolls sideways (40rem minimum) rather than squashing seven columns. The choice of view is not saved between visits (it starts on Folders).
- `ViewSwitch` (Subjects) now takes `options` and `label`, so both pages share it.
- No backend change.

## 2026-12-14 — Assignments page: a folder per column (canvas board AssignA)
- **Columns are folders** (To do coral, In progress blue, Done green backs; plain fronts). Each list shows about five cards (`LIST_MAX` 28rem) and scrolls inside its folder past that, with the fade-in scroller (`.hover-scroll`) and a fade at the bottom, so a long Done list no longer stretches the page. Rejected: "show N more" links (the owner asked for a scroller).
- **One summary strip** replaces the four stat tiles, the "Project analytics" bar chart and the progress gauge, which all showed the same three numbers: total / to do / in progress / done, a done bar with %, and how many open tasks are overdue.
- **Cards:** a subject-coloured edge and subject chip (the subject's palette), a tick circle (filled when done, title struck through), and a due chip from `dueInfo()` (red overdue, amber within 3 days, plain later or once done). Rejected: re-sorting columns by due date (it would fight the manual drag order).
- **Subject filter chips** by course code (full name on hover and as the accessible name), only for subjects that have tasks. Counts in the folder labels stay the whole column's.
- **Drag fixes:** a task can now be dropped on an empty column (columns are drop targets; `dropTarget()` in `kanbanLogic.js`), the dragged card is drawn in a `DragOverlay` so the scrolling list cannot clip it, and the keyboard can drag too (KeyboardSensor).
- No backend change.

## 2026-12-14 — Subjects table fits one screen
- On screens 1280 px and wider the periodic table has 8 columns (was 6) and the opened subject spans 4 of them, with a slightly smaller tile and title inside it, so the tiles are about 130-150 px instead of 250 px. Measured with 11 subjects: the table ends at 704-736 px on 1280 x 800, 1366 x 768, 1440 x 900 and 1540 x 860 screens, so nothing needs scrolling. Tablets and phones still scroll (not avoidable with this many subjects). The timetable is unchanged.

## 2026-12-14 — Fix: dashboard skyline overflowed its card on wide screens
- The chart sat in a grid row that was `auto`, so on a wide card (about 900 px, e.g. a 1660 px screen) the row grew to the chart's natural height (214 px) and the chart ran over the legend and out of the card. The row is now pinned to `CHART_H` (`grid-template-rows`), the chart box is `overflow-hidden` and the SVG fills it absolutely, so it scales down to fit. Checked at 1660, 1440, 1280, 1024 and 390 px: 160 px every time, nothing outside the card.

## 2026-12-13 — Subjects page: timetable folders replace the cube; the periodic table opens subjects as folders
- **Timetable instead of the Rubik's cube** (canvas board SubjectsT3, picked from three): a folder per weekday (Saturday and Sunday only when something is on them), classes stacked in time order with "free 1h 20m" lines between them (gaps of 15 minutes or more). Today's folder has a coral back; the class on now is ringed and tagged NOW. Why: the owner wanted the whole week visible; the cube showed one face at a time. Rejected: a calendar grid and day lanes (boards T1, T2).
- **Pop-up on hover or keyboard focus** (`SubjectPop`): type, code, name, every class time, rooms, teacher, credits, an attendance ring, "5 of 7 attended" and the classes needed to get back to 75%. Information only (pointer-events off, so it never blocks the pointer); clicking the class opens the subject. Escape, leaving, scrolling or resizing closes it. Rejected: buttons inside the pop-up (hard to reach with the mouse, and the class itself is the link).
- **Periodic table kept and sharpened** (board SubjectsP1): tiles now show theory or lab, a dot per class a week (was credit hours), credits and an attendance bar. The large element is a `Folder` whose back takes the subject's colour and whose front is the plain card colour, with a ring, weekly times with rooms, and Open / Edit / Delete. Grid is 3 / 4 / 6 columns (was 4 / 6 / 8) so the extra lines fit.
- **One header for both views:** title, the three buttons under it, the switch and mascot on the right. The "Your week" card is removed from both views (the timetable shows the week). Deleted, as nothing else used them: `RubikCube`, `cubeFaces`, `cubeMotion`, `rubikModel`, `MascotCorner`, `WeekBeads` and their tests.
- **Preference:** `subjectsView` is now `'timetable' | 'table'`, default `'timetable'`. A saved `'cube'` reads as the timetable through the existing sanitizer, so no schema version change.
- No backend change.

## 2026-12-13 — Dashboard attendance card becomes a small 3D skyline (canvas DashSkyline B)
- **The heatmap grid is replaced by the term's towers in 3D** (same projection idea and colours as the Attendance page), with the year's four numbers beside it and an "Open the full skyline" link. Why: the owner wanted the dashboard card to match the Attendance page. Rejected: A, the whole year as a low skyline (towers too small to read).
- **Same card size:** the chart area is fixed at the old grid's height (`CHART_H` = 160 px), header and legend rows unchanged. Measured in a browser: 748 x 292 on a laptop, the same as before.
- **The weeks shown:** `termWindow()` (weeks with classes plus one either side); the busiest tower is capped at 58 px so a heavy day never overflows.
- **Shared helpers:** tower colours moved to `features/attendance/skylinePaint.js` and `computeStreaks` to `skylineRules.js`, so the dashboard does not import the whole Attendance page (which is lazy-loaded).
- **Dropped:** the "hover to reveal" wave animation. On phones the numbers are hidden (no room); the chart and legend stay.
- The default card title is now "Attendance skyline" (a renamed title is kept).

## 2026-12-13 — Attendance: fits one screen, By subject with a pop-up (canvas B2 / B3)
- **Smaller hero:** the skyline is capped at 380 px tall, the year strip is shorter and shares its line with the dashed-days note, Selected day and the numbers strip are tighter, so the skyline card and the numbers fit in one laptop screen (checked at 1440 x 900). Rejected: scaling the whole page down (text gets small).
- **By subject beside Days off and Moved classes:** a two-column row from `lg` (the folders stacked in a 22 rem column), stacked on smaller screens.
- **Five subjects, then scroll inside the card:** the list is five rows tall; more scroll inside it. The scroller is hidden until the pointer is on the card and fades in (`.hover-scroll` in `index.css`: the thumb is drawn in `currentColor`, which can be faded; scrollbars themselves cannot). A soft fade at the bottom hints there is more. Same for Days off (3 rows) and Moved classes (2 rows).
- **Only the percentage on a row;** the numbers moved into a pop-up shown on hover or keyboard focus: percentage, attended and missed, classes left (LMS), and each missed date. Rows are buttons with the numbers in their accessible name. Beads became pictures only (no per-bead tooltip): the row's pop-up lists the missed dates, which was what the bead tooltips were used for.
- **Folders coloured at the back only:** Days off yellow (`sun`), Moved classes blue (`info`); the pocket stays the card colour (`colors={{ front: surface }}`). The descriptions moved into a tooltip; the header shows a count instead.

## 2026-12-10 — Attendance redesign: skyline hero (#44)
- **Layout B from the canvas:** the 3D skyline on a peach card with a Selected day folder and a Needs attention folder beside it; one stats strip; By subject; Days off and Moved classes as folders. Why: the page looked bare because most of the year is empty tiles and the stats floated in the corners. Rejected: A (stat folders on top) and C (insights rail), the owner chose B.
- **Term / Full year switch, Term by default:** Term keeps only the weeks that have classes plus a week either side (`termWindow`, never under 8 weeks), so the towers are big. Why: classes run Sep to Dec. Rejected: always the whole year (tiny towers), a manual date range (more UI for the same result). A year strip under the chart outlines the weeks in view.
- **Selected day:** a click or tap on a tower picks it (hover tooltip unchanged); arrows step through class days; it opens on the busiest day. Selection is kept by date, not tower position, so it survives switching Term / Full year.
- **Needs attention:** subjects the overview marks at risk, with "attend the next N classes in a row to get back to 75%" (`classesToRecover`, counts only held classes like the percentage). Why: gives the warning an action. The page loads the overview once and passes it to By subject.
- **The skyline now scales to its column** (capped at twice its natural size) instead of scrolling sideways; phones still scroll it from 560 px with the swipe hint. Rejected: the old fixed width (left empty space beside the new folders).
- **Days off and Moved classes** became folders. Both have a + button (opens the same form as before); Days off keeps its Public holidays button next to it. No behaviour or API change.
- No backend change.

## 2026-12-10 — Daily Routine redesign (#41)

- **What the owner asked:** rebuild Daily Routine and its pop-ups to the design he approved on the canvas (boards `RoutinePage.dc.html` and `RoutinePopups.dc.html`), with better pop-ups that never scroll. Plan: `docs/superpowers/specs/2026-12-10-routine-folders.md`.
- **A day is a big coral folder** (counts, the donut, legend) beside a **timeline** (status, edit, a "Now" line, what is next) and a **consistency** card (the last 8 of that weekday per activity, and the streak). The whole-week rings stay.
- **One pop-up shell for all three** (`components/routine/RoutinePopup.js`): folder tab, tinted header, two columns from `sm` and one on phones, drawn on `<body>` above the app bar (z 900) and the phone tab bar (z 1000). **No scrolling inside**: measured at 390, 820, 1100 and 1440 px wide. **Rejected:** `max-h` with an inner scroll (what the owner did not want).
- **Add** suggests a colour not used yet and offers Morning / Afternoon / Evening and Every day / Weekdays / Weekend. **Remove** says in one sentence what will happen and opens on the day it was opened from.
- **Colours moved to `features/routine/routinePlan.js`** with the other rules (tested), so the page and pop-ups share one allow-listed list.
- **`alert()` is gone:** failures show as a toast (page) or a message in the pop-up.
- **Dropped:** the page mascot in the header, as on Deep Flow.
- **Also redesigned, at the owner's request (same page):** (1) **Whole week** is now a folder per day (ring, done / missed, the first three activities with times, "+N more"); today's is coral; a tap opens the day. (2) **Import timetable** uses the same folder pop-up: Screenshot / Paste toggle, a drop zone, a numbered "how it works" beside it, and the privacy note. This is a `look="folder"` option on the shared `ScanImportModal`, turned on only for the timetable (Daily Routine and Subjects). **Rejected:** changing it for Exams, Grades and Assignments now (those pages are not redesigned yet). In this look the review list is not a scroll box: a long semester makes the card taller and the backdrop scrolls.
- **After an independent review:** (1) "Clear the whole week" counted only the open day's activities; it now shows the week's total. (2) Add, Save and Remove send once (a second Enter or click while the first is on its way does nothing). (3) Edit asks for a time like Add does (an empty time would have broken the page). (4) Tab stays inside a pop-up; the colours are one Tab stop with arrow keys; focus goes to Add activity when the thing that opened the pop-up was removed. (5) At 320 px the consistency row and the day circles now fit. On a screen under about 700 px tall, Add and Edit are taller than the screen, so the backdrop scrolls; the pop-up itself never does.

## 2026-12-10 — Deep Flow redesign (#39)

- **What the owner asked:** rebuild Deep Flow to the design he approved on the canvas (board `FocusMode.dc.html`). Plan: `docs/superpowers/specs/2026-12-10-deep-flow-folders.md`.
- **The timer is a big coral folder** with a near-white pocket (task box, subject chips, the existing dial, 25 / 50 / 90 min presets); the right side shows four small folders (today, this week, streak, finished), the last 7 days as bars against the daily goal, and the roadmap grouped by day. The empty right-hand card is gone: the numbers read zero and the roadmap says how to start.
- **Numbers are worked out from the saved sessions** (`features/focus/focusStats.js`); no backend change. A session counts on the local day it ended; the streak survives until today is over.
- **Daily goal is a new preference** (`focusGoalMinutes`, default 2 h, 15 min to 12 h), optional like `subjectsView`, so no schema version bump and older devices simply ignore it. **Rejected:** a database column for one number.
- **The play button became a proper button** (filled coral disc as designed, named Start / Pause / Resume, works with Enter and Space). `DialTimer` also takes `controls` for the presets between edit and reset.
- **Pop-ups replaced:** "Please enter an activity name" and "Set a time first" are now a message under the task box; a failed save or clear says so there too.
- **Dropped:** the page mascot in the header (the mascot now lives in the sidebar folder).
- **After an independent review:** (1) the play button's keyboard ring used `--focus-ring`, which is not a token, so it never showed; it uses `--ring` now, and a new test (`design/cssVarsExist.test.js`) checks that every `rgb(var(--x))` in these files names a real token. (2) "Run again" used to drop the session from the list, which now also lowered the numbers; it no longer removes anything. (3) **The run now lives with the clock in AppContext** (`features/focus/useFocusRun.js`: task, start, length, saving): before, leaving Deep Flow mid-run lost the task and start, so stopping saved a wrong length (even a negative time for a 90-minute run), and a run that reached zero on another page was never saved at all. Now it is saved whichever page is open, and Deep Flow adds it to the roadmap. (4) The goal picker is a plain disclosure (closes on Escape or a tap outside) instead of an ARIA menu without arrow keys; the chips and presets are labelled groups; duplicate subject names are merged.
- **Time zones:** session times come back as UTC ISO strings because the server runs in UTC and the columns are `TIMESTAMP` without zone; the page turns them into the student's local days. If the server's time zone ever changed, the stored times would shift.

## 2026-12-09 — Subject page redesign: folder cards (#37)

- **What the owner asked:** rebuild the subject page to the design he approved on the canvas (board `SubjectHub.dc.html`). Plan: `docs/superpowers/specs/2026-12-09-subject-page-folders.md`.
- **A big folder for the subject in its own colour**, four small folders at a glance (attendance, assignments, grade, next exam), then two columns: attendance and assignments; schedule, grades, exams and flashcards. Grades, exams and flashcards are folders; their "Add" sits on the paper strip.
- **The page owns every section's data** and passes it down (`useSubjectAttendance` is new; the panels no longer fetch for themselves), so the header numbers and the sections always agree. **Rejected:** a second fetch for the header.
- **Not squeezed to fit the window.** A first version laid the page out to the window's height with every card shrunk; the owner said the cards were too compact and the canvas sizes are the right ones. So the page scrolls on shorter screens, and long lists are capped and scroll inside their own card instead of stretching the page. **Rejected:** the fit-to-window layout (and its `fit:` Tailwind screen, removed).
- **Attendance:** the four answers sit in one row with the date; a bead per recent class (oldest first, up to 14) with the next class outlined; the four latest records as chips with "Show all". Marking defaults to today's **local** date (it used UTC, which in Pakistan is yesterday until 5 AM).
- **Small fixes on the way:** exams in the subject folder are soonest first with short dates; grades' empty state has quick starts (Quiz, Assignment, Midterm, Final) that open the form with that kind picked. `Folder` gained sizes (`sm`, `md`, `lg`), a `sun` tone and a `colors` override for data colours.
- **Dropped:** the Notes "coming soon" card (Notes is off for v1) and the unused `subjectTint` helper.
- **After an independent review:** the paper-strip buttons (Add, All decks) got a 24 px tap height; removing an attendance record now asks first (one tap on a touch laptop could delete it silently) and a failed save or remove says so instead of failing quietly; the delete button no longer draws over the status on keyboard focus; the exams list shows what is still to come first, then overdue items; a test checks that each section gets the page's own data.

## 2026-12-09 — Dashboard redesign: folder cards (#35)

- **What the owner asked:** replace the dashboard with the design he approved on the design canvas (https://claude.ai/artifact/TfwQ4SHizM19tFgC3S1QZx), "fully responsive". Plan: `docs/superpowers/specs/2026-12-09-dashboard-folders.md`.
- **One motif: a folder.** Back panel with a slanted tab, a white paper inside whose top edge carries the card's label, a front pocket for the content; hovering slides the paper up (not with reduced motion). `components/dashboard/folder/Folder.js` (`Folder` for cards, `MiniFolder` for list rows, `CreditDots`). **Rejected:** one SVG stretched to each card for the outline — the tab's slanted edge distorts at different widths. The tab is a fixed-size SVG; the panel and pocket are plain boxes.
- **Colours are tokens mixed with the card colour** (`color-mix(in srgb, rgb(var(--brand)) 34%, rgb(var(--surface)))`), so each tone is opaque (the paper must not show through the pocket) and follows a custom theme. Text on a pastel pocket is `--ink`; big numbers use the `-ink` tokens. No new hard-coded colours (colour guard green). **Rejected:** semi-transparent tints (the paper showed through), and tinting each class with its subject's own colour (arbitrary hex; text on it would not reliably read).
- **Real data only.** Course code and credit hours were already on `SUBJECTS`; `GET /api/dashboard/complete` now returns `subjectId`, `code` and `creditHours` with each of today's classes (no database change). Per-subject attendance comes from the existing overview, matched by subject id, then name. Anything unknown is left out rather than shown as 0 (a blank code or credit hours comes back as `null`).
- **The rules are pure and tested** (`features/dashboard/folderData.js`): one dot per whole credit hour (max 6), attendance match, row tone (rotating coral / blue / green, solid red when at risk), today's routine items with the colour picked for today, ring slices, timeline order (nearest item still to come first, "Soon" at 20 minutes or less, then the rest), upcoming exams, open assignments and their due labels.
- **Layout:** one column on phones; stat folders two-up from 420 px and three-up from `md`; the right rail (routine, next exam, assignments) sits two-up under the main column on tablets and beside it from `xl`. Class rows drop the time under the subject below `sm`. Checked at 390, 820, 1100 and 1440 px against a mock API: no sideways scrolling and no console errors.
- **The mascot moved into a folder in the sidebar** (under the search bar; hidden when the window is under 720 px tall so the nav keeps its room). The sidebar is hidden below `lg`, so there the same folder sits beside the greeting, scaled down on phones. Clicking it opens the mascot picker that used to live on the profile card.
- **After an independent review:** (1) the server fills one default colour for any routine day never coloured, so the ring was one solid indigo circle; when every item shares a colour the slices now take token colours in turn (`ringColours`), with a 3 px gap between slices. (2) The cycling attendance and class folders hold still while hovered or focused (WCAG "pause, stop, hide"), and skip the fade with reduced motion. (3) A folder or class row is no longer a `<button>` wrapping blocks: a transparent button is laid over it, named by its action ("Open attendance"), so the HTML is valid and a screen reader does not read the whole card as the name. (4) The "Next exam" folder puts real exams ahead of plain deadlines (items saved without a type are deadlines) and says "Next deadline" when only deadlines are left. (5) A malformed due date counts as no date. Plus a render test for `Home.js` that checks every card gets its data.
- **Old saved card titles:** the focus, progress and tasks titles a student renamed (`activeDashboard.labels`) belong to cards that are gone; they stay in the saved preferences, unused and harmless, and would apply again if those cards return.
- **Removed from the dashboard, as the approved design does:** the clock, the snapshot strip, the profile trading card, the focus ring, the streak tile and the progress chart. The components are left in the codebase, unused, so any can come back as a widget. The optional widgets the student switched on and "Customize features" stay at the bottom.

## 2026-12-09 — v1 feature flags: notes, goals, study hours and budget switched off

- **What the owner asked:** v1 of the mobile app ships only the core study flow. Notes, Goals, Study hours (time track) and Budget are built but not ready for other people yet, and must not be visible, reachable, or re-enabled by anyone but him — not through a settings toggle, not by calling the API directly, not from the browser console. Habits and the Kanban board stay in for v1.
- **One list, read by both sides.** `backend/config/featureFlags.js` and `frontend/src/config/featureFlags.js` each hold the same `DISABLED_FEATURES` set. There is no third place a flag lives, no env var, header, or request field that changes it — only editing one of these two files and redeploying does.
- **Blocked on the server, not just hidden in the UI.** `backend/middleware/featureFlag.js` (`requireFeature(id)`) sits in front of `/api/notes`, `/api/goals`, `/api/budget` and `/api/study-hours` in `server.js`, before auth, before the controller. A disabled feature's route returns a plain 404 — the same shape `requireCronSecret` already uses for a route that should look like it was never built. Calling the endpoint straight from devtools gets nothing to read or write, so hiding the nav links is not what is actually stopping anyone.
- **The UI reads from the same list, three places, not one.** `frontend/src/components/layout/navItems.js` filters the shared nav config, so the links never render in the sidebar or the mobile tab bar. `frontend/src/dashboard/registry.js` filters `WIDGETS` itself (not just where it is used), so a disabled feature's dashboard widget cannot appear in the widget picker (`WidgetManager`) and cannot render even if an old saved dashboard still has it switched on (`WIDGET_BY_ID[id]` is simply gone, and `DashboardGrid` already skips an id it cannot find). `frontend/src/App.js` wraps the four routes in a new `FeatureRoute` guard that sends a direct visit to `/dashboard` instead of rendering the page, so a bookmarked or typed URL does not work either.
- **Rejected: a runtime toggle (localStorage, a context flag, a `?debug=` param).** Anything a student's own browser can flip is something a student's own browser can flip back. The owner asked for a switch only he can use, so it had to live in source, not in anything the running app carries.
- **Rejected: 403 instead of 404 on the backend.** A 403 confirms the route exists and is merely forbidden; a 404 gives nothing away, matching how the rest of the app already treats a route that is not meant to be found.
- **Not touched:** the account these features store data in, and their tests. Turning a feature back on is meant to be instant and lossless — delete its id from both `DISABLED_FEATURES` sets and redeploy, nothing else.

## 2026-12-08 — Official public holidays, imported from a free feed

- **What the owner asked:** "can we connect FocusFlow calendar with the official Google Calendar of Pakistan, and it will get the holidays from there". Yes — Google publishes a public iCalendar feed per country: no sign-in, no API key, nothing paid, which the no-paid-services rule requires.
- **A button, not a background job.** "Public holidays" on the days-off card imports this year's. **Rejected:** a nightly import that quietly writes rows into everyone's calendar. His university does hold classes on some public holidays, so days appearing unasked would silence real classes, and the student would have no idea why the reminders stopped.
- **Anything already marked wins.** The import only adds dates not already covered by an override, and says which it left alone. An imported day can be deleted like any other. **Rejected:** overwriting, or merging — a day the student marked is better information than a national feed.
- **Honest about the limit, in the UI itself.** The confirmation says papers, university breaks and days called off at short notice still need adding by hand. That is not a footnote: it is the reason the evening check-in exists, and a student who thinks the import covers everything would stop marking the days that matter most.
- **Observances are filtered out.** Google's feed carries Mother's Day and the like alongside real days off; importing those would silence classes that are actually running.
- **The feed URL could not be verified from here.** The workspace's network blocks calendar.google.com, so the code tries three known URL shapes in turn and takes the first that parses, `HOLIDAY_FEED_URL` in `.env` overrides the lot, and `scripts/check-holiday-feed.js` prints which one works and what it found — to be run from a machine with ordinary internet access. Guessing one URL and shipping it would have meant a button that silently never worked.
- **The parsing is the tested part:** folded lines, escaped commas, the exclusive DTEND (a one-day holiday is written as ending the next day), a year filter, and rubbish in giving nothing out.
- Found while testing: the card's error message only rendered inside the add form, so a failed import would have said nothing at all. It is now a banner for the whole card.

## 2026-12-08 — One teacher moving their own class, and the clash check

The second half of the swapped-day problem. A weekend can be made to run Monday's timetable (that shipped), but then a single teacher says "not Saturday, Sunday" and changes the time too — and that Sunday is already running Tuesday's classes, so the two can land on top of each other. Checking that is what the owner does in his head today.

- **A move belongs to one class on one date**, not to the timetable. `CLASS_MOVES` holds the slot, the date it was due, the date it actually is, optional new times and a note. `UNIQUE (schedule_id, from_date)` with an upsert, so moving the same class again for the same date replaces it rather than stacking duplicates. The timetable itself is never edited: next week is untouched.
- **`toDate` empty means called off for that date only** — a different thing from the `Cancelled` attendance status, which records a class that was supposed to happen and did not. This one says it was never going to happen that day.
- **`classesOn(classes, {date, weekday, moves})`** is the single answer to "what actually runs on this date": the weekday's timetable, minus what moved off, plus what moved on, at whatever times the move gave. Everything downstream — class reminders, attendance questions, the morning email — reads from it, so there is one rule rather than three. A move whose slot has since been deleted is skipped rather than crashed on.
- **`clashesIn(list)`** returns the overlapping pairs. Back-to-back is not a clash (one ends exactly as the next begins), and a class with no times is left alone rather than guessed at.
- **A clash is reported, never refused.** The university did what it did; refusing to record it would only mean the reminders are wrong as well as the timetable. The API answers a save with the clashes it causes, and the morning email names them.
- **Needs its own migration:** `node backend/scripts/migrate-class-moves.js`. Without it, nothing breaks — the scheduler and the list treat "no such table" as "nothing moved", and saving a move says which script to run.
- **The screen** is a second card on the Attendance page, "Moved classes", beneath the days-off one: pick the class off the timetable, the date it was due, and either where it went (with optional new times) or that it was called off. A clash comes back from the save and is shown as a warning above the list — saved, not refused, for the reason above.
- **Rejected:** putting moves inside the "Days that are different" card. That card answers "what is this date", one row per date; a move is about one class, and mixing two shapes in one list would make both harder to read.

## 2026-12-08 — Swapped days: a Saturday that runs Monday's classes

- **How the owner's university actually works:** a holiday kills a weekday, and the classes are not cancelled — they are moved onto a weekend day at the same times. Monday's timetable runs on the Saturday, Tuesday's on the Sunday, and the following weekend takes Wednesday's and Thursday's. FocusFlow knew none of it: it stayed silent on the Saturday (nothing on the timetable) and asked about classes on the Monday that never happened.
- **A fourth override kind, `substitute_day`, with a `follows_weekday` column.** It is the opposite of the other three: classes *do* happen, taken from another weekday. `computeDue` picks the timetable by `classDay = substitution ? follows : today's weekday`, so class reminders, the attendance questions and the morning email all move with it, at the real times. **Rejected:** a separate table. Every one of these answers the same question — what is actually happening on this date — and a second store would need its own loading, its own precedence and its own place in the skyline.
- **It outranks a range marked off earlier** (`OVERRIDE_RANK` 3). A university that calls a week off and then puts Monday's classes on the Saturday is the normal case, and the single deliberate date should win over the broad one.
- **One date per entry.** A weekend is two entries, because the Saturday follows Monday and the Sunday follows Tuesday; a range naming one weekday would be wrong whichever it named, so it is refused with a message that says why.
- **A substitution with no weekday stored changes nothing** rather than guessing a day.
- **The notification key stays the real date** (`att:db:2026-10-10`), so a substituted class can never collide with the weekday it came from.
- **Still to come:** the per-class part — one teacher moving their own class off the official swapped day, and the clash check against whatever weekday that day is already running. That is the half the owner currently does in his head, and it needs the day-level swap underneath it first.
- **Needs the migration again:** `node backend/scripts/migrate-calendar-overrides.js` adds `follows_weekday`. It is idempotent. Without it, holidays and paper periods carry on working — the scheduler and the list both ask again without the column (42703) — and only swapped days are unavailable.

## 2026-12-08 — The skyline shows the days off, and which paper was sat

- **What was wrong:** a holiday looked exactly like a day that simply had no classes (an empty tile), and a paper day looked like an ordinary class day. The student could not tell, looking at his own year, which days were papers.
- **Marked days are outlined, not recoloured.** A dashed outline on the top face says "this day was deliberately off", and it survives every palette and all three camera angles. A holiday with nothing on it is also tinted with `--sage`, read off the document the same way the brand colour already was (`useTokenRgb`), so it is visible rather than empty. **Rejected:** a new hard-coded colour, which would have broken the rule that colours come from tokens, and a colour-only distinction, which disappears on a dark or unusual palette.
- **A paper day keeps its attended height.** The student was in and sat an exam; flattening it would lose that. The hover names the period ("Midterms") and lists the papers sat that day, which is what was asked for.
- **The papers come from the Exams page**, matched by date to the marked range — no new storage. A day inside a paper period with no paper simply has an empty list, which is the honest answer.
- **Best effort:** if either the overrides or the exams call fails, the chart draws without the marks rather than not at all. The page is about attendance first.

---

## 2026-12-08 — "The class didn't happen": a third answer to the attendance question

- **The problem (owner):** the class is on the timetable, he turns up, and the teacher cannot take it. The email offers only Attended and Missed. "Missed" is a lie that costs him attendance percentage for a class that never ran, and ignoring the email reads as a gap. The teacher later takes a makeup class, which is its own record on its own day.
- **A new `Cancelled` status**, counted in neither half of the percentage — the same arithmetic `Excused` already had, because `summarize()` divides by present + absent + late only. **Rejected:** reusing `Excused`. It describes the student being excused; this describes the class not happening, and the two need telling apart later, not least because a makeup class follows one and not the other.
- **No migration needed.** `SUBJECT_ATTENDANCE.status` is a plain `VARCHAR(12)` with no constraint, so a new value costs nothing — this can be merged and deployed mid-midterms with no database step.
- **A real button everywhere — email, phone, tablet.** It was first built to open the page instead, on the assumption that a pop-up only shows two buttons reliably; the owner corrected that from his own devices, so it is a third one-tap action like the other two. A platform that shows fewer simply drops it, and the notification still opens the page.
- **No attendance report email after it.** A report would be a third message about a class that did not take place, and the percentage has not moved. That changed what the phone needed: `public/sw.js` used to skip its own confirmation for every attendance answer because the report push did that job, which would have left this answer saving in silence. The server now sends a heading back when no report is coming, and the phone confirms whenever it gets one.
- **Rejected for now:** a reason box ("teacher could not come"). It needs a `remarks` column and so a migration, and the thing that was actually hurting him is the status. It is a small follow-up if he wants it.
- Both answer-page and reminder-email fixtures were re-captured on purpose; the diff was checked to touch the attendance pages and the attendance email alone.

---

## 2026-12-08 — Days with no classes: papers, holidays, and the evening question

Full reasoning in `docs/superpowers/specs/2026-12-08-calendar-overrides.md`. Reported by the owner during his own midterms: classes are cancelled for the paper weeks, but FocusFlow kept asking "Did you attend Compiler Construction?" after every timetabled slot, so unanswered days read as missed classes for classes that never happened. Same on Iqbal Day, and on days called off for rain.

- **One idea, not three.** Papers, public holidays, rain days and university breaks are the same fact: a range of dates on which the timetable does not apply. So there is one `CALENDAR_OVERRIDES` row — `kind` (`holiday`, `exam_period`, `no_class`), a date range, a name — and everything else either creates one or reacts to one. **Rejected:** a separate holidays table and exam-periods table, which would duplicate every rule.
- **What reminders do** (`utils/reminders.js`, `overrideFor` + `computeDue`): `holiday`/`no_class` silences class reminders and attendance prompts, and the morning email says what the day is instead of listing classes. `exam_period` silences the per-class question too, but each of that day's exams gets **"Did you sit [paper]?"**. With no override on a date, behaviour is exactly what it was before, which a test pins down.
- **The paper question writes a normal attendance record** for the exam's subject, reusing the existing answer token, the answer pages and the report email. **Rejected:** a separate paper-attendance table, which would need its own summary, percentage and place in the skyline. An exam with no subject gets no question, because attendance is per subject everywhere in the app.
- **The evening question** ("Anything different about tomorrow?", `checkin_enabled` / `checkin_time`, default 21:00) is asked only when the answer can change something: tomorrow has classes on the timetable and is not already marked. A free day, a weekend, or a week already marked as papers is a quiet evening. **Rejected:** asking every night whatever the day — a message that is usually pointless gets ignored, and then the one that matters is ignored too.
- **21:00, not midnight.** The owner asked for about 12 a.m. An answer at midnight is too late to be useful for the 07:00 morning email, and he is likely asleep. The time is his to change in Settings > Reminders. Past midnight the question stops being asked at all, so a late catch-up can never ask about the wrong day.
- **The answer opens a page, it does not parse a reply.** The owner's first sketch was replying to the email with the dates. Free text is unbounded (typos, date formats, "till Friday") and the app has no AI and stays rule-based. The answer pages already work without a login and already carry the student's theme, so the question reuses them: one tap for "Normal classes", or a range plus a name for a holiday or papers. **Rejected:** reply parsing.
- **In the app:** a "Days with no classes" card on the Attendance page adds, lists and removes the same ranges.
- **Dates are checked strictly, and a range is capped at 366 days.** Found in review. The dates reach Postgres as `CAST(:d AS DATE)`, which also accepts `infinity`, `today` and `epoch`, and the only check was a string comparison — so `-infinity` to `infinity` would have turned every reminder off for ever, from a link that needs no login and lasts three days. They must now be real calendar dates written as YYYY-MM-DD (the round trip rejects 2026-02-30 as well as the wrong shape), and the cap means one bad answer cannot mute the app permanently. **Rejected:** trusting the date inputs in the form and the app's own callers, which says nothing about a forwarded email.
- **Before the migration, the evening question is not asked at all.** The answer would have nowhere to go, so it would be an email that can never be answered — worse than no email. Listing days off says nothing is marked, and adding one names the script to run.
- **Still to come:** the skyline drawing paper and holiday days differently with a hover saying which paper (#20), and auto-filling official Pakistan holidays from Google's public feed (#21) — which can never know about papers or rain days, so it is a convenience on top of marking them by hand, never a replacement.
- **Needs the migration:** `node backend/scripts/migrate-calendar-overrides.js` (adds `CALENDAR_OVERRIDES` and two `NOTIFICATION_SETTINGS` columns). Without it, reminders carry on exactly as before (the scheduler treats "no such table" as "no overrides"), but the new card and saving reminder settings will not work.

---

## 2026-12-08 — Exam date sheets scanned as garbage

- **What went wrong (owner's screenshots):** uploading a midterm date sheet on the Exams page gave "Couldn't find any exams", and the debug panel showed scrambled text. Pasting the same table by hand worked, so the parser was fine and only the reading was broken.
- **Cause:** `ScanImportModal.js` turned on reading-by-word-position for the timetable scanner alone (`const table = kind === subjectsScan`). Every other scanner, the date sheet included, read the image as one block of text, and a block reader mixes the columns of a bordered table.
- **Fix:** the exams scanner reads by position too; `tableLayout.js` learned the date sheet's headers (Date, Time, Location, Seat, Invigilator). A header word it does not recognise now takes the column of the header word beside it, so "Course **Title**" no longer drags the "Course **Code**" column's left edge across it — the bug that first appeared when the date-sheet headers were added.
- **Checked with** a test built from the owner's own date sheet (its real course codes and column positions), plus the whole suite.

---

## 2026-11-08 — Android app: Version 1 screen flow (a plan, no code changed)

- **What:** `docs/mobile/FocusFlow Screen Flow V1.pdf` plans the Android app: 56 frames with IDs, 332 connections, a build order and a card for each screen. The same plan is in the Claude design system, whose README makes Claude Design read it before every screen, design one at a time and report progress.
- **Five tabs:** Today, Subjects, Study, Plan, Progress, each answering one question. Settings sits behind the student's picture. **Rejected:** the web's six items with nine features behind More and 9px labels; a "Me" tab mixing grades with settings.
- **Version 1 is the daily study loop.** Notes, Budget, Goals, Daily Routine, the cube, workspaces and the LMS sign-in wait, and stay on the web. The owner confirmed this cut on 2026-11-08. **Rejected:** rebuilding everything before the first launch. Each screen has to be rebuilt in React Native, so scope is the biggest cost.
- **Onboarding is three steps ending on the student's own classes:** mascot, timetable, reminders. **Rejected:** the web's six steps, which ask for phone, birthday and pronouns before giving anything back.
- **Design order starts with Today, not login,** so that the main screen sets the look.
- **Found while planning:** there is no delete-account feature, and Google Play requires one in the app and on the web. The screen is designed (E7); the server part is not built.
- **Mobile tokens differ from the web on purpose:** text colours use the values from `deriveTokens.js`'s readability guard, because the default theme skips that guard (white on coral is 2.96:1). `tokens.css` here is unchanged, so the web still has this problem.

---

## 2026-10-31 — Subject page redesign; "&amp;" names; duplicate subjects merged back

- **What went wrong (owner's screenshots):** subjects made by the LMS sync showed "HCI &amp; Computer Graphics Lab" (the LMS sends names HTML-escaped) and a code like `IUIC_COURSE_FALL26_589` that overflowed the cube; and some subject pages had no attendance. Nothing was deleted: the sync could not match "HCI &amp; ..." to the student's own "HCI & ...", so it made a **second, empty copy**, and the marks the student had made were still on the original.
- **Fix, going forward:** every name from the LMS (courses, assignments, quizzes, files, marks) is decoded once (`decodeEntities`); an LMS subject gets a short code from its name (`acronym`, "HCICGL"), the long section name is kept only as `section`.
- **Fix, for what already exists (runs at the start of every sync):** a copy made by the sync is merged into the student's own subject with the same name: assignments, grades, exams, notes, decks, study hours, class dates, marks and the class times move over; attendance moves day by day (a day the original already has is kept); the LMS mapping points at the original; then the copy is removed. A copy with no original is kept but cleaned (decoded name, short code). A student's own subject is never renamed, recoded or removed. Copies whose names differ in more than case and symbols (for example "ADBMS" against "Advance Database Management Systems") cannot be matched safely and stay: the student deletes them by hand.
- **Subject page:** a slim header filled with a light tint of the subject's colour (code, target, teacher, term, credits); the pencil (opens that subject's edit form: `/subjects?edit=<id>`) and the delete button (design unchanged) show only when the header is pointed at, always on touch screens. The sections are compact cards, each a light tint from the design tokens (class schedule, assignments, attendance, grades, exams, flashcards), in two columns on a laptop so most fit on one screen, one column on a phone; long lists scroll inside their card. `Panel` gained optional `tone` and `compact` and `EmptyState` a `compact` size; their defaults are unchanged everywhere else.

---

## 2026-10-31 — Subject page: assignment progress graph; local file links; slow-query switch

- **Subject page:** the assignments panel (already filtered to that subject) now starts with a ring showing the percentage submitted, "N of M submitted", a bar split into done / in progress / to do, and a red "N overdue" count. Each assignment also lists the teacher's files. Nothing is drawn for a subject with no assignments.
- **Why the teacher's PDF showed a 404 page on the owner's PC only:** Create React App's `proxy` setting forwards `/api` to the backend only for requests that do not ask for a web page, and a link opened in a new tab does ask for one, so the front end answered with its own 404. `src/setupProxy.js` (development only; the build ignores it) forwards every `/api` request, as `vercel.json` already does on the live site.
- **Attendance wording:** the card now says plainly that the LMS does not allow other apps to read attendance, that everything else syncs on its own, and tucks the how-to into "How to bring in my attendance".
- **Slowness:** not guessed at. `SLOW_SQL_MS=300` (backend `.env`) prints one line per database query slower than that: the start of the statement and its time, never the values. Suspects, in order: the database is in Seoul (every query pays the distance, and some pages run ten or more one after another), the development build with React's strict mode (each request twice), and the heavy shadows and 3D scenes on a modest laptop. The LMS adds a few small queries and runs in the background.

---

## 2026-10-31 — LMS: assignment files, emails, and attendance by paste

- **Teacher's files:** each assignment's attachments (a PDF, a lab file) are listed on its board card and open in a new tab. Only the name, size and the file's path on the LMS are stored (table `LMS_FILES`); the file itself is **not stored**. `GET /api/lms/file/:id` fetches it from the LMS with the student's own key and streams it on (25 MB cap, `nosniff`, never cached). PDFs and images open in the page; anything else is offered as a download, because an HTML file from a teacher must never run on our address. A redirect is never followed, only paths on the LMS's own address are fetched, and a "login page" answer from the LMS (a refused key) is reported, not passed on. The assignment's own text (HTML) becomes the card's note, as plain words, when the card is created.
- **Emails:** the existing morning email (time chosen in Settings > Reminders) already lists today's classes, quizzes and assignments because the LMS data lives in the same tables. It now also has **"Not submitted yet"**: every assignment not done that is overdue, due later or has no date, overdue first (at most 8, then "and N more"). A **"New assignment / New quiz on your LMS"** email goes out once per new item the LMS added after the student connected (not the first import, so connecting never sends ten emails at once; the reminder log keeps it to one each). Both follow the "deadline reminders" switch. Emails are built in the same templates as before: no emoji, line icons only.
- **Attendance (Present/Absent) cannot come from the LMS automatically.** The API gives no attendance functions to a student, and the sign-in key has no private part for Moodle's auto-login. What is possible and safe: the student copies the course's Attendance page (select all, copy) and pastes it under Settings > University LMS. Rules (no AI) read each dated class and its status; "?" and notes are skipped; two sessions on one day give one record (Present only if all were). They check first (nothing saved), then import. The LMS is the official record, so a day it marks replaces the student's own mark for that day. Rejected: a browser bookmarklet or extension (clumsy on phones), asking for the student's Microsoft password.
- **Needs** the migration again (`node backend/scripts/migrate-lms.js`: adds `LMS_FILES`); without it files simply do not appear and the rest works.

---

## 2026-10-31 — LMS phase 2: quizzes and marks (read-only)

- **What:** the same sync now also (1) turns each quiz in the LMS calendar into a **Quiz** in Exams & Deadlines (date and local time, moved when the teacher moves it, left alone if the student deleted it), and (2) stores the student's marks per course and shows them on the Grades page under "From your LMS".
- **Why marks are separate from the student's own grades:** the GPA code treats weight-less marks as "total score over total possible", so importing them into `GRADES` would silently change the CGPA mid-semester (3/3 on one quiz reads as 100%). The owner can later decide how an LMS mark maps to a weight. Until then they are shown for reference and say so on the page. New table `LMS_GRADES` (additive, in `migrate-lms.js` and `postgres-init.sql`); marks are written in one batched statement and only when something changed.
- **Safe if the new table is missing:** a problem with the marks (no table yet, or the LMS declining) never stops the rest of the sync; only a refused key does. The marks panel shows nothing without data.
- **Not possible yet: Present/Absent per class.** The LMS API gives no attendance functions, and the key from the sign-in has no private part (Moodle's auto-login needs one), so the attendance page cannot be read on the student's behalf. It stays the student's own "Did you attend?" answer; the semester's class dates still give the real total.
- **Also fixed here (owner's screenshot):** the dashboard profile card had no width limit in a one-column page, so the mascot, sized from the card's width, filled a whole row and was cropped. The card is now 24rem wide and centred below the large-screen layout.
- **Rejected:** writing LMS marks into `GRADES` (changes the CGPA); fetching the PDF files attached to assignments (needs file storage and is not asked for yet).

---

## 2026-10-31 — Connect to the university LMS (read-only), phase 1

- **What:** a student can connect their own Moodle LMS account in Settings > University LMS. FocusFlow then brings in their courses (as subjects, with the class day, time and room read from the course name), their assignments (as board cards, moved to Done once the LMS says "submitted"), and the semester's class dates from the LMS calendar (so the attendance row can say "9 of 16 classes left, last class 26 Feb"). It refreshes when the dashboard opens (at most once per visit) and every 20 minutes on the server. Plan and evidence: `docs/superpowers/specs/2026-10-31-lms-connect.md`.
- **Why:** the owner's university runs Moodle 5.0 and the dean allowed it. A read-only test with the owner's own key showed courses, assignments with due dates and submission status, grades and the calendar are readable through Moodle's official mobile API.
- **How the key is obtained:** the student signs in on the university's own page (Microsoft 365). Moodle's launch address hands the key back to an "app name" (it refuses web addresses: found on the owner's first try, "the value of urlscheme isn't valid"). FocusFlow claims `web+focusflow` in the browser (`registerProtocolHandler`), so the redirect opens `/settings?open=lms&lmskey=...`; the settings page sends the key once to `POST /api/lms/connect` and wipes it from the address. Where a browser cannot do that, the manual way (`moodlemobile` scheme, copy the redirect address from the browser's developer tools) and a paste box still work. FocusFlow never sees a password.
- **Key safety:** stored in `LMS_CONNECTIONS.token_enc`, AES-256-GCM with `LMS_TOKEN_KEY` (32 random bytes, base64, set on Render). Never returned in a response, never logged, never in `localStorage`. The site address is fixed on the server (`LMS_BASE_URL`, default the university), so no user can point the server at another address. Only `..._get_...` functions are ever called.
- **The student's edits win:** an LMS course that matches a subject they already have (same name, ignoring case and symbols) is linked, not duplicated, and never renamed; a deleted subject or card stays deleted; the class slot is only added to a subject that has none; a card is moved by the LMS only when the assignment becomes "submitted"; a changed title or due date follows the teacher.
- **Failure rules:** a key the LMS rejects marks the connection "needs reconnect" (a message, never a sign-out); an LMS outage just skips that run. If `LMS_TOKEN_KEY` or the tables are missing, the feature shows "not switched on" and the rest of the app is untouched.
- **A first sync runs in the background (found on the owner's first try: HTTP 408 after 30 s):** it asks the LMS about every course, assignment and month, and writes rows to a database in another country, which takes longer than a request may last. `connect` and `sync` wait up to 15 s for the result and otherwise answer "syncing"; the card shows "Syncing now..." and checks again every 3 s. New class dates are written in one batched statement instead of one per date. A server error on the status call shows "could not reach the server", not "not switched on".
- **Not in phase 1:** Present/Absent per class (the API gives no attendance functions and the token had no private key for auto-login), grades, quizzes. Attendance status stays the student's own "Did you attend?" answer.
- **Rejected:** storing passwords; scraping with a student's login (breaks with Microsoft sign-in, fragile, unsafe); a browser extension; writing anything back to the LMS; asking the user for the LMS address.

---

## 2026-10-31 — Pick your own picture instead of a mascot

- **What:** the mascot pop-up has an "Add a picture of yourself" button above the mascots. A chosen photo is centre-cropped to a square, shrunk to 256 px and saved as a JPEG (`components/ui/avatarImage.js`). Picking a mascot clears the photo and picking a photo clears the mascot, as before. It is offered from the dashboard card, Settings and the header menu.
- **Why:** a student may prefer their own face to a cartoon. The old header upload saved the raw photo, which could be megabytes; anything over 60 KB was kept on that device only (`forServer`). The shrunk picture is about 20-40 KB, so it now syncs to the account.
- **Files that are not images, or are over 10 MB, are refused with a plain message;** the pop-up stays open and nothing changes.
- **Rejected:** uploading photos to a server or storage bucket (needs new infrastructure and a paid-tier risk); a separate "profile picture" page (the one pop-up already decides what represents you).

---

## 2026-10-31 — Profile card: trading card chosen over a floating mascot with orbiting bubbles

- **Decision:** you compared the trading card with a mascot on a pedestal with three orbiting stat bubbles and kept the trading card. The orbit version and its temporary `?card=orbit` switch were deleted.
- **Why the orbit lost:** your pick. For the record, it needed the ring drawn twice to pass bubbles behind and in front of the mascot, and a moving target is harder to hit on a phone.

---

## 2026-10-31 — Dashboard profile card as a collectible trading card

- The owner found the old card (mascot on a coral fade, three numbers) old fashioned. It is now drawn like a trading card (`ProfileCard.js`): a coral frame, a light art window where the mascot stands, **its head stepping out over the window's top edge** (the mascot hangs from the top of the window and a clip layer cuts it at the window's bottom and sides; sized with plain percentages (135% of the window width, a -13.5% top margin) and no container-query units or 3D flattening, after the first version showed no mascot in the owner's dashboard), a corner badge (the segment, for example "Gen Z"), a **nameplate banner** at the window's foot, and three **power stats** (Streak, Done, Focus) as small tiles with bars that fill toward a goal (14 days, 20 tasks, 10 sessions; capped at full).
- The card **leans toward the pointer** (at most 9 degrees, 3D) with a soft shine that follows it. No tilt on touch or for reduced motion. The photo (avatar) and no-mascot cases keep working inside the art window; Change mascot, the picker and poking the mascot are unchanged.
- Options offered and not built: an XP ring, a floating mascot with orbiting bubbles, a die-cut sticker, a talking mascot. The trading card was the owner's pick.
- Mascot sprites have different amounts of empty space under their feet; the nameplate and a light fade at the foot of the window turn that space into part of the design.

---

## 2026-10-30 — Attendance skyline: the hover tooltip follows its tower in every view

- Bug: the chart measured its position on screen once, when the page opened. After scrolling (and after the layout changed when the data or the camera changed, most visible in the Skyline view) the tooltip appeared away from the tower, up to the scroll distance off. Fix: measure the chart when a new tower is hovered (one measurement per tower change, still cheap), hide the tooltip while the page scrolls or resizes, and place it with `tooltipPlacement`: above the tower, below it when there is no room above, never past the screen edges (tested).
- Checked in a real browser: Skyline view, page scrolled 160px, tooltip 8px above the tallest tower and centred on it (it was 158px away before).

---

## 2026-10-30 — Attendance skyline: subjects as bead strings

- The "By subject" list shows each subject as a **string of clay beads, one per class in the chosen year, oldest first**: a filled bead in the subject colour = attended, filled with a warning ring = late, a hollow dashed red ring = missed, a hollow dotted ring = excused. A legend sits under the heading. Hovering or focusing a bead shows a small tooltip with the date and the status. The percentage (warning icon under 75%) and "N attended · N missed" stay on the right. More than 40 classes show the latest 40 and "+N earlier".
- Data: the page already loads `GET /api/subject-attendance/all`; each class there now also carries `subjectId` (additive, same user scope, no database change). `subjectBeads` groups by id and falls back to the subject name for an older server; pure and tested.
- Chosen over test tubes, batteries, a flower and a brick wall (owner picked the beads): beads show WHEN classes were missed, not only how many.
- Bead shading uses design tokens (surface and ink with alpha), passing the colour guard.

---

## 2026-10-28 — Attendance skyline: viewpoint buttons

- Three buttons (Isometric, Skyline, Top) change the camera, and the chart glides there in 0.75 s (eased; instant for reduced motion). Isometric is the original. **Skyline** looks from the side on **level ground** (the week axis has no vertical part), bars 2.2 times taller, and the months along a straight baseline under the front edge, like a city skyline; empty days keep a thin slab instead of thick bricks. (The first Skyline was rejected by the owner: tilted ground, month line slanting high above the bars.) Each viewpoint carries a `wall` amount (1 = month labels on the wall above, 0 = on the baseline below) that is interpolated with the camera. **Top** looks straight down, a flat heatmap grid with no tower height.
- How: a viewpoint is two basis vectors plus a height scale. The animation interpolates those numbers and recomputes every tower's points per frame (`slabLayout`, `lerpView`, `easeInOut`, pure and tested). Each tower stays memoized on its point strings. The canvas resizes to fit each view; the four stat blocks sit around the chart only in the isometric view and in a row under it in the other two. Weekday letters are hidden in the Skyline view (days are squeezed together there and the letters overlapped).
- **Rejected:** a CSS 3D rotation of the whole picture (the towers need correct back-to-front overlap, and the SVG painter order only works for this one camera family; interpolating the projection keeps it right); the circular chart from the owner's references (a different chart type, not a viewpoint; offered separately).
- Not saved between visits; it opens in Isometric every time.

---

## 2026-10-25 — Subjects: the same tube graph in both views, small tooltip, equal mascots

- The cube view now uses the same Your Week tube graph (`WeekBeads`) as the table view, at the top right of the hero (it used to be the week timeline, centred low). `WeekTimeline.js` stays in the repo but is no longer used on the page.
- Pointing at, focusing or tapping a capsule shows a small tooltip (fixed, kept on screen): subject name, teacher (TBA when none), day and time, room. Escape or leaving hides it. The old one-line caption under the graph stays.
- The mascot is the same size in both views (about 10rem on desktop): the table view's grew from 120px to 160px, the cube view's shrank from 15-17rem to 10rem.
- Rejected: a bigger tooltip card (the owner wants it small).

---

## 2026-10-24 — Attendance skyline: the hover lists the day's classes

### Decided
- Hovering a tower now shows each class of that day with its name and a clear status: Attended, Attended (late), Missed or Excused (check, clock, X and dash line icons). Before it only showed the date and "N classes attended".
- `GET /api/subject-attendance/all` stays backward compatible (same fields) and adds `classes: [{ name, code, status }]` per day, from a LEFT JOIN to SUBJECTS scoped to the same user (bound parameters). No database change. A record whose subject was deleted shows "Class".
- **Rejected:** a second request per hover (slow, flickers); a click-to-open panel (the owner asked for hover).

---

## 2026-10-18 — Subjects: the cube carries the information; layout changes in both views

### Decided
- **Each cube face is one subject** (`cubeFaces.js`, `faceTiles`): the centre block shows the code and name, the 8 around it show Theory or Lab, credits, teacher, room, first class, second class or end time, attendance % (warning tone under 75%) and classes attended. Labels are small lucide icons, not tiny words; values have minimum sizes (about 12px on desktop, 10.5px on phones) and short "compact" forms on small blocks (`isCompact`: "Ms. Latif", "2 cr", "5/6"). With more than six subjects, a face that has turned away from the viewer gets the next subject (`cubeMotion.js`), so every subject comes round.
- **No pop-up card** (owner: "I want the information on the cube"): `SubjectDetailCard` is deleted. Tapping a centre block opens the subject; tapping another block turns that face to the front and holds the tumble for 6 s. Edit and delete live on the subject's page and in the table view.
- **Light cube, no black border:** light piece faces, pastel tints of each subject's colour per block, deep-colour text.
- **Motion:** a slow continuous tumble in all directions (one requestAnimationFrame loop writes the whole-cube matrix to one element, no React render per frame), a gentle float, and about every 25-30 s a short show of 4-6 twists that then solves itself. **Drag to spin** with the mouse or a finger (trackball style, a little inertia; a drag is not a click). Reduced motion: no tumble, float or show; drag still works. Pauses off screen and when the tab is hidden.
- **Size:** about min(17rem, 38vh) on desktop so the cube, its float and the buttons fit a 1366x768 laptop screen; about 13rem on phones with a 16px gutter at any tumble angle.
- **Table view:** the old tube week graph (`WeekBeads`) is back here (the cube view keeps the week timeline); the Import, Add and Progress graph buttons moved to the bottom under the grid, so they move down as subjects are added; the mascot sits under the title.
- **Both views:** the Cube/Table switch is smaller (about 32px tall) and sits under the week graph, not in the header. Cube view: the mascot moved up.
- **Rejected:** keeping the pop-up card; dark cube body; a fixed front view without drag.
- **Checked in a real browser:** light cube, faces consistent after the self-solve show, drag rotates it, buttons inside 1366x768, no sideways scroll on phones, table view layout. The final text sizes after the readability fix were checked by tests and the strict build, not by eye.

---

## 2026-10-18 — Subjects page: choose Cube or Table

### Decided
- **Two views with a switch.** The owner likes the Rubik's cube but also wanted the ORIGINAL periodic table back (the one on the page this morning, git `cb84423a`), with each student choosing. A pill switch "Cube | Table" (`ViewSwitch.js`, lucide Box and LayoutGrid icons, a radio group with arrow keys) sits in the page header. Default: Cube. The switch is hidden while loading, on error, and when there are no subjects (the empty state shows instead).
- **The choice is a preference, saved per student and synced.** `subjectsView: 'cube' | 'table'` lives in `preferences/migrate.js` (any unknown or missing value means 'cube'), is exposed by `PreferencesProvider` and read with `useSubjectsView()`, and syncs to the account through the existing `USER_PREFERENCES` sync. **The schema version was deliberately NOT bumped** (it stays 3): `subjectsView` is an optional key, and a higher version number would make an older copy of the app discard the whole saved preferences (profile, dashboards, theme) when it receives them. Rejected: bumping to v4 for that reason.
- **Table view (`PeriodicTable.js`)** is the original restored: element tiles (number, code, name, credit dots, dashed labs), one element drawn large that cycles through the subjects every 3.2 s (pointing at a tile shows it) with Open, Edit and Delete, the Theory/Labs/day chips, and the header with the page mascot and the Progress graph, Import timetable and Add subject buttons. One deliberate change: the week card is the new **week timeline**, not the old tubes (the owner said the tubes do not look good).
- **Cube view** is unchanged (header without a mascot, mascot left, cube centre, timeline right, buttons under the cube). Each view shows exactly one mascot.
- **Phones (table view):** the header wraps (title, then the switch on its own line, then the three compact buttons and the mascot), and the week timeline sits below the header at full width; it used to overlap the title and the header made the page about 777px wide on a 375px screen.
- **Checked in a real browser:** switching both ways, the choice surviving a reload, one mascot per view, no sideways scrolling at 360px and 375px in either view, and the desktop table header with the timeline top right not overlapping the title.

---

## 2026-10-18 — Subjects page: a 3D Rubik's cube (replaces the periodic table)

Plan: `docs/superpowers/specs/2026-10-18-subjects-rubiks-cube.md`. The periodic-table entries below are superseded; the week timeline, the free-standing mascot and the atom-chart page stay.

### Decided
- **Layout.** Header (title and subtitle only, no header mascot). Desktop: the mascot on the left (about 15rem, 17rem on xl, speech bubble above), a big floating **Rubik's cube** in the centre, the **week timeline** on the right, all vertically centred; the **Progress graph, Import timetable and Add subject** buttons sit under the cube. Phones: mascot, cube, buttons, the detail card when open, then the week timeline. The Theory/Labs/day filter chips are gone (there are no boxes to light up).
- **The cube (`RubikCube.js`, pure maths in `rubikModel.js`).** A real 3 x 3 x 3 cube in CSS 3D: 26 pieces, each with a position and a rotation matrix. Subject stickers fill the front face first, then the right and top faces (theory first, then labs): a soft tile in the subject's colour with its course code; the other stickers are plain cream tiles on a dark body. A layer twist animates only that layer from `rotateX(0deg) matrix3d(M)` to `rotateX(90deg) matrix3d(M)` and then bakes the rotation into `M`.
- **Idle loop.** The cube floats and sways, does one random twist every 3.5 s (never undoing the previous one), and features the subjects one by one (glowing sticker plus a caption with code, name and next class). History is capped at 12 twists, then it solves itself and carries on.
- **Tap a subject.** The loop stops, the cube solves itself by playing its twists backwards quickly, turns that face to the front, lifts the sticker, and the **detail card** (`SubjectDetailCard.js`) appears: code and name, Theory or Lab, teacher (TBA when none), credits, an **attendance ring** (subject colour, warning colour under 75%, "6 of 8 classes attended" or "No attendance yet", from `useSubjectStats`), every class with day, 12-hour time and room (today first), and Open, Edit, Delete. On xl+ the card sits to the right and the cube shrinks and moves left so the whole front face and the buttons stay visible; below xl the card goes under the buttons. Escape, the close button or a click outside closes it and the loop resumes.
- **Easy to hit.** The cube pauses (no twists, no sway) while the pointer is over it, and for 4 s after a touch, so a sticker never moves under a finger. Reduced motion: no float, sway or twists; a tap shows the card at once. The loop also pauses off screen and when the tab is hidden.
- **Accessibility.** Subject stickers are labelled buttons; a visually hidden list offers every subject without the 3D; the card is a labelled region that takes focus and returns it on close.
- **Removed:** the periodic-table mosaic (`SubjectTable.js`) and the rotating prism (`SubjectCube.js`). `subjectPalette` moved to `components/subjects/subjectPalette.js`; shared helpers are in `subjectInfo.js`.
- **Rejected:** three.js or another 3D library (26 small pieces do not need it); a cube that only spins as one block (the owner wants it to solve itself, which needs real layer twists).
- **Checked in a real browser** (the real page with sample data): twists, self-solve and card at 1366px, 1024px and 375px; a real mouse click on a paused cube; no sticker mirroring (every piece matrix has determinant +1); phone gutter of 29px or more while the cube sways; all three buttons clickable with the card open. Not checked: a real phone's touch, and the student's own mascot.

---

## 2026-10-18 — Subjects page: periodic table; atom chart on its own page

### Decided
- **The Subjects page shows only the periodic table** (the owner's request after seeing the first version with the chart beside it). The atom chart lives on its own page, `Pages/SubjectProgressPage.js`, route `/subjects/progress` (declared before `/subjects/:id`), reached from a "Progress graph" button in the Subjects header.
- **Layout (`SubjectTable.js`), from the owner's third drawing: a uniform 5-column grid.** Column 1 rows 1-2: the first two theory subjects. Column 2 rows 1-2: the student's **mascot** (`MascotCorner.js`), free-standing with no card, with a speech bubble above it. Columns 3-4 rows 1-2: the **3D block grid** (`SubjectBlocks3D.js`), no card. Column 5 rows 1-2: the Your Week graph. Below, rows of five: theory boxes fill from the LEFT and lab boxes (dashed) fill from the RIGHT in the same rows (`layoutZones`: each row takes ceil(remaining labs / remaining rows) labs, so 5 theory + 5 labs gives TTLLL then TTTLL). No separate Labs section.
- **Subject cube (`SubjectCube.js`), a rotating 3D prism with no card.** The owner chose a cube from four 3D options (coverflow, cube, card deck, drum; a flat 2D loop and a 3D clay-block grid were tried and rejected before). Columns 3-4 rows 1-2 hold a four-faced prism (CSS 3D: `perspective` about 900px, `preserve-3d`, each face `rotateY(k*90deg) translateZ(width/2)`, prism `translateZ(-width/2) rotateY(-turn*90deg)`), sized from its cell with container-query units. It turns one quarter every 3.2 s in one direction forever (an ever-growing `turn` counter), and the face about to come round is filled with the NEXT subject just before the turn, so only four faces exist whatever the number of subjects. A face is a soft clay tint of the subject's colour: Theory/Lab label, code in its deep colour with an underline, name, teacher (TBA when none), credits, up to 2 class lines (today first with a Today pill, 12-hour range, room). "n of N", clickable position dots and Open sit under the cube as plain text. Pointing at or focusing a box (or the cube) turns it to that subject and pauses; no cube and no 3D transform at all for reduced motion (one flat face, instant swap); pauses off screen; the day filter skips dimmed subjects. Only the front face is exposed to screen readers. Needs a browser with container-query units (about 2023+).
- **Simpler and calmer (owner: "too messy, I like simple things").** Boxes show ONLY the course code, the name on one line (ellipsis, full name in the `title`) and the credit dots: no times, rooms or days. They are small (min 3.75rem, p-2, gap-2); on hover or focus a box lifts 2px with a soft shadow, the cube turns to that subject, and Edit and Delete icons appear (always visible on touch). The footer hint is gone. All schedule details live in the cube face and in the graph tooltips. The top band is two rows of 5.25rem (about 11rem) with the mascot (about 7rem), the cube (compact faces, 8.5rem on desktop, 9.5rem on phones) and the week graph.
- **What a box shows** (see "Simpler and calmer" above): code, name and credit dots only. The atomic number and the credit-hours number were dropped earlier; times and rooms moved to the cube face and the graph tooltips in the last round.
- **Your Week is now a week timeline (`WeekTimeline.js`), replacing the tall tube graph (owner: "the tubes are too big and do not look good").** Five slim rows Mon-Fri (Sat/Sun only when they have classes), each a thin track for the college day (at least 8 to 14, widened to whole hours around the earliest start and latest end). Every class is a rounded pill in its subject's colour, placed at its start time and as wide as its duration (min 5%). Overlapping classes share up to three thin lanes inside the SAME track height, so a day never grows and the card never clips (`timelineHeight(days)` is tested against the band height). Today's row is tinted sage with the letter in the accent colour; ticks at 8, 12 and 4; summary "N classes, X is busiest". Hovering, focusing or tapping a pill lifts it and shows the body-level tooltip: code and name, teacher (TBA when none), full day with the 12-hour range, room and a Today pill; Escape or a tap elsewhere closes it. Subject boxes show no pop-up.
- **Box actions:** clicking a box opens the subject; small Edit and Delete icon buttons sit in its corner (on hover or focus on mouse devices, always visible on touch), as siblings of the box button so they never open it.
- **One mascot only:** `PageHeader` got a `mascot` prop (default true); the Subjects page passes `mascot={false}` so the header mascot is gone and only the centre one shows. Other pages unchanged.
- **Removed:** the per-box pop-up, the separate Labs section, the loop CARD, the flat 2D loop, the 3D block grid, the 12-column spotlight layout, name-length box widths.
- **Rejected:** an 8-column and a 12-column grid, a loop card next to the mascot, putting the loop in a card, a 3D library, the coverflow/deck/drum options.
- **Phones:** one column: mascot, the subject cube, the Your Week graph, then all theory boxes and then all labs (dashed) in a 2-column grid.
- **Freshness.** The table and the week graph read the same subject list, which reloads after add, edit, delete, restore and timetable import (`refreshSubjectData()` also refreshes the dashboard). The progress page loads its numbers when it opens, so a subject added a moment ago is included.
- **Atom chart and numbers** (`AtomChart.js`, `atomGeometry.js`, `subjectStats.js`, `useSubjectStats.js`): overall percentage as the nucleus, one tilted orbit ring per subject in its own colour; switches One / All / Overall and Attendance / Grade; plain CSS 3D, no library; reduced-motion respected; a hidden table for screen readers. Attendance = (present + late) / (present + absent + late), excused ignored, same as the server. Overall attendance is pooled (not an average of percentages). Overall grade is weighted by credit hours (a subject with 0 or missing credits counts as weight 1, ungraded subjects left out). `GET /api/grades` already returns every grade, so no backend change.
- **Side effects to know:** the sidebar and phone tab bar now highlight the parent item on sub-pages (`/subjects/:id`, `/subjects/progress`, `/routine/view`, `/flashcards/:deckId`); the table's automatic cycling of the large element was removed.
- **Rejected:** three.js; averaging percentages; leaving the chart on the Subjects page (owner: nothing else but the table there); a 10-column grid (looked sparse with real data); putting the week card above the table for small tables (the gap is empty at any size).
- **Checked in a real browser (preview with the owner's 11 courses):** the table at 1280px and 375px. The atom chart was checked at one desktop width; see the owner checklist.

---

## 2026-10-17 — Timetable scanner reads the table by position

### The problem
A portal row whose title wraps over 2 or 3 lines came out garbled ("Systems Lab Minhas Ue 08 00 11 05 Comp Lab4 M ," as a name, teacher lost). OCR reads line by line, and in a wrapped row the cells are vertically centred, so one row became several lines that mixed cells of neighbouring rows.

### Decided
- **Read the table by geometry (`features/scanner/tableLayout.js`).** Tesseract can return word boxes. The header row (Section, Course Code, Title, Credit Hr, Instructor, Schedule) gives the columns; each row is anchored by its section number or course code; every other word goes to the nearest row by vertical centre and to a column by its left edge; the cell's words are joined top to bottom. The result is tab-separated rows, which `parseTimetable` already handles. Free, on the device, no data leaves the phone.
- **Safe fallback.** If the header is not found (fewer than 4 columns), there are no anchors, or too few words, or the rebuilt table gives no course, the old line-based reading is used. It can only help, never make a scan worse.
- **Only the timetable scan asks for word boxes.** Grades, exams and assignments keep plain text (`ocrImage` unchanged; new `ocrPage(file, onProgress, withWords)`).
- **Rejected:** more text rules on the line output (wrong input; each rule fixes one table and breaks another); any paid or cloud OCR or AI (rule: free only); inferring columns from anchors alone when the header is missing (guesswork).
- **Not proven on real OCR yet:** tests use synthetic word boxes that copy the real table's layout. The owner must scan the real screenshot once.

### Tested on the owner's real screenshot (17 Oct, second round)
The real OCR (Tesseract.js 7 in Node, the app's own settings) was run on the saved screenshot. Findings and fixes:
- **Block mode (PSM 6) misreads wrapped cells** ("Mr. Hafiz Sohail Ahmad" became "viet Staal", a two-slot schedule became noise, "Advance Database Management Systems" became "Zaidi CE"). **Sparse mode (PSM 11)** reads every one of them correctly, but drops lone digits (the credit hours). So the timetable scan runs both passes and `rebuildRows(sparseWords, blockWords)` fills any cell the sparse reading left empty from the block reading. Cost: the scan takes about twice as long. Rejected: sparse only (no credits); block only (the wrong cells above); cropping and reading every cell separately (slower, needs cell borders).
- **Two-line headers** ("Course / Code", "Credit / Hr"): the header band now includes the line above and below, otherwise the Credit column was lost and the credit number was glued to the teacher.
- **Column edges** start just before each header's left edge instead of midway in the gap, so a long title ("... GRAPHICS LAB") no longer spills into Credit.
- **Result on the real screenshot:** all 11 courses, credits, teachers, rooms and times correct, including both slots of the two-slot courses (checked at the app's exact scale, grey and contrast). A real-rows fixture and tests keep this.
- **Room misreads:** a room that differs from the saved one by a single letter OCR confuses with a digit ("COMP LABS" for "COMP LAB8") is treated as the same room, so a re-scan does not overwrite a good room. "LR26" to "LR29" is still a change.
- **Not covered:** a phone photo (skewed or blurred) was not tested; only a screenshot.

### The dashboard graph missed a new subject
The graph is the dashboard "Classes Today" card and attendance popup. Its numbers come from `attendanceSummary` and `todaysClasses` in `AppContext`, fetched once at app start. The scanner only refreshed the page's own subject list. Fix: `AppContext.refreshSubjectData()` (re-fetches both without the full-screen loader, keeps the old numbers if a fetch fails), called by `TimetableImportModal` after a save, before the page's own refresh.
- **Rejected:** re-fetching on every page change (heavier, flashes the loader).
- **Same fix for hand-made changes:** `SubjectsPage` calls `refreshSubjectData()` after adding, editing, deleting and restoring a subject, so the dashboard never waits for a reload. Rejected: doing it inside `useSubjects` (every page and test that uses the hook would then need the app context).

### Class times
All times in the owner's table parse correctly (tested row by row: for example 11:10-01:14 is 11:10-13:14, 01:15-03:20 is 13:15-15:20). The wrong times seen came from the garbled row reading above. Two real bugs fixed: the OCR digit repair (`fixOcrDigits`) also rewrote letters in names ("MS. SIDRA" became "5. 51DRA"), it now only touches text that already holds a digit; and the calendar's "Today's lineup" tooltip showed raw 24-hour text ("14:45") and "No time set" when only a start existed, it now uses `fmtRange` like the rest of the app and the reminders.
- **Left alone:** if a class's start time moved in a re-scan and the scan did not read the end time, the end stays blank (an old end against a new start would be a guess).

---

## 2026-10-10 — Reminders and email on Render's free plan, and the unexpected sign-out

### Email goes out over HTTPS, behind `EMAIL_PROVIDER`
- **Why:** Render's free plan blocks outbound SMTP (ports 25, 465, 587), so no email ever left: not sign-up codes, not reminders. The queue accepted the mail and the failure was only logged.
- **Decided:** `services/emailProviders.js` has three senders chosen by `EMAIL_PROVIDER`: `smtp` (default, unchanged, for local use), `gmail-api` (Gmail API with an OAuth refresh token) and `apps-script` (a small Google Apps Script web app, `docs/email-relay/Code.gs`, sending with `MailApp`). Everything stays free.
- **Recommended:** Apps Script. No Google Cloud project, and the token cannot expire. The Gmail API route is documented too, with the warning that a consent screen left in "Testing" cancels the token after 7 days.
- **Rejected:** a paid mail service (rule: no paid services); a custom domain (not buying one); a third-party free relay (another account to trust and another limit to hit).

### Email failures are now reported honestly
- Sign-up, resend and forgot-password wait for the real result (up to 14 s) with no retry in the queue, and answer "We couldn't send your verification email right now" when it fails, instead of "check your inbox". HTTP status is still 500, code `EMAIL_SEND_FAILED`.
- A "Send test email" button and an "Is it working?" panel in Settings → Reminders show whether email is set up, working or failing, with the reason in plain words.
- **Rejected:** hiding the failure and letting the user wait for a code that never comes.

### Reminders survive a sleeping server
- **Claim is released when every channel fails**, so the next pass retries (up to `MAX_ATTEMPTS`). Before, the claim in `NOTIFICATION_LOG` was taken first and a failed send was lost for good.
- **Catch-up lasts until the event starts** (not 5 minutes), and the wording tells the truth ("starts in 20 minutes"), never "in 60". A class reminder is never sent after the class began. Questions such as "Did you attend?" can come up to 4 hours late.
- **A pass runs 20 s after boot**, so waking the server sends what was missed.
- **`GET /api/cron/tick`**, protected by `CRON_SECRET` (`?key=` or the `x-cron-secret` header, compared in constant time; 404 when the secret is unset, so the route does not exist by default). A free monitor (UptimeRobot, optionally cron-job.org too) visits it every 5 minutes: it wakes the server and runs one guarded pass. The guard stops two passes overlapping, and `NOTIFICATION_LOG` still guarantees one send, so extra visits are harmless.
- **Heartbeat:** table `SCHEDULER_STATUS` (one row) records the last pass and the last email result, with ages worked out by the database. Settings shows "Reminder server: awake / asleep", phone pop-up devices and email state from `GET /api/notify/status` (signed in, scoped to the user's own devices). If the table is missing the app works, only the panel is empty. Migration: `backend/scripts/migrate-reminder-status.js` (additive and idempotent).
- **Rejected:** moving the reminder job into a paid worker; a second server; relying on the app being open on the phone.

### The unexpected sign-out
- **Root cause not proven from code.** Findings: the cookie header passes through the Vercel rewrite intact, the cookie lasts 20 days and slides. So this was made safe and observable instead of guessed at.
- **Server:** every 401 now logs one line with the reason (`NO_TOKEN`, `TOKEN_EXPIRED`, `INVALID_TOKEN`, `USER_NOT_FOUND`) and how old the login was. Look for lines starting with the lock sign and `401` in the Render logs. API answers carry `Cache-Control: no-store`.
- **Client:** only definitive answers sign out. A missing cookie (`NO_TOKEN`) is first confirmed with `/auth/me`; an uncertain or failed answer never signs out. The reason is remembered (`services/signOutReason.js`) and the login page shows one calm line, e.g. "You were signed out because your session expired."
- **Rejected:** longer cookie lifetime (does not address the cause); silently re-logging in (hides the problem).

### Open admin endpoints closed
Two diagnostic endpoints in `server.js` answered without a login. They now need `CRON_SECRET` or a signed-in user; if neither is configured they are off. **Rejected:** leaving them open because they exposed no secrets (they exposed internals and cost database work).

---

## 2026-10-08 — Accessibility fixes (from the keyboard and screen-reader audit)

Source: `.pipeline/audit-a11y.md`. Each item below was fixed in its own commit.

### 1. Mascot picker
- **Decided:** `trapFocus` on its Modal (focus moves in, Tab wraps, focus returns to the opener after picking or Escape) and the second, duplicate heading removed (Modal already draws the title).
- **Rejected:** a check icon on the chosen mascot (the audit called it minor; the ring plus `aria-pressed` stays).

### 2. Workspace menu
- **Decided:** the row that switches workspace is a real `<button>`; Rename and Delete are siblings of it (not inside it) and show on hover or when focus is anywhere in the row. The trigger has `aria-expanded` and `aria-haspopup`. Escape closes the menu only (stopPropagation, so the pop-up behind stays) and focus goes back to the trigger; choosing a workspace also returns focus there.
- **Rejected:** `role="menu"` with arrow keys. It needs a lot more code for little gain with a handful of rows.

### 3. Dashboard feature list
- **Decided:** switches are named with the on-screen title ("Goals"), not the id. The drag handle keeps its place in the Tab order because dnd-kit's keyboard sensor already reorders with Space and the arrow keys; it gets a visible ring, a bigger target and a per-feature name ("Reorder Goals").
- **Rejected:** building our own keyboard reordering, or removing the handle from the Tab order.

### 4. Design Studio: sticky Save bar, Undo, typed-colour error, typo
- **Decided:** the Studio panel gets `scroll-pb-40` (10rem), the value the audit measured: with it 0 focused controls end up under the Save bar on a 360px phone and a short desktop (6rem left 17). Undo uses `aria-disabled` and ignores the click when there is nothing to undo, so focus stays on it instead of dropping to the page. The typed-colour error is `role="alert"`. "Pick a icon colour" now reads "Pick the icon colour".
- **Rejected:** moving focus to Save when Undo runs out (the user did not ask to go there); a smaller or fixed-height Save bar (changes the look).

### 5. Focus ring colour: one new token, `--ring`
- **Decided:** a new colour token `--ring` (Tailwind: `ring-focus-ring`, `outline-focus-ring`). In `tokens.css` it equals today's brand triplet, and the default theme is exempt from the guard like everything else, so the default colours are exactly as before (the existing tokens.css parity test and the default-colour snapshots stay green). The default does look different in two ways here, on purpose (see also the round-4 list under Problems found and fixed): the sign-in, register and verify inputs had a green `ring-sage-deep/70` focus ring and now have the full coral ring; and the rings that were see-through brand (`ring-brand/40` on the Focus mode input and the attendance heatmap, `ring-brand/60` on Input, Habits and Kanban) are now the full-strength brand colour. For every other theme the engine starts from the brand colour and walks its lightness (same direction as the text) until it is at least 3:1 on both `--surface` and `--canvas`. `--brand` is never changed. All focus rings and outlines now use it at full strength (no `/60`, `/40` or `/70`: see-through rings fell under 3:1 on every theme the audit tried). The text boxes and the sign-in boxes, which used `sage-deep` (only guarded to 2.4:1), use it too.
- **Also:** the guard does not add `--ring` to the readability notes (nobody needs to read "we tweaked your focus ring"). The theme cache version is now 3 (a new token), so a student's old cached colours are ignored once, as in the last bump. The backend copy was regenerated.
- **Rejected:** reusing `--focus` (that is the danger red, used for delete and error text, so a ring in it would read as an error); alpha rings; giving each component its own ring colour.
- **Left on purpose:** the Time Track input ring (on-brand colour on a brand-coloured card), the border-only focus on the sign-in text boxes and `.neu-input`, and (until audit round 3) the selected-mascot ring. The selected mascot and the selected routine-day colour now use `ring-focus-ring` too (drawn only in brand they could not be seen on some themes; the default is unchanged because `--ring` equals brand there). Still left (audit item O6, not done): the language list's `aria-label` replaces the visible English name, and "Reorder" in the widget manager is not translated.

### 6. Toasts are announced
- **Decided:** the toast container (always on the page) is `role="status" aria-live="polite"`, so "Colours saved" and "Profile saved" are read out; it also follows the reduce-motion setting like `Modal` (`MotionConfig reducedMotion="user"`).
- **Rejected:** `role="alert"` for error toasts (assertive interruptions; no error toast was reported as missed).

### 7. Language list
- **Decided:** the simpler option: a plain list of buttons (no `listbox`/`option` roles, which promised arrow-key behaviour it never had). Each button is named by the language's own name ("Deutsch"), the chosen one has `aria-current`, the search box is labelled "Search language", Escape closes the open list only (the pop-up behind stays), and choosing a language or pressing Escape puts focus back on the control.
- **Rejected:** the full listbox pattern (arrow keys, `aria-activedescendant`): much more code to keep right for a list this small.

### 8. Small ones, and what was left
- **Done:** `Modal` is named with `aria-labelledby` pointing at its visible heading (the heading's text and the dialog name can no longer drift apart); the Close button is 32px; the focus trap counts a `<summary>` as a stop; the Studio's Advanced summary and the privacy link have a taller click area; the cookie buttons say which one is current (`aria-pressed`) and use the focus ring token.
- **Known, left as is:** no "Skip to content" link (outside the audited files; 13 Tab presses to the first Settings card); the "Turn on" button in Reminders is named just "Turn on"; the Studio's Save button leaves the Tab order when a mix is unreadable (the guard repairs every mix tried, so it could not be reached in the browser). Also left: a check icon on the chosen mascot, a themed focus ring on the mascot buttons, the long Tab walk through the Studio swatches, and touch targets between 24px and 44px (they pass WCAG 2.2 AA). Also left (audit round 4): the dashboard clock digits are gold, accent and cream on the brand gradient and are weak on dark palettes (see Known risks kept on purpose; the owner decides).

## 2026-10-08 — Theme audit (final quality gate)

A no-new-features pass over the whole colour-theme feature. Plan: `docs/superpowers/specs/2026-10-08-theme-audit.md`. Two rounds of audit, fix and re-audit, with a tester, an accessibility auditor, a coder and the reviewer.

### Contrast matrix (library palettes and the default)
Ratios are WCAG contrast, measured on the colours the engine produces. The first five columns are the required pairs; the six "badge" columns are the Badge / StatCard text (`--warn-ink`, `--success-ink`, `--info-ink`, `--focus-ink`, `--brand-ink`, `--muted-ink`) on the tone's own tint (the tone colour at the badge alpha over the card: warn 20%, success/info/focus 15%, brand 10%, muted text on ink at 8%); each is also at least 4.5:1 on the card itself. Every library palette is at least 4.5:1 on all eleven. The default's badge columns show what its badges read today (success 2.74, info 2.63, focus 2.95, brand 2.64, muted 3.85): they are exempt like the rest of the default. The default keeps its two known exceptions (white on coral 2.96:1, muted text on cards 4.46:1): it is exempt so its colours are as they always were (the few deliberate changes to the default look are listed under "Where the default look changed" below; decision OQ1, option A, from the theme-engine task; changing it changes how the default looks, so it needs the owner's word). A test (`palettes.test.js`, "palette library contrast matrix") now fails if a library palette drops under 4.5:1 on any of these.

| Palette | ink/canvas | ink/surface | muted/surface | on-brand/brand | on-sage/sage | warn badge | success badge | info badge | focus badge | brand badge | muted badge | tightest extra pair | fixed by guard |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Default | 11.44 | 12.87 | 4.46 | 2.96 | 6.98 | 5.76 | 2.74 | 2.63 | 2.95 | 2.64 | 3.85 | --on-brand on --brand 2.96/4.5 | 0 |
| Matcha Latte | 12.69 | 14.23 | 4.83 | 4.61 | 7.11 | 5.80 | 4.53 | 4.68 | 4.51 | 4.55 | 4.54 | --sage-deep on --surface 2.41/2.4 | 4 |
| Peach Fuzz | 12.28 | 13.67 | 4.60 | 4.51 | 7.28 | 5.85 | 4.57 | 4.53 | 4.53 | 4.53 | 4.52 | --on-brand on --brand 4.51/4.5 | 2 |
| Lavender Haze | 12.90 | 14.40 | 4.78 | 4.66 | 7.28 | 5.85 | 4.57 | 4.53 | 4.53 | 4.95 | 4.50 | --warn on --surface 2.03/2 | 2 |
| Sky Notes | 13.14 | 14.56 | 4.81 | 4.60 | 7.20 | 5.85 | 4.57 | 4.53 | 4.53 | 4.86 | 4.51 | --warn on --surface 2.03/2 | 4 |
| Butter Toast | 13.19 | 14.26 | 4.72 | 4.56 | 7.11 | 5.85 | 4.57 | 4.53 | 4.53 | 4.68 | 4.64 | --sage-deep on --surface 2.42/2.4 | 4 |
| Rose Water | 12.88 | 14.35 | 4.75 | 4.53 | 7.27 | 5.85 | 4.57 | 4.53 | 4.53 | 4.54 | 4.65 | --on-brand on --brand 4.53/4.5 | 2 |
| Mint Chip | 12.71 | 13.85 | 4.61 | 4.60 | 6.80 | 5.85 | 4.57 | 4.53 | 4.53 | 4.52 | 4.52 | --sage-deep on --surface 2.41/2.4 | 3 |
| Cloud Grey | 13.30 | 14.87 | 4.95 | 4.51 | 7.22 | 5.85 | 4.57 | 4.53 | 4.53 | 6.95 | 4.66 | --on-brand on --brand 4.51/4.5 | 2 |
| Electric Blue | 15.74 | 17.14 | 5.49 | 4.54 | 6.82 | 5.85 | 4.57 | 4.53 | 4.53 | 5.61 | 4.69 | --on-sage on habitDoneB 4.41/4.4 | 3 |
| Hot Pink | 15.88 | 17.16 | 5.47 | 4.56 | 7.26 | 5.85 | 4.57 | 4.53 | 4.53 | 4.52 | 4.65 | --warn on --surface 2.03/2 | 2 |
| Tangerine | 15.42 | 16.59 | 5.30 | 4.50 | 7.13 | 5.85 | 4.57 | 4.53 | 4.53 | 4.65 | 4.53 | --on-brand on --brand 4.50/4.5 | 4 |
| Lime Pop | 14.92 | 15.71 | 5.03 | 4.60 | 6.94 | 5.85 | 4.57 | 4.53 | 4.53 | 4.63 | 4.51 | --warn on --surface 2.03/2 | 4 |
| Grape Soda | 15.24 | 17.00 | 5.46 | 4.60 | 7.37 | 5.85 | 4.57 | 4.53 | 4.53 | 5.00 | 4.64 | --warn on --surface 2.03/2 | 2 |
| Cherry Cola | 16.17 | 17.80 | 5.75 | 4.63 | 7.20 | 5.85 | 4.57 | 4.53 | 4.53 | 4.95 | 4.89 | --warn on --surface 2.03/2 | 2 |
| Teal Wave | 13.94 | 15.19 | 4.98 | 4.53 | 6.85 | 5.85 | 4.57 | 4.53 | 4.53 | 4.60 | 4.67 | --on-brand on --brand 4.53/4.5 | 3 |
| Sunset Drive | 15.19 | 16.48 | 5.29 | 4.58 | 7.14 | 5.85 | 4.57 | 4.53 | 4.53 | 4.56 | 4.52 | --warn on --surface 2.03/2 | 2 |
| Midnight | 15.57 | 12.95 | 4.70 | 4.71 | 7.24 | 4.63 | 4.64 | 4.62 | 4.56 | 4.96 | 4.54 | --chart-axis on --surface 3.00/3 | 2 |
| Charcoal Coral | 15.49 | 12.74 | 4.67 | 4.51 | 7.20 | 4.60 | 4.60 | 4.59 | 4.68 | 4.62 | 4.64 | --on-brand on --brand 4.51/4.5 | 2 |
| Deep Forest | 15.49 | 12.84 | 4.71 | 4.56 | 6.89 | 4.64 | 4.61 | 4.66 | 4.60 | 5.42 | 4.52 | --on-brand on --brand 4.56/4.5 | 3 |
| Night Lavender | 15.75 | 13.08 | 4.74 | 4.51 | 7.48 | 4.59 | 4.62 | 4.59 | 4.50 | 4.75 | 4.57 | --on-brand on --brand 4.51/4.5 | 3 |
| Ocean Night | 15.27 | 12.48 | 4.66 | 4.62 | 6.97 | 4.55 | 4.62 | 4.65 | 4.66 | 4.89 | 4.66 | --muted on --highlight 4.55/4.5 | 3 |
| Espresso | 15.57 | 12.82 | 4.66 | 4.53 | 7.40 | 4.65 | 4.50 | 4.66 | 4.53 | 5.39 | 4.66 | --muted on --highlight 4.51/4.5 | 3 |
| Neon Arcade | 17.24 | 14.73 | 5.06 | 4.65 | 7.14 | 4.64 | 4.59 | 4.59 | 4.70 | 4.78 | 4.54 | --chart-axis on --surface 3.14/3 | 2 |
| Slate Gold | 15.26 | 12.21 | 4.65 | 4.56 | 7.43 | 4.53 | 4.68 | 4.51 | 4.52 | 5.58 | 4.58 | --muted on --highlight 4.50/4.5 | 3 |

"Tightest extra pair" is the closest-to-its-limit of the other guarded pairs (not the badge pairs, which have their own columns) (extras use "never worse than today" or a lower target such as 3:1 for chart axes; they are listed in `GUARD` in `deriveTokens.js`).

### Problems found and fixed
- **Tooltips, year drop-downs and the routine day tooltip were fixed white with black text** (BudgetGauge, AttendanceHeatmap, AttendanceSkylinePage, SpendingPuckStack, DailyRoutine). Now surface and ink, so they follow the theme. In the default the card colour is the warm white, not pure white (a barely visible change).
- **Focus mode used green-500 and red-500** for done / not done. Now the `success` and `focus` tokens for the tint and the dot border (the colour signal); the 10px chip text is `text-ink` (coloured text on its own tint was 2.9 to 4.4:1, under AA on all 24 palettes; ink on these tints is above 9:1). The default's chip text is therefore ink, not red/green.
- **`text-on-brand` sat on the fixed status red and gold in the routine pop-ups** (1.1:1 to 2:1 on some palettes), and the first fix (fixed white on the red, `on-sun` on the amber) was wrong for custom themes, because the status colours move with the guard: white on red was under 3:1 on 1,152 of the 13,824 Studio-swatch themes (min 1.49), the white tick on green the same 1,152, and `on-sun` on amber under 3:1 on 2,880 (min 1.79). Now three guarded tokens, `--on-focus`, `--on-warn`, `--on-success`: in `tokens.css` they are exactly today's text colours (white, `40 52 78`, white), so the default is unchanged and exempt; for other themes the guard walks the text colour toward white or black until it is 4.5:1 on the final fill (3:1 for the tick, an icon). White or black always reaches 4.5 on any colour, so the fill itself is never moved. Used by `DeleteRoutinePopup`, `EditRoutinePopup`, `AssignmentsPanel` and `Button` (danger). Across all 13,823 non-default swatch themes the worst is now 4.52 (focus), 4.50 (warn) and 3.00 (tick). The allowlist entries for `text-white` in those files are gone. The default keeps white on its red at 3.58:1 (exempt, as it always was).
- **Habit day cells used `text-on-brand` on status colours (audit round 4, F1).** A done cell is `bg-success`, `bg-info`, `bg-warn` or `bg-focus`, but the day letter and tick were `text-on-brand`, which is only guarded against the brand colour (Electric Blue warn 1.41:1, Cloud Grey warn 1.13, success 1.81, info 1.72). Decided: each colour gets the text token made for it (`COLOR_TEXT` in `HabitsPage.js`: brand to `text-on-brand`, success to `text-on-success`, warn to `text-on-warn`, focus to `text-on-focus`), plus one new token `--on-info` (default white, what the cell had; guarded to 4.5:1 on `--info`). `--on-success` is now guarded to 4.5, not 3: the day letter is 10px text, and the one tick that used the 3 (the done tick in `AssignmentsPanel`) simply gets the stricter value, so no second token was needed. The default is exempt from the guard and keeps white on the red, green, blue and brand cells (it still reads 3.26:1 on green and 3.09:1 on blue, now listed in the default's known-failures test next to white on red). One default look change: a done cell in the amber (warn) colour now has the dark sun ink (`--on-warn`, 6.11:1) where it had white (2.03:1); that is the point of the fix, and the owner can say if they would rather keep white there. Across the 13,823 non-default swatch themes the guard always reaches 4.5 (white or black always can). Theme cache version and `sw.js` cache name are now 5 together (a token was added). Rejected: `text-ink` on every status colour (changes the default look); a second 3:1 token for the tick (more tokens for no visible gain).
- **Three more text-on-the-wrong-surface fixes (audit round 4, F2 to F4).** (F2) Today's day letter on Subjects "Your week" was `text-on-sage` but sits on the card, not the sage fill: 1.16 to 1.64:1 on all 8 dark palettes (Midnight 1.22). Now `text-ink` (it is already `font-black`). (F3) The attendance graph close X was `text-on-brand` on a `--focus` button (1.99 to 2.90 on six palettes); now `text-on-focus`. (F4) The two chart tooltips (`routine/DonutChart.js`, `calendar/AttendanceGraphPopup.js`) were an inverse `bg-ink text-canvas` box with status or routine-coloured text; on a dark palette ink is near-white, so they became light boxes with light coloured text (Midnight: warn % 1.72, success 2.76, routine amber 1.82; 6 of 12 routine colours under 3:1). They now match the other tooltips fixed in round 1: `bg-surface text-ink` (arrow too); the routine colour is a small dot beside the status text; the attendance percentage and Present/Absent use `text-success-ink` / `text-warn-ink` / `text-focus-ink` (guarded 4.5:1 on the card). Default look change, on purpose: those two tooltips were dark with white text and are now card-coloured with dark text (they match the other tooltips). Rejected: keeping the dark box and lightening the coloured text (it would still depend on the routine's own colour, which the theme cannot guard). Tests are source checks in `statusText.test.js`.
- **A source test so the class cannot return (audit round 4).** `design/onColourPairs.test.js` now scans every component for any `text-on-*` class (brand, sage, focus, warn, success, info) inside the same quoted or template string as a fill that is not its own (surface, canvas, the status fills, brand, sage); for a colour map such as the habits one (`success: "bg-success"`) combined with a `? "text-on-brand"` ternary; and for an inline `background: rgb(var(--focus))` (or success/info/warn) with `text-on-brand/sage` within 15 lines below. It is run on its own bad and good examples too. Checked against the code before the round-4 fixes: it reports `HabitsPage.js` 140 and 141 and the attendance close X, and nothing in the current code. It cannot see a text class with no fill in its own string (the Subjects week letter, F2, was like that) or a fill passed in through a variable; those stay a matter for review. Rejected: a rendered check of every component (needs data and a theme for each; far slower for the same catch).
- **Subjects page: the light subject card keeps dark text on dark themes (commit 3a44cdb).** The expanded subject card is a light tint of the subject's colour (`cardBg`), but its name, teacher, times, credit hours and the edit/delete icons used the theme ink, which is near-white on a dark theme (unreadable). `subjectPalette` now also returns `ink` (the subject colour mixed 78% toward black) and `tile` (94% toward white), used for that text and for the number tile (it was `surface` at 70%); the grid tiles' subject name uses `ink` too. Because they come from the subject colour, not the theme, they are dark on the light card in every theme. Default look change: the card text is a dark shade of the subject colour instead of the warm ink (text opacity classes `text-ink/60` etc. became `opacity-70`). Tests in `SubjectTable.palette.test.js`. Rejected: making the card follow the theme (it is a subject-colour card on purpose); a fixed black (loses the colour feel).
- **Dark themes: icon tiles on cards use the theme ink, not the sage ink (commit c4bf0bd).** `text-on-sage` is the dark ink made for text on the sage fill. The `DashKit` stat tile (the `sage` variant, which sits on `bg-surface`), the `StudentSnapshot` icon tile and the sign-in "Forgot password" hover put it on the card (or used it as a hover colour), which is dark on dark in a dark theme. They now use `text-ink`. Default look change: the default's icon on those tiles is the ink colour, where it was the green-black sage ink. The first `onColourPairs.test.js` (now extended, see above) keeps `text-on-sage` off `bg-surface`. Rejected: changing `--on-sage` (it is right on the sage fill, and guarded there).
- **Where the default look changed (so "default unchanged" above is not read too widely).** The default is exempt from the guard, so colours do not move, but these deliberate edits do change what it looks like: the focus rings (full-strength brand colour, and a coral ring on the sign-in boxes instead of green); the Focus mode chips (ink text, not red/green); the `StatCard` warn icon (warn `236 170 20` to warn-ink `133 79 11`); the done day cells in Habits when the habit colour is amber (white to dark ink); the tooltips (card-coloured, with ink; the attendance and routine ones used to be dark); the Subjects light card text (dark shade of the subject colour); the sage icon tiles on cards (ink, not green-black). The new text tokens (`--on-focus`, `--on-warn`, `--on-success`, `--on-info`) equal today's text colours in the default, so they change nothing there. Everything else in the default is the same value as before.
- **The warn badge on dark palettes was under 4.5:1**, and in dark mode (the `t` key, or a phone set to dark) its text swapped to a colour that was under 4.5:1 on most themes. The guard now checks the badge text against the badge's own tint (warn at 20% over the card), moving the text first and the warn colour second; and the `dark:` variant is gone (it was the only one in the code). On a mid-tone, saturated card colour the two goals (badge text and warn staying visible on the card) cannot both hold; there the badge text keeps at least 3.9:1 (`WASH_FLOOR`). No library palette is affected.
- **`contrastFailures` printed `< 4.5` for badge tints** even though the floor applied was 3.9 (or 3.8). It now prints the floor that applied.
- **Badge and StatCard text was under 4.5:1 on the library palettes** (success, info and focus on all 24, brand on 9, muted on 18; the review's numbers). Decided: five new guarded tokens `--success-ink`, `--info-ink`, `--focus-ink`, `--brand-ink`, `--muted-ink`, built like `--warn-ink`. In `tokens.css` each equals the text colour the badge had (so the default tokens are identical and exempt; the one look change that came with it is the `StatCard` warn icon, below); for other themes the engine walks only that text colour until it is 4.5:1 on the card and on the badge's own tint (`WASHES` in `deriveTokens.js`: the tone's colour at the badge alpha over the card). The base colours (brand, success, info, focus) are never moved for their tint. On a mid-tone, saturated card the text cannot reach 4.5 on both; it then keeps at least `TINT_FLOOR` 3.8 (3.9 `WASH_FLOOR` for warn, which can also move warn). No library palette and none of the 13,823 non-default Studio-swatch themes is affected (all 4.5 or better); the worst of 30,000 random colour sets is 3.82. Like `--ring`, these are not added to the readability notes. The `StatCard` warn icon now uses `text-warn-ink` (it was 1.74:1). The matrix above has a column for each tone. Rejected: the review's option (b), listing it as a known exception; moving the status colours to suit the text.
- **Answer pages opened from reminder links were still the default coral** (the earlier task themed the emails but missed them). They now use the student's email palette; see the section below.
- **The hard-coded colour guard** now also sees Tailwind palette classes (`bg-white`, `text-gray-500`, `border-red-500/10`), and every allowlist entry pins how many times the colour is used, so one more use of an allowed code in the same file fails until the count is raised on purpose. Allowed Tailwind uses left: white on a student-picked routine colour, and a scrim and icon over the avatar photo.
- **Not scanned, by design:** `fill="white"` and `stroke="black"` in SVG geometry and CSS masks (CardDeleteButton, the sprite masks): they define a shape and are never painted.

### Light/dark mode with custom palettes (decided)
- **The colour theme is the only source of colour.** The mode toggle (the `t` key, or a phone set to dark) only adds or removes the `.dark` class on `<html>` and stores `theme.mode`. Nothing in the code changes a colour for `.dark` any more, and `applyTheme` sets `color-scheme` from the palette inline, which beats the class. So toggling the mode never changes a palette, and a dark palette in mode "light" is still fully dark.
- **Rejected:** deriving a second "dark version" of each palette (a new feature, and it would fight a student who picked a light palette on purpose), or removing the toggle (it is harmless now; removing it is a separate cleanup).
- **How a student gets a dark app:** pick a dark palette in the Design Studio.

### Known risks kept on purpose
- **Signing out and in again while the server is asleep:** the colours show the default and the remembered colours are removed until the account loads (about 20 s on a cold Render). The screen cannot tell the same student from a different one, so it does not keep the previous student's colours. The account copy is never lost.
- **A theme from a newer app version** (theme `v` above 1) is read as the default and replaced on the next unrelated save. This only matters if an old copy of the app runs after a newer release; the server already refuses saves from older app versions (409).
- **The default palette's two contrast exceptions** (above).
- **Dashboard clock digits (audit round 4, F5; owner to decide).** `components/dashboard/Clock.js` draws the hours and AM/PM in gold `#FFD700`, the minutes in the theme accent and the seconds in cream `#FFF3D6`, all on the brand gradient (`bg-grad-hero`). That is the existing design and the default look, so it was NOT changed. On the dark palettes the numbers are weak: on Midnight (hero from 149 178 255 to 124 156 255) minutes are 1.21 to 1.51:1, hours 1.48 to 1.86, seconds 1.89 to 2.36 (the "59" is barely visible); Electric Blue is about 3.5; the default is about 1.98 to 2.68. The engine makes it worse on light-brand palettes because it cannot guard colours it does not own. Proposed fix, if the owner wants it: make the digits and AM/PM `text-on-brand` (guarded 4.5:1 on brand) and keep the colours on the tiles and as a small underline or the H/M/S letter. Left as a known exception until then.

---

## 2026-10-08 — Theme everywhere

The colours a student picks now show on the pages before sign-in, the error and offline pages, the charts, the sign-in illustrations and reminder emails. With the normal FocusFlow colours nothing changes: web pages look the same, and every email is byte-for-byte the same (`services/emailDefaultSnapshot.test.js`, with a fixture captured before the refactor).

### Colours remembered for the sign-in page (OQ1)
- **Decision:** `focusflow:theme.device` holds the last signed-in student's theme (colour codes only; `design/theme/deviceTheme.js`). `PreferencesProvider` computes `shownTheme` and the colours painted come from it: the account theme once the account has loaded, otherwise the device theme, otherwise the saved one. The Design Studio still edits `theme` (the account theme).
- The memory is written while signed in and loaded (removed when the theme is the default). It is **not** cleared on sign-out or on a 401. It is cleared by saving "Reset to FocusFlow colours", by another student's account loading, or by clearing site data. It is essential display storage like `theme.colors`, so `CONSENT_VERSION` is not bumped; the Privacy page lists it and says how to clear it.
- `useServerSync` now returns `loaded` (true after the first load for this sign-in succeeds, finds nothing, or fails; false when signed out), so a student who has just signed in sees the remembered colours until their own arrive (no flash of the normal colours).

| Situation | Painted | `theme.device` | `theme.colors` |
|---|---|---|---|
| Signed in, account loaded, theme X | X | X | X tokens |
| Saves "Reset to FocusFlow colours" | default | removed | removed |
| Signs out (X saved) | X (login page) | kept | X tokens kept |
| Signs in, account not loaded yet | device theme | unchanged | unchanged |
| Another student loads with theme Y / default | Y / default | Y / removed | Y / removed |
| Account load fails | the browser's saved copy | written from it | as painted |
| Session ends by 401 | like sign-out | kept | kept |
| Never signed in | default | none | none |

- **Trade-off (shared computers):** the next person sees the previous student's colours on the sign-in page. They hold no personal data. The owner's acceptance test (sign out, see the sign-in page in my colours) requires it.
- **Rejected:** clearing the memory on sign-out (the sign-in page would always be coral); reusing `theme.colors` as the memory (it holds derived tokens, not the theme the engine needs for logo, charts and Lottie); keeping the whole theme in the preferences across sign-out (the next account would upload one student's colours as its own).
- **Superseded:** the old theme-engine bullet "Sign-out: ... cache is removed" (below) no longer holds. The cache now follows `shownTheme`.

### Pages before sign-in
- Most were already tokenised (see the earlier audit), so they follow the theme as soon as it is on `<html>`. The Google sign-in button's green glow was fixed literals; it is now `--shadow-clay-sage` (`shadow-clay-sage`), derived from the Accent with its own recipes (`sageGlow`, `sageGlowTint`), default value unchanged.
- `ErrorScreen` shows the coral app icon on the normal brand; on another brand it shows a brand-coloured tile with the FocusFlow mark (same rule as the loading logo). It uses `useActiveTheme()`, which now works outside the provider (splash, `ConnectionGate`, `CrashScreen`) by reading the remembered theme (`initialShownTheme()`: device theme, else the saved preferences' theme, else none).
- **App icon (OQ4), replaced on 2027-01-01 (see "The chosen colour, everywhere"):** the installed icon, `manifest.json`, and the icon in emails stay coral. The phone reads the installed icon once; the email logo is the app icon, like the installed one.

### Static files
- `offline.html` carries a copy of the `ff-theme-boot` script (a test keeps it identical to `index.html`), plus a second tiny script that adds `ff-themed` when the brand is not the default coral. Its colours are now token triplets named as in `tokens.css`; with the defaults it renders the same. The icon swaps for a brand tile when themed. Its only hex is the theme-color meta (the boot script updates it).
- `sw.js`: `ff-offline-v2` (the page changed, so the old cached copy is replaced); the mark image is cached and served offline too.
- **Cache versions move together (audit round 3):** the theme cache was bumped to version 4 (new tokens: the five badge `-ink` tokens and the three `on-` tokens) and is now 5 (`--on-info`), in `applyTheme.js`, `index.html` and `offline.html`, and `sw.js` is `ff-offline-v5`. Browsers only re-fetch a changed `offline.html` when `sw.js` itself changes; the version 3 bump forgot this, so installed apps kept an old offline page that rejects the new cache. `offlinePage.test.js` now ties the cache name and both pages' `c.v !== N` check to `THEME_CACHE_VERSION`, so they cannot drift again. Rejected: a cache name built at run time (the service worker has no access to the app's code).
- Notification pictures (`public/notify`) stay in FocusFlow's colours on purpose: the phone draws them outside the app, the worker cannot read the theme, and per-student pictures would need image generation on the server for every push.

### Theme cache version 2
- Tokens changed (`--shadow-clay-sage`), so `THEME_CACHE_VERSION` and the inline scripts' `c.v` are 2. After deploy a student's cached colours are ignored once: the app opens in the normal colours for a moment, then repaints and rewrites the cache. Tests now use the constant instead of a literal 1.

### Reminder emails
- **Same colour maths as the app, one copy:** the backend deploys on its own (Render, root `backend`), and the frontend files are ES modules with extensionless imports. `backend/scripts/sync-theme-engine.js` writes a generated CommonJS copy of `color.js`, `theme.js`, `deriveTokens.js` and `palettes.js` to `backend/services/theme/`, changing only the import and export lines and refusing any other form. `themeEngineSync.test.js` fails, saying how to fix it, when a copy is out of date. **Rejected:** a hand port (drifts silently); `require()` of the frontend files (not deployed with the backend).
- `deriveTokens` returns an extra `extras` (internal recipe colours for the email: shadow tint, hero start, brand highlight, brand tint, sage light, blush light, sage card). Nothing in the app reads it and the cache does not store it.
- `services/emailTheme.js` builds one palette `P` of hex colours (`DEFAULT_PALETTE` is exactly today's values). `emailPalette(theme)` returns that same object for no, default or invalid themes. Otherwise it derives from the theme and runs a readability pass over `EMAIL_PAIRS`: ink and muted on surface/well/canvas 4.5; coral text 3; text on coral 4.5 (2.3 on the gradient top); text on sage 4.5; chip inks 4.5; success and danger 3. The walk is the app guard's (OKLCH lightness in 0.01 steps, keeping chroma and hue).
  - **Found when run:** on dark themes dark sage text cannot sit on both the light sage and the dark raised sage card. So when the text reaches white or black and a secondary backdrop still fails, that backdrop moves away from the text (as the app's own guard does). The first backdrop never moves. All 24 ready-made palettes and 200 random themes pass.
  - The default palette is exempt (OQ6): white on coral is 2.96:1 today and default emails must stay identical. A test documents it.
  - `edge` and `track` are mixes of tokens; for the default they come within 3 per channel of the old literals, which is why the default is the literal palette, not the derived one.
- `emailTemplates.js` has no colour literals (`emailColorGuard.test.js` enforces it, and that hex in `emailTheme.js` is only inside the `palette:start`/`palette:end` markers). Text uses of coral use `coralText` (contrast-fixed), fills use `coral`.
- **Dark themes:** the email says `color-scheme: dark only` and sets `bgcolor` on body, outer table and card, so dark-mode email apps do not invert it. Light themes keep `light only`.
- **Icons:** the email icons are one flat colour with soft edges in the alpha channel, so a recolour is "keep the white file's alpha, set the RGB" (`services/emailIcons.js`, using `pngjs`, pure JavaScript, MIT, no dependencies; installs on Render's free plan). Tinted icons are cached (200 entries) and attached as in-memory buffers with the usual `cid`; a manifest colour still uses the file, so default attachments are unchanged. **Measured:** tinting coral reproduces the shipped `-coral.png` files with an alpha difference of 0 on all 22 icons (RGB within 1 where alpha is at least 200). **Rejected:** an SVG renderer (resvg and sharp have native or large WASM builds); keeping only the five ready-made tints (cannot match a colour).
- **Theming never stops an email.** `loadUserTheme` returns null for no row, a missing table (migration not run), bad JSON, oversize data, an invalid theme or a database error, and never logs the data or the user. `paletteOf` falls back to the default palette if the palette code throws; `buildReminderEmail` falls back to the default email if the template throws; a failing tint falls back to the nearest ready-made icon. Each is tested, including a Proxy that throws when read.
- **OQ2:** sign-up and password-reset code emails stay in the default look (security emails should always look the same; their call sites only have an address; sign-up has no theme yet). `codeEmail` accepts a theme only so the preview can show it.
- **OQ3 (closed by the answer-pages entry below):** the reminder answer pages used to stay in the default look; they now wear the theme.
- `scripts/preview-emails.js` writes every email in three themes (`email-previews/default`, `bold`, `dark`); `scripts/test-email.js [to] --theme dark` sends the normal test plus a sample reminder in that theme. Emoji removed from both scripts' email subjects and sample text.

### Charts (`components/charts/categoryColors.js`)
- On a custom theme the first category colour is the Brand and the second the Accent; the rest come from a fixed list (sun, peach, powder, mocha, then six more), taking each one only if it is far enough (OKLab `deltaE`) from the ones already chosen, with a fallback that takes the furthest unused one. Normal colours: today's six, untouched.
- **Found when run:** today's own six are only 0.056 apart at the closest (sun and peach), so a minimum of 0.08 was stricter than the original. `MIN_SERIES_DE` is 0.05, and a test checks every ready-made palette and 300 random themes.

### Sign-in illustrations (OQ5)
- Recolour at load, do not replace the art (`design/theme/lottieTint.js`, `useThemedLottie`): fills and strokes with OKLCH hue between 180 and 300 degrees and chroma of at least 0.08 turn by the same hue shift as the brand moved from coral; L and C are kept; skin, hair, white, greys and yellow stay. A grey brand desaturates the decoration. Gradients are untouched. Results are cached per illustration and brand. Used on the auth pages and onboarding. The dashboard Lotties (`FocusTimer`, `AcademicCalendar`) are unchanged (follow-up).
- **Rejected:** replacing the art with new vector pictures (a lot of work for little gain).

### Guards
- `design/colorGuard.test.js` scans the app's code for hex and numeric `rgb()/hsl()` colours; a new one fails with how to fix it. Data colours (subjects, routines, categories, status, third-party logos, neutral black/white effects, fallbacks) are listed with a reason in `design/colorAllowlist.js`; an entry whose colour is gone fails too. The engine (`design/theme/`) and `tokens.css` are the token source and are not scanned. The backend email guard is described above. The allowlist is per file and colour code, not per line, so a new interface use of an already-allowed code in the same file passes unnoticed; Tailwind default-palette classes (text-gray-500) are not scanned.

---

## 2026-10-08 — Answer pages wear the student's theme

The pages that open from reminder emails, notifications and WhatsApp links (`backend/controllers/notifyController.js`) were always coral, so a student with a dark or bold theme got a themed email and then a coral page. They now use the same palette as the emails.

- **Decision:** the page stylesheet and the tile/chip colours are built from the email palette (`emailPalette`, `DEFAULT_PALETTE` in `services/emailTheme.js`), the same fields `tones()` uses in the emails. The palette already passes the readability pass, so no new colours were added.
- **Default is byte-identical:** `controllers/notifyPages.snapshot.test.js` compares every page type (question pages with and without a picked answer, expired, saved, "still open", skipped, error pages) to a fixture captured from the code before this change (committed first). It caught one slip while writing (the input focus shadow).
- **Where the theme is read:**
  - The GET page opens a connection only to read the theme (`loadUserTheme`, bound query, user id from the signed link's `u` claim), in `try/finally`.
  - The POST path saves the answer exactly as before and only then reads the theme on the connection it already has.
  - Expired or invalid links have no user, so they use the default look and never touch the database.
  - **Never waits for the database (audit round 3):** the GET reading is one try (`getConnection(1, 0)`, no retries) and the page waits at most `LOOK_WAIT_MS` (1.5 s) for it; before this an unreachable database could hold the question page for about 47 s (3 tries of 15 s). A connection that arrives late is still closed. Other callers of `getConnection` are unchanged. Rejected: lowering the pool timeout for everyone.
  - Any failure (no database, query error, bad or huge data, missing claim, a palette that cannot be built) gives the default look. After a database error the 500 page does not try the database again.
- **Icons:** the answer pages already use inline SVG line icons (`iconSet('web')`), whose colour is a plain `stroke`. So the themed palette's icon colours are used directly; no PNG tinting, data URIs or new route are needed (and `emailIcons.js` is untouched). The nearest-tint fallback only matters for email PNGs.
- **Dark themes:** `:root{color-scheme:dark}` is added only for dark palettes, so form controls and scrollbars match. The picked outline and the focus ring use the contrast-fixed `coralText`. The default keeps its soft translucent coral focus halo (unchanged); a themed page gets a solid ring so it shows on a dark card.
- **Checked on all 24 ready-made palettes** (`notifyPages.themed.test.js`): input text, button labels, chips, hint, labels, footer and links at 4.5 or more; picked outline, focus ring, wordmark (large bold text) and the "Missed" icon at 3 or more.
- **Rejected:** a per-theme stylesheet route (extra request, cache and cookie-less access to the theme); CSS variables set from the query string (a link would carry the theme, and it could go stale); making the GET page require a login (email scanners and WhatsApp must still open it).
- `scripts/preview-emails.js` now also writes `page-<theme>-attendance|submit|quiz|saved|expired.html` for default, bold and dark.

---

## 2026-10-07 — Design Studio

### Where it lives
- **Decision:** the Studio is a Settings pop-up of its own at `?open=studio`. The "Design your dashboard" button in Appearance swaps the Appearance entry for the Studio in the address (`setParams(..., { replace: true })`), so there is one pushed history entry and closing goes back over it. A link to `?open=studio` opens it; closing then clears the address (the existing `close` logic).
- **Rejected:** a pop-up on top of a pop-up (two focus traps, two Escape handlers, and Back would be unclear).

### Draft, undo, Save, Cancel
- **Decision:** the Studio keeps a draft in a reducer (`studioReducer`, `design/theme/studio.js`). Each change calls `previewTheme(draft)`; Save calls `setTheme(draft)`; Cancel, Discard, closing and unmounting call `previewTheme(null)`, so a preview cannot get stuck. Undo keeps up to 20 steps (`UNDO_LIMIT`). One colour-picker drag is one step (merged until the picker loses focus).
- **Reset** ("Reset to FocusFlow colours") changes the draft, like every other change: it can be undone and needs Save (OQ4).
- **Rejected:** a single undo step (a student who tries five palettes cannot get back to the second); Reset that saves at once (surprising, and not undoable).
- If the saved theme changes while the Studio is open (a server sync, for example): a draft with changes is kept, `dirty` compares against the new saved theme, and the preview effect depends on `theme` so the draft is shown again (a save or sync ends a preview). A draft nobody has touched becomes the new saved theme instead, so Save cannot overwrite the update.

### Unsaved changes
- **Decision:** Escape, the X and the backdrop with changes show a question inside the dialog (Save and close / Discard changes / Keep editing). Escape while it shows hides it. Cancel is an explicit discard and asks nothing. `beforeunload` is blocked only while there are unsaved changes.
- **The Back button:** `BrowserRouter` has no blocker, so Back cannot be stopped. When the address closes the Studio and it was not us (no `closingByUs`) and the draft is dirty, the Studio calls `onReopen()` (Settings pushes `?open=studio` again), keeps the preview and shows the question.
- **Rejected:** `window.confirm` (an unstyled browser box, and the logout one is already on the roadmap to be removed); a data router with `useBlocker` (a big routing change for one dialog).

### Hex input rules
- Accepts `RRGGBB`, `#RRGGBB`, `RGB` and `#RGB`, any case, with spaces around. Anything else is refused: an error under the box, `aria-invalid`, and nothing changes (not the draft, not the preview, not `<html>`). Empty does nothing. Typing clears the error. A code equal to the current value is not applied again (no pointless undo step).

### Speed
- **Decision:** colour-input drags are limited to one change per animation frame (`requestAnimationFrame`, with a 16 ms timeout fallback; a pending frame is cancelled on unmount). The readability notes use `useDeferredValue`, so a drag never waits for the extra `deriveTokens` call (about 18 ms). Save re-checks the live (not deferred) draft synchronously.
- **Rejected:** debouncing (the preview would lag behind the finger); calling `deriveTokens` on every input event.

### Readability notes (reviewer note O4)
- **Decision:** the Studio calls `deriveTokens(draft)` itself and turns the guard's flags into plain sentences through the pure `readabilityNotes` (`studio.js`). Flags are grouped by what the student sees (text, buttons, pills, cards, icons, status); every flag the guard can raise is in a group (a test runs 200 seeded random palettes).
- **Rejected:** widening `useAppTheme` to expose flags (every caller would re-derive, and the hook's job is only to read and save).
- An unreadable mix (a contrast rule that no nudge can fix) switches Save and "Save and close" off and says why. The default palette is exempt from the guard.

### Charts and the clock (reviewer note O1)
- **Decision:** `useChartColors()` (`components/charts/chartColors.js`) reads the active theme from context through `useActiveTheme()` (the preview if open, else the saved theme), so charts and the clock re-render on every preview and save. Its values are the theme's own brand and accent (the guard never moves them). Without a provider it falls back to `chartColors()`. The seven callers (Kanban, Notes, Habits, Time track, Finance, Goals, and the Clock) now use it.
- **Rejected:** re-reading `<html>` during render. The theme is applied in a layout effect, so at render time `<html>` still holds the old colours.

### Logo and loader marks
- **Decision:** `ThemedMark` shows the PNG as it is, or (only when told a colour) the same shape painted with a CSS mask. Auto logo colour (no `logo` key) always shows the real PNG on every palette (OQ2); only an explicit logo colour paints the mask. The logo is not text, so the guard does not move it. If the chosen logo colour is below 3:1 against the brand, the Readability check warns, but Save stays on.
- The loader keeps its coral PNGs while the brand is the default coral, and paints both lines in `--brand` on any other brand. The wipe mask lives on the `.ff-loader-line` wrapper, because an inline mask on the image would replace it.
- **Rejected:** the mask always. `focusflow-mark.png` has shading, not one flat colour, so a mask would not be pixel-identical, and the default must not change.

### The palette library (OQ1) and swatches
- **Rule (checked by `palettes.test.js` for every palette):** (a) no contrast failures; (b) `--canvas`, `--brand`, `--sage` equal the palette's background, brand and accent, and `--ink` equals its text; (c) neither `--ink` nor `--surface` is flagged. So the four chosen colours and the cards are exactly as designed. Other flags (such as the label shade on the brand colour) are allowed and are reported in the Readability check. Requiring no flags at all is not possible: the `--on-brand` recipe gives about 3.4 to 3.9:1 for almost any brand, so the guard nudges it nearly every time.
- **Tuned values:** a throwaway script ran every palette through the real `deriveTokens`. All 24 starting palettes passed the rule as written. Five dark palettes had `--muted` nudged by the guard, which would print "We tuned the text shades" on a ready-made palette, so their `text` was lightened by a hair: Midnight `#E8ECF5` to `#E9ECF5`, Charcoal Coral `#F3ECE6` to `#F4EEE9`, Night Lavender `#EEE8F8` to `#F1ECF9`, Espresso `#F5EBE0` to `#F6EDE3`, Slate Gold `#E9EDF2` to `#F3F6F8`.
- **Text swatches (OQ3):** Soft/Bold/Dark does not fit text colours, so only the Text picker has two rows, "Dark text" and "Light text".
- Palette and swatch hex values are data, shown with inline styles, the same as subject colours. They are not app colours, so they do not go through tokens.

### Other
- Choosing a palette clears the logo and icon overrides. Choosing the palette that is already selected is a no-op (no undo step).
- The mascot backdrops (`ProfileCard.js`, `SettingsPage.js`) already use `--sage`, which is the Accent, so they follow Accent with no code change.
- No database change and no migration. Theme version stays 1, schema stays 3. New `presetId` values (`custom`, the library ids) already match `PRESET_RE` and the server's check.
- jsdom drops inline `rgb(var(--x))` colours and `mask-image`, so tests of those styles read the markup from `renderToStaticMarkup`.

### Found in review and testing, and fixed
- **Signing out with the Studio open** brought the old preview back. The saved colours reset to the defaults, which re-ran the preview effect. The Studio now restarts from the default colours on sign-out.
- **The action bar** used `sticky bottom-0` inside a padded dialog, so page content showed in a strip under it. It now sticks at `-bottom-6`, flush with the dialog edge. (Seen in a real browser, not in tests.)
- **Enter in the hex box** replaced the box (it was keyed on the value), so a keyboard user's focus dropped out of the dialog. The box is no longer remounted; it reseeds from the current value instead.
- **Focus when the "Unsaved changes" question closes** now goes to Save on purpose. The reviewer feared focus was lost. In practice React reuses the same button element, so it was not, but that was luck and is now explicit.
- **A server update arriving while the draft is untouched** becomes the new starting point. Before, Escape asked about changes nobody made, and Save would have overwritten the synced theme.
- **Smaller:** the error text uses the guarded `warn-ink` colour (about 4.5:1 instead of about 3.4:1); a selected swatch or palette still shows a focus outline; `save()` stops if `setTheme` refuses.
- **Known limit, left as is:** pressing the browser's Back button on a `?open=studio` link while there are unsaved changes leaves Settings and drops the edits. The app uses `BrowserRouter`, which cannot block Back. The preview ends correctly. When the Studio was opened from the Appearance card, Back is caught and asks first.
- **Known limit, rare:** two Back presses in very quick succession can race the "put the Studio back" step.

---

## 2026-10-07 — Theme engine (foundation)

### The model: three colours in, every token out
- **Decision:** a theme is `{ v, background, brand, accent, text ('auto' or hex), optional logo and icon, presetId }`. `design/theme/deriveTokens.js` turns it into every colour token in `tokens.css`, `applyTheme.js` writes them inline on `<html>`, and the theme is saved with the account (`USER_PREFERENCES`, schema v3). This task is the foundation only: there is no editor yet.
- **Why OKLCH, calibrated from today's values:** each token is a "recipe" measured once at load from today's colours (for example "surface is a touch lighter than the page, with the page's tint"). The default theme therefore comes out as exactly the shipped values, with no special case in the maths. A test parses `tokens.css` and checks every derived value is identical.
- **Rejected:** hand-tuned palettes per theme (does not work for a free colour picker); HSL (lightness is uneven between hues, so contrast would be unpredictable); a colour library (rule: no new dependencies).

### Dark backgrounds
- A background counts as dark when white reads better on it than black.
- Tokens that are lighter than the page (`--blush`, notes, `--border`, sage-card gradient) stay lighter on dark themes ("raise"), so cards still lift off the page.
- The lighter-than-page steps are scaled up on backgrounds darker than the default ("lift"), because a tiny step is invisible on near-black.
- Auto text on a dark page is as light as today's page background. Shadows get darker than the page; the white highlight becomes a soft light tone, not a white glow.

### Fixed colours
- Sunshine (`--sun`, `--brand-soft`, `--on-sun`) and the status colours (`--success`, `--info`, `--warn`, `--focus`, `--warn-ink`) are the same on every theme. Sunshine is the streak/reward signal and the status colours are signals, so they keep their meaning. Sunshine is never used as text (`on-sun` on `sun` is 8.85:1).
- The guard may still move a status colour if it is unreadable on a theme's surface.
- `--dur*`, `--ease-spring`, radii and `--glass-blur` are not themed. Setting `--dur*` inline would also defeat the `prefers-reduced-motion` override in `tokens.css`.

### Readability guard (WCAG 2)
After deriving, `GUARD` checks text colours against their backdrops and nudges the text lightness in 0.01 steps (keeping tint) until it passes. If text hits pure white or black and still fails a secondary backdrop, that backdrop is nudged instead. Flags list what was moved.
- **Text keeps to one side.** Everything read on the page or on cards (entries whose first backdrop is `--canvas` or `--surface`) moves in the same direction as the final `--ink`. The guard then repeats until a full pass finds nothing to fix.
  - The tester's 200 random palettes found mid-tone backgrounds where `--ink` went white and `--muted` black. No `--highlight` could suit both, which left 4.48 < 4.5.
  - Muted text that is the opposite of the main text would also look wrong.
  - With the fix, 5000 random palettes pass. A 200-palette test stays in the suite.
- **Rejected:** only adding the repeat loop. It cannot settle when two text colours pull a shared backdrop in opposite directions.

| Pair | Needed | Today's ratio |
|---|---|---|
| ink on canvas, surface, surface-2, highlight, blush, notes, sage cards | 4.5 | above 4.5 (11.4 on canvas) |
| muted on surface, highlight | 4.5 | 4.46 on surface |
| ink-strong on surface | 4.5 | above 4.5 |
| on-brand on brand | 4.5 | 2.96 |
| on-brand on hero gradient start | 2.3 | 2.33 |
| on-sage on sage, sage light, habit done A | 4.5 | above 4.5 (6.98 on sage) |
| on-sage on habit done B | 4.4 | 4.47 |
| sage-deep, icon on surface | 2.4 | 2.47 |
| chart-label on surface | 4.5 | above 4.5 |
| chart-axis, success, info, focus on surface | 3 | 3.06, 3.20, 3.04, 3.52 |
| warn on surface | 2 | 2.00 |
| warn-ink on surface | 4.5 | above 4.5 |

- The owner's five pairs (ink/canvas, ink/surface, muted/surface, on-brand/brand, on-sage/sage) use 4.5. Every extra pair uses "the WCAG target or today's ratio rounded down to 0.1, whichever is lower", so no theme is ever worse than today.
- **Open question for the owner (OQ1):** today's default fails two of the five pairs: white on coral is 2.96:1 (needs 4.5) and muted on surface is 4.46:1 (needs 4.5). "Look exactly the same" and "every pair passes" cannot both hold. **Chosen (A):** the shipped default palette is exempt from the guard and stays byte-identical; every other palette must pass. A test documents the two failures. Alternatives: (B) required pairs only need "AA or today's ratio, whichever is lower"; (C) full AA for everyone, so the default changes (muted a level darker; text on coral becomes dark).
- **Logo and icon overrides (OQ2):** both are optional `#RRGGBB`. `logo` overrides `--logo` (no component uses it yet). `icon` overrides the new `--icon`, used by the two sage icon tiles (`WidgetShell.js`, `EmptyState.js`).
- **Ghost bin (OQ3, resolved):** the hover-only bin on cards used a literal `rgb(20, 20, 20)`. It now uses a new `--ink-strong` token with default `20 20 20` (recipe: a step beyond ink, away from the page). So the default look is unchanged anywhere, and on dark themes the icon turns light instead of vanishing.

### No flash on load: an inline script
- `public/index.html` has a small inline script that reads `focusflow:theme.colors` and sets the tokens before anything paints. The splash renders before `PreferencesProvider` mounts, so only an inline script can theme it.
- There is no Content-Security-Policy on the app's pages (`vercel.json` sets none; the helmet CSP only covers API responses), so inline is allowed. **Rejected:** a separate script file (one more blocking request before first paint).
- **All or nothing:** one bad entry (wrong version, a name that is not `--lowercase`, a character outside `0-9 a-z . , % ( ) / # -`, or any CSS function other than `rgb(`, `linear-gradient(` and `var(` in any letter case) and nothing is applied.
  - `readThemeCache` applies the same checks in code. Tests run both on about 45 bad caches, and keep the script's key and version in step with `applyTheme.js`.
  - The first version only refused a lowercase `url(`. The tester showed `URL(`, `image-set(` and `expression(` got through. An allow-list of the three functions a theme uses closes the whole class.
  - **Rejected:** adding blocked words one at a time.
- **Cache shape:** `{ v, tokens, scheme, meta }` (`v` is 5 now: it was 2 since Theme everywhere, then 3 for `--ring`, 4 for the `-ink` and `on-` tokens, 5 for `--on-info`). Bump `THEME_CACHE_VERSION` (and the `c.v` in the script) whenever recipes or tokens change. The default palette stores no cache (the stylesheet already has it).
- **Sign-out (superseded 2026-10-08, see Theme everywhere):** `useServerSync` resets preferences to default, so the default is applied and the cache is removed. Same rule as the preferences themselves (shared lab computers: the next student sees the normal colours); the theme returns from the account on sign-in. Cost: the login page after sign-out uses the default colours.
- **Preview:** `previewTheme` shows colours without saving, syncing or caching. `setTheme`, `resetTheme`, `resetPreferences` and signing out end it. The editor (next task) must call `previewTheme(null)` when it closes without saving.
  - Signing out used to leave a preview on screen, because `useServerSync` resets only the saved preferences.
  - `PreferencesProvider` now listens for the signed-out event and drops the preview too.

### Other choices
- Schema v3 migration: v2 and v3 documents are kept, an invalid or missing `theme` becomes the default; any other schema version still takes the v1 path.
- **Deploy window (found by the reviewer).**
  - The app before this change treats any version other than 2 as the old v1 format.
  - So a tab or a backgrounded phone app that is still running the old code, and loads a v3 document after signing in, turns every workspace into one default dashboard. Its next save would upload that copy over the account.
  - Old code cannot be fixed. So the server now refuses a save whose `schemaVersion` is lower than the stored one: 409, "This copy of FocusFlow is out of date" (`isDowngrade` in `backend/utils/preferences.js`, used by `savePreferences`).
  - The old app ignores failed saves, so it just stops syncing until it is reloaded. The account copy is never overwritten, and an unreadable stored copy never blocks a save.
  - Rolling the frontend back past this change would stop preference saves to the account, though nothing is lost, until it is deployed again.
  - **Rejected:** only telling the owner to reload every tab; a phone left in the background is easy to forget.
  - Still worth doing after deploying: reload open tabs and fully close and reopen the installed app.
- Server: `backend/utils/preferences.js` checks the theme's shape (only `#RRGGBB`, `auto`, a short preset id, known keys) because the theme becomes CSS on every page. No database change, no migration.
- Charts need hex (`${hex}66` trick, SVG fills), so `chartColors()` reads the live `--brand` and `--sage` from `<html>`. Charts pick up a new theme on their next render, which is fine while the editor lives on the Settings page.
- `focusflow:theme.colors` is essential storage, so `CONSENT_VERSION` is not bumped; the Privacy page lists it.
- Removed unused legacy Tailwind entries (`focusPurple`, `focusDark`, `neuBg`, `shadow-neu-flat`, `shadow-neu-pressed`, `orbPulse`) and the dead `Style/App.css`; they held the only off-palette literals.

### New tokens
`--sage-mid`, `--icon`, `--note-1` to `--note-4`, `--warn-ink`, `--ink-strong`, `--highlight`, `--shadow-color`, `--shade`, `--chart-label`, `--chart-axis`, `--shadow-heading`, `--grad-sage-deep`. Tailwind: `highlight`, `icon`, `warn-ink`, `bg-grad-sage-deep`. The default values equal the literals they replaced.

### Hard-coded colour audit
Kinds: **UI** = interface, converted to a token with the identical default value; **Keep-data** = data or meaning colour; **Keep-neutral** = black/white alpha effects or self-contained white tooltips with black text (readable on any theme); **Keep-fill** = white sheen or icon on a coloured data/status/sun fill. `bg-white/16` on the profile card was already a no-op in Tailwind (16 is not in the opacity scale); `bg-on-brand/16` behaves the same.

| File:line | Literal | Kind | Change |
|---|---|---|---|
| `index.css:30` | h1 text-shadow white .85 + 190 160 122 .28 | UI | `text-shadow: var(--shadow-heading);` |
| `index.css:85-86` | mask SVG `stroke='black'` | Keep (mask alpha) | none |
| `Style/App.css:4,5,26,30,35` | #f0f2f5 #6c5ce7 #d1d9e6 | dead file | delete file |
| `tailwind.config.js:38-40` | focusPurple #6c5ce7, focusDark #2d3436, neuBg #f0f2f5 | unused legacy | remove |
| `tailwind.config.js:107-118,127,141-142` | orbPulse keyframe+animation, neu-flat, neu-pressed (#d1d9e6, #c1c9d6, #ffffff, rgba(108,92,231)) | unused legacy | remove |
| `Pages/DailyRoutine.js:54-65` | routine palette | Keep-data | none |
| `Pages/DailyRoutine.js:348,360,598,610` | `bg-white` (behind `text-muted`) | UI | `bg-highlight` |
| same lines | `rgba(0,0,0,0.1/0.16)` shadows | Keep-neutral | none |
| `Pages/DailyRoutine.js:411-417` | white tooltip, `text-black`, `text-gray-500` | Keep-neutral | none |
| `Pages/DailyRoutine.js:631` | `text-white` check on a routine colour swatch | Keep-fill | none |
| `Pages/GoalsPage.js:67,70`, `Pages/TimeTrackPage.js:111,114`, `Pages/KanbanPage.js:171` | `"rgb(54 54 54)"` | UI | `"rgb(var(--chart-label))"` |
| `Pages/KanbanPage.js:166,167`, `Pages/FinancePage.js:118,119`, `Pages/HabitsPage.js:77,78`, `Pages/NotesPage.js:115,116` | `"#8A93A0"` | UI | `"rgb(var(--chart-axis))"` |
| `Pages/FinancePage.js:15,16` | income #22A06B, expense #E0606B | Keep-data | none |
| `Pages/SubjectsPage.js:14,50,127`, `components/subjects/SubjectTable.js:16` | default subject #E86562 | Keep-data | none |
| `components/subjects/SubjectTable.js:103` | `rgb(255 253 249 / 0.7)` | UI | `rgb(var(--surface) / 0.7)` |
| `components/subjects/SubjectTable.js:139` | `hover:bg-black/10` | Keep-neutral | none |
| `components/subjects/WeekBeads.js:63` | white inset on subject bead | Keep-fill | none |
| `features/subjects/parseTimetable.js:27-29` | subject palette | Keep-data | none |
| `Pages/Authpage.js:124` | `rgb(236_112_109/0.38)`, `rgb(255_255_255/0.9)` | UI | `rgb(var(--brand)/0.38)`, `rgb(var(--highlight)/0.9)` |
| `Pages/Authpage.js:171` | `rgb(255_255_255/0.95)` | UI | `rgb(var(--highlight)/0.95)` |
| `Pages/Authpage.js:171` | `rgb(120_190_150/..)`, `rgb(205_232_214/..)` (Google button green glow) | UI (changed 2026-10-08: it should follow the Accent) | `shadow-clay-sage` (`--shadow-clay-sage`, default value identical) |
| `Pages/Authpage.js:183-186` | Google logo #FFC107 #FF3D00 #4CAF50 #1976D2 | Keep-data (third-party mark) | none |
| `Pages/Authpage.js:227` | `border-white`, `hover:bg-white` on the coral panel | UI | `border-on-brand`, `hover:bg-on-brand` |
| `components/auth/LoginForm.js:33`, `RegisterForm.js:102`, `ForgotPasswordForm.js:36`, `ResetPassword.js:53`, `VerifyForm.js:123`, `ResetPasswordVerify.js:119` | `rgb(184_220_196/0.55)`, `rgb(255_255_255/0.9)` | UI | `rgb(var(--sage)/0.55)`, `rgb(var(--highlight)/0.9)` |
| `components/calendar/AttendanceGraphPopup.js:146`, `components/routine/EditRoutinePopup.js:86` | `bg-[rgb(190_160_122/0.3)]` | UI | `bg-[rgb(var(--shadow-color)/0.3)]` |
| `components/calendar/AttendanceGraphPopup.js:190,201,216` | black alpha | Keep-neutral | none |
| `components/routine/EditRoutinePopup.js:9-20,44,59,81` | routine palette / default #6366f1 | Keep-data | none |
| `components/ui/Modal.js:74,130` | `bg-[rgb(190_160_122/0.35)]` | UI | `bg-[rgb(var(--shadow-color)/0.35)]` |
| `components/ui/Switch.js:24` | `bg-white`, `rgb(190_160_122/0.4)` | UI | `bg-highlight`, `rgb(var(--shadow-color)/0.4)` |
| `components/ui/Button.js:24` | sun glow `rgb(230_180_0/0.5)`, white inset | Keep-fill (sun is fixed) | none |
| `components/ui/Button.js:26` | danger `text-white`, white inset on `bg-focus` | Keep-fill (status) | none |
| `components/ui/Badge.js:8` | `text-[rgb(133_79_11)]` | UI | `text-warn-ink` (keep `dark:text-warn`) |
| `components/ui/DeleteButton.js:11,13,17,19`, `components/ui/CardDeleteButton.js:17,21,28,32` | path `#000` (overridden by CSS), clipPath rect white | Keep (geometry) | none |
| `components/ui/RepeatButton.js:10` | white stroke on danger red | Keep-fill | none |
| `components/ui/fancyControls.css:17` | `rgb(45 71 89 / 0.12)` faint dark shadow | Keep-neutral | none |
| `fancyControls.css:37` | `#fff` bin on danger hover | Keep-fill | none |
| `fancyControls.css:78,85` | logout `#fff` icon/text on `--grad-hero` | UI | `rgb(var(--on-brand))` |
| `fancyControls.css:117,123,162,208,241` | danger reds | Keep-data (status) | none |
| `fancyControls.css:138,144,156,174,190,196` | black buttons with white icon/text, black shadows | Keep-neutral (self-contained) | none |
| `fancyControls.css:237` | ghost bin `rgb(20, 20, 20)` on cards | UI | `rgb(var(--ink-strong))`: a new token whose default is exactly `20 20 20`, so nothing changes by default and it still follows the text colour on dark themes |
| `components/common/LoadingSpinner.js:26,27` | mask `#000` | Keep (mask alpha) | none |
| `components/common/LoadingSpinner.js:97-118` | `rgb(214_192_162/0.3)` and `/0.18` | UI | `rgb(var(--shade)/0.3)` / `/0.18` |
| `components/routine/DonutChart.js:11` | DONE_COLOR #B8DCC4 | UI (done state = accent) | `'rgb(var(--sage))'` |
| `components/routine/DonutChart.js:12` | TICK_DONE #8FCDA6 | UI | `'rgb(var(--sage-mid))'` |
| `components/routine/DonutChart.js:23-25,54,56` | task palette, locked #cbd5e1, missed #ff3b3b | Keep-data | none |
| `components/charts/chartColors.js:5` | BRAND_HEX #EC706D | UI | live `tokenHex('--brand', '#EC706D')` |
| `components/charts/chartColors.js:6` | ACCENT_HEX #FFD700 (sun) | Keep (sun fixed) | none |
| `components/charts/chartColors.js:21,24` | black alpha tooltip | Keep-neutral | none |
| `components/charts/SpendingPuckStack.js:20`, `ProgressCubeStack.js:20` | category series | Keep-data | none |
| `components/charts/SpendingPuckStack.js:122,125`, `ProgressCubeStack.js:151,154` | `floodColor="#BEA07A"` | UI | remove the attribute, add `style={{ floodColor: "rgb(var(--shadow-color))" }}` (keep `floodOpacity`) |
| `components/charts/ProgressCubeStack.js:131,135` | white sheen on cubes | Keep-fill | none |
| `SpendingPuckStack.js:184,188`, `dashboard/BudgetGauge.js:68,72`, `dashboard/AttendanceHeatmap.js:166,175,244,248`, `Pages/AttendanceSkylinePage.js:497,506,623,627` | white tooltips/menus, black text | Keep-neutral | none |
| `components/dashboard/widgets/WidgetShell.js:50`, `TimeTrackCard.js:79` | white inset on coloured bars | Keep-fill | none |
| `components/dashboard/widgets/WidgetShell.js:37`, `components/ui/EmptyState.js:10` | `text-sage-deep` icon tiles | UI (OQ2) | `text-icon` |
| `components/dashboard/widgets/HabitsCard.js:56` | `linear-gradient(160deg,rgb(150_206_170),rgb(118_184_142))` | UI | `bg-grad-sage-deep` |
| `components/dashboard/widgets/NotesCard.js:11` | four pastel tints | UI | `bg-[rgb(var(--note-1))]` ... `--note-4` |
| `components/dashboard/Clock.js:50` | `${color}66` glow, white inset | Keep-fill | none |
| `components/dashboard/Clock.js:101` | M `#B8DCC4` | UI | `sage` from `chartColors()` |
| `components/dashboard/Clock.js:101` | H fallback `#FFD700`, S `#FFF3D6` cream tile on brand card | Keep (sun fixed / decorative) | none |
| `components/dashboard/DialTimer.js:207` | `text-white` on `bg-grad-hero` | UI | `text-on-brand` |
| `components/dashboard/ProfileCard.js:28` | `filled ? "text-white" : "text-on-brand"` | UI | `"text-on-brand"` (keep the cx call; `filled` is still used at lines 61-72) |
| `components/dashboard/ProfileCard.js:73,78` | `bg-white/16`, `border-white/20` | UI | `bg-on-brand/16`, `border-on-brand/20` (same modifiers, so Tailwind treats them exactly as before) |
| `components/subjects/AssignmentsPanel.js:48` | `text-white` on `bg-success` | Keep-fill | none |
| `components/layout/Navbar.js:112-113` | `bg-black/50` scrim, white camera icon | Keep-neutral | none |
| `Pages/FocusModePage.js:221,231` | green/red-500/600 | Keep-data (status) | none |
| `components/errors/ErrorScreen.js:13` | `rgb(236 112 109 / 0.25)` | UI | `rgb(var(--brand) / 0.25)` |
| tests and `features/scanner/__fixtures__` | subject colours | Keep (test data) | none |
| `src/logo.svg` | CRA asset, unused | Keep (out of scope) | none |
| `src/assets/animation/*.json` (10 Lottie files) | illustration colours | Keep-data (artwork, no text) | none |
| `public/index.html:7` | meta theme-color #E86562 | UI | updated at runtime (`metaColor`, same default) |
| `public/manifest.json` theme_color/background_color | static install colours | Keep (cannot change at runtime) | none |

---

## 2026-10-07 — Profile card mascot and Settings as cards

### The mascot fills the dashboard profile card, like a photo
- **Decision:** a chosen mascot now uses the photo's footprint, edge to edge. The card moved to `components/dashboard/ProfileCard.js` so it can be tested.
- **Layers, bottom to top:**
  1. The coral card itself (`bg-grad-hero`), as before.
  2. The mascot backdrop. It covers the whole card (`absolute inset-0`), like the photo: `bg-surface` with a `--sage` wash at 30% on top. That is the token mix you asked for, with no hex code.
  3. The mascot, standing on the card's bottom edge.
  4. The coral fade from the bottom. It is shorter than the photo's (gone by 40% of the height), so the face is not tinted. It ignores the pointer, and so do the text rows except their own buttons, so poking the mascot works everywhere, even at the top of its head.
  5. The label, the stats and "Change mascot".
- **Size:** the backdrop is a CSS size container. The mascot is a square of `min(125% of the card's width, the card's height)`.
  - A character fills about 62% of its sprite cell, more when it turns its head, and its face ends about 60% down.
  - So it comes out about 80% of the card's width. A turned head stays inside the card, and the face stays above the fade.
  - It scales on its own at every width, with no JavaScript measuring.
- **Readability:** on the light sage, white text would vanish. So in the mascot case, "Change mascot" and the "Gen Z" label sit on coral pills. The stats are always on the coral fade.
- **Unchanged:** the photo case and the empty case (the initial and "Pick a mascot").
- **Rejected:**
  - A 145%-wide mascot hanging off the bottom. The cap's brim was cut off when it turned, and the fade covered the face.
  - Measuring the card with a ResizeObserver. That is more code than the CSS size container needs.

### Settings is a grid of cards, each opening a pop-up
- **Decision:** the long Settings page is now:
  - a mascot header card, where "Choose mascot" opens the existing picker;
  - six clay cards, each with a lucide icon, a title and a one-line subtitle.
  
  Each card is a button that opens its existing controls in `Modal`. Nothing inside the controls changed.
- **Grouping:**

  | Card | Holds |
  |---|---|
  | Profile | the profile form |
  | Reminders | `RemindersSettings` |
  | Appearance | `FontSelector`, with a marked slot for the colour studio |
  | Dashboard and workspaces | `DashboardSwitcher`, then `WidgetManager` (workspaces first, because their menu opens downwards and the features list is long) |
  | Language | `LanguageSelect` |
  | Privacy and cookies | a link to `/privacy` and the cookie choice |

- **Changed from your suggestion:**
  - The mascot got its own header card instead of sharing "Profile and mascot". It is the thing a student changes most, and it shows the live mascot without opening anything.
  - "Language and theme mode" is just "Language". Dark mode currently mirrors light (see `tokens.css`), so a switch would do nothing visible. It belongs with the colour studio task.
- **Address:**
  - The open card is kept in the address as `?open=<id>`. Clicking a card adds a history entry, and closing goes back over it.
  - So the phone's back button closes a pop-up, and opening and closing never leaves a dead Back step.
  - `/settings?open=reminders` opens Reminders. Closing a pop-up opened by a link like that just clears the address.
  - Ids: `profile`, `reminders`, `appearance`, `dashboard`, `language`, `privacy`.
- **`Modal` (`components/ui/Modal.js`):** two opt-in props, used only by Settings, so no other pop-up changes.
  - `trapFocus`: focus moves into the pop-up, Tab and Shift+Tab stay inside it, and focus goes back to the card on close.
  - `fullHeightOnMobile`: a full-height sheet below the `sm` width.
    - It sits at `z-[1500]`, so it covers the phone tab bar. The tab bar and modals were both `z-[1000]`.
    - It stays below toasts and menus (`z-[2000]`), so "Profile saved" and the reminder messages still show on top.
  - Its animations now honour `prefers-reduced-motion` for every modal (framer-motion `MotionConfig reducedMotion="user"`). The cards skip their hover lift for those users too.
- **Cookie choice:** moved out of `PrivacyPage.js` into `components/consent/CookieChoice.js`, so the privacy page and Settings share one control. The privacy page looks and works the same.
- **Escape:** inside a pop-up, Escape closes it. In the workspace name boxes (rename and new), Escape still only cancels the typing (`stopPropagation` in `DashboardSwitcher.js`), as before.
- **Trade-off:** the profile form is rebuilt each time its pop-up opens. Half-typed changes are dropped if you close without saving, which the long page kept. In return, the form always shows the latest saved profile.
- **Rejected:** a separate settings route per group. A pop-up keeps the student on one page, and the address already makes each one linkable.

### Checked
- **Review:** the repository's reviewer agent read the diff. Its findings are fixed:
  - toasts hidden under the sheet;
  - the dead Back step;
  - the top row blocking pokes;
  - Escape in the workspace boxes;
  - an out-of-date spec.
- **Tests:** new tests for the cards, every pop-up and its controls, Escape and the close button, the focus trap, history (push, back, link), the deep link, the mascot and the picker, saving the profile, the cookie choice in Settings, and Escape in the workspace boxes. Also the profile card's three cases and the `Modal` options. All frontend and backend tests pass, and so does the `CI=true` build.
- **Headless Chromium, fake API:**
  - The profile card with four mascots at 1400 px and 375 px.
  - Settings at 1280 px and 360 px.
  - `?open=reminders` and `?open=privacy`, Escape, the back button, the language list inside its pop-up, and the sheet covering the tab bar.
- **Not checked:** a real phone, and real reminder saving against the server.

---

## 2026-10-06 — Mascots

### The mascots now follow the cursor (page-mascot library)
- **Decision:** the ten mascots are now live characters from [nilbuild/page-mascot](https://github.com/nilbuild/page-mascot) (MIT). The head turns toward the mouse, and a click makes it blink and react (a heart, a sparkle, a grin; dizzy after four quick pokes). This works in the page headers and in the big one on the dashboard profile card.
- **Same ten characters:** your ten picks were all in the library. Their library names are cap, kamran (Chill Dev), sloth, radio, rocket, scout (Goggle Bot), toaster, tv (Antenna Bot), cube (Box Bot) and drone (Violet Bot). The saved ids didn't change, so anyone who already picked one keeps it.
- **Not the whole library:** only the ten are copied in, as WebP and scaled to 810 px. The whole set is 1.8 MB. A page loads only the user's own mascot, about 185 KB for its two sheets. The picker and navbar use a 5 KB preview per mascot.
- **Code:** the library's component is copied into `components/common/Mascot.js`, not installed from npm. It's one small file and needs no build step for TypeScript. Its MIT licence sits next to the images in `public/mascots/LICENSE-page-mascot.txt`.
- **Phones:** there's no mouse, so the head stays facing forward; tapping still makes it react.
- **Checked in a browser:** the head follows the mouse on Subjects and the dashboard card, and a click shows the heart reaction.

### The mascot sits in the top-right corner of the pages
- **Decision:** your mascot (no card behind it, about 64 px tall, 48 px on phones) now sits at the right end of the page header on Subjects, Grades, Exams, Flashcards, Notes, Goals, Habits, Time, Budget, Assignments, Daily Routine, Deep Flow, Attendance and Settings. It lives in `components/common/PageMascot.js`.
- **Placement:** it is part of each header row, not floating over the page, so it never covers a button or scrolls over content. `PageHeader` carries it for the pages that use it; the five pages with their own headers carry it by hand. On Subjects the subtitle now wraps to two lines so the buttons and the mascot fit on the title row.
- **Default:** until you pick one, the sloth shows. It follows whatever you pick in the profile card.
- **Not added:** the dashboard (its profile card already shows the mascot) and detail pages (a subject, a flashcard deck, the routine viewer).
- **Checked in a browser:** Subjects, Deep Flow, Daily Routine, Attendance, Assignments and Settings at 1280 px wide. Not checked on a phone.

### Ten mascots you can pick as your profile picture
- **Decision:** the ten characters you liked are now mascots: Cap, Chill Dev (the bearded one), Sloth, and seven robots (Radio, Rocket, Goggle, Toaster, Antenna, Box, Violet). Pick one from the profile card on the dashboard ("Mascot" on hover, or "Pick a mascot" before you've set anything) or from the account menu in the navbar ("Choose mascot").
- **How it's stored:** `profile.mascot` holds the id. Picking a mascot clears an uploaded photo, and uploading a photo clears the mascot, so only one is ever active. `Avatar` also takes a `mascot` prop.
- **Images:** first cut out of your screenshots as PNGs; since replaced by the library's own sheets (see "The mascots now follow the cursor").
- **Profile card:** hovering the card now shows one button, "Change mascot", which opens the picker popup. It replaces the old "Change photo" / "Add photo" buttons, so the card no longer uploads photos. It is always visible on touch screens, which can't hover. The navbar menu still lets you upload a photo.
- **Not done:** the mascot doesn't react to anything yet (no animation, no tips). It is a picker only.

---

## 2026-10-07 — CI (`.github/workflows/ci.yml`)

- **Decision:** a small GitHub Actions workflow runs on every push to `main` and `feat/**` branches, and on pull requests to `main`. Two jobs run side by side: **Backend tests** (`npm ci`, `npm test`) and **Frontend tests and build** (`npm ci`, tests, then `CI=true npm run build`). About 3 minutes, free.
- **Why:** Vercel and Render already deploy from GitHub (the CD half), but nothing checked a change first, so a broken push to `main` would go live. The build step uses `CI=true` because Vercel does, and that turns lint warnings into failures.
- **Node 22 on the robot:** the backend test script uses `node --test` with file patterns, which needs Node 21 or newer.
- **Checked before pushing:** a clean checkout of the repo (no `.env`, none of my local files) was installed and tested the way the robot does: 82 backend tests, 418 frontend tests, and a strict build, all passing.
- **Not done, on purpose:** Docker, staging environments, automatic database migrations and browser end-to-end tests. They cost more upkeep than they save for a project this size.
- **Still to switch on by hand (GitHub and Render settings, not code):**
  - Render: Auto-Deploy set to "After CI checks pass", so a red build is never deployed.
  - GitHub: require the two checks on `main`. That also means changes go through pull requests, so it's best turned on once your friends start contributing.

---

## 2026-10-07 — Cookies: a secure sign-in, a cookie notice, and preferences on the account

### The sign-in is an HttpOnly cookie, not a token the page can read (`utils/sessionCookie.js`, `middleware/auth.js`, `services/api.js`)
- **Decision:** the server sets `ff_session` (HttpOnly, Secure in production, SameSite=Lax, 20 days, no Domain). The login reply no longer contains a token. The page keeps only a "signed in" marker (`focus_signedin`).
- **Why:** a token in `localStorage` can be read by any script that ever runs on the page. An HttpOnly cookie cannot.
- **No domain needed:** the app and API were on different addresses (Vercel and Render), and browsers block that kind of cookie. `frontend/vercel.json` now passes `/api` on to Render, so the browser sees one address. In development the same is done by the `proxy` setting in `package.json`, so `REACT_APP_API_URL` must stay unset.
- **CSRF guard:** a cookie-signed request that changes data must carry `X-Requested-With: FocusFlow`. Other websites cannot add that header without the CORS lock refusing them.
- **Upgrade path:** browsers still holding the old saved login send it once more. The server accepts it, sets the cookie, and the page then deletes the old token. Checked on your real session: the old token was gone afterwards and the dashboard kept working.
- **Cleaned up:** logout now clears the cookie on the server; an expired, invalid or deleted-account cookie is cleared; a cookie that has vanished while the page thinks it's signed in (`NO_TOKEN`) signs out cleanly. The renewal header `X-Refreshed-Token` was removed, because renewal now happens in the cookie.
- **Rate limits behind two proxies:** with Vercel in front, `trust proxy` is now 2 hops (`TRUST_PROXY_HOPS` to change it), otherwise every student would share Vercel's address. Someone calling Render directly could fake the address, so wrong passwords are also counted **per account** (`loginEmailLimiter`, 10 per 15 min).
- **Google sign-in bug found and fixed:** the button called `http://localhost:5555` directly, so it could never work on the deployed site. It now uses `/api`.
- **Trade-off:** Vercel stops waiting for a proxied call after about 30 s, so a request made while Render is waking up can fail once. The 503 page handles it and retries.

### Cookie notice, privacy page, and Google only on request (`features/consent/`, `components/consent/CookieBanner.js`, `Pages/PrivacyPage.js`)
- **Decision:** a notice on the first visit (sign-up and sign-in pages included) with **Accept all** and **Essential only**. `/privacy` lists every cookie and browser key, what the servers keep, who handles the data (Vercel, Render, Supabase, Gmail, Google), and lets the choice be changed. It is also in the account menu.
- **Why the choice is real:** the only optional third party is Google sign-in. Its script used to load on every page. It is now removed from `index.html` and loaded only after "Accept all", or when the student clicks Sign in with Google and agrees in a small prompt. With Essential only, no request goes to Google.
- **Honest limits:** Google Fonts is still loaded on every page (it is how the typefaces arrive), and the privacy page says so. FocusFlow has no ads or analytics. Bump `CONSENT_VERSION` if anything optional is ever added, so everyone is asked again.
- **Checked in Chrome:** banner on first visit; nothing requested from Google before a choice; Essential only then Google button shows the prompt, with no Google request.
- **Not done:** the privacy page points to the GitHub issues page for deletion requests; there is no "delete my account" button yet.

### Preferences follow the account (`preferences/useServerSync.js`, `USER_PREFERENCES`, `/api/preferences`)
- **Decision:** dashboard layout, workspace name, profile and mascot are saved on the account (one JSON document). On sign-in the account's copy wins. If the account has none yet, this browser's layout is uploaded. Changes are saved 1.5 s after the last edit, or straight away when the tab is hidden. If the server is asleep at start-up it tries again 3 times, 20 s apart.
- **Isolation:** signing out wipes this browser's copy, so the next person on the computer neither sees nor uploads it. Nothing is sent before the first load finishes, so a fresh browser can't overwrite a saved layout with defaults.
- **Not synced:** light or dark mode, language, sidebar folding and the cookie choice stay per browser. Very large pasted-in photos (over about 60 KB) are not uploaded; the mascot is.
- **Migration:** `backend/scripts/migrate-preferences.js` (also in `postgres-init.sql`). It was run on the live database; it only adds a table.
- **Checked end to end with two throwaway accounts (deleted afterwards):**
  - the first sign-in uploaded this browser's layout;
  - a mascot change reached the account within seconds;
  - signing out reset the browser, and signing back in brought the layout back;
  - a second account got defaults, not the first account's layout.

### Testing note
- The logout button uses the browser's own "Are you sure?" popup, which blocks automated clicks and looks out of place in the app. It is on the list in the README roadmap.

---

## 2026-10-07 — Staying signed in, and onboarding only for new accounts

### A sliding 20-day session (`backend/utils/session.js`, `middleware/auth.js`, `services/api.js`)
- **Decision:** a sign-in lasts 20 days. Whenever the app is used and the saved login is more than a day old, the server sends back a fresh one (`X-Refreshed-Token`) and the app saves it. A student is asked to sign in again only after 20 days of not opening the app.
- **Why:** you didn't want to sign in each visit, like other apps. The old login was a fixed 7 days and never renewed, so everyone was signed out after a week even if they used the app daily.
- **Rejected:** a plain 30-day login with no renewal. It signs out a daily user after 30 days, and it leaves a stolen login valid for 30 days.
- **Also:** CORS now exposes that header, so the browser can read it.

### Opening the site no longer asks you to sign in (`components/auth/GuestOnly.js`)
- **Cause:** the saved login was already kept, but "/" went to the login page and the login page never checked for it.
- **Fix:** "/", "/login" and "/signup" send a signed-in student straight to the dashboard.

### The welcome set-up appears only after a new account's verification code (`features/onboarding/needsOnboarding.js`)
- **Cause:** "has finished onboarding" was kept only in each browser's own storage, so any new browser, device or website address showed the set-up after sign-in.
- **Decision:** a flag is switched on when a new account's email code is accepted (or a Google account signs in for the very first time, `isNewUser` from the server) and switched off when the set-up is finished. Signing in never brings it back.
- **Trade-off:** the flag is also stored in the browser, so closing the tab half way resumes the set-up on that device. Profile choices (workspace name, pronouns) still live in one browser; syncing them across devices is a separate piece of work.
- **Checked in your Chrome:**
  - Signed in, "/", "/login" and "/signup" all land on the dashboard.
  - With this browser's preferences wiped (the old trigger), it opens straight to the page asked for.
  - With the flag on, the dashboard sends you to onboarding.
  - Without the flag, "/onboarding" sends you to the dashboard.
  - Your preferences were backed up first and restored afterwards.

---

## 2026-10-07 — Before deploying

### CORS locked to the app's own address (`backend/middleware/cors.js`)
- **Decision:** in production only `APP_URL` and the comma-separated `ALLOWED_ORIGINS` may call the API from a browser. In development any origin works, so localhost on any port is fine. Requests with no Origin header (email answer links, health pings) always pass.
- **Why:** the old code copied back whatever origin asked, so any website could use a logged-in student's browser to call the API.
- **Also:** it replaces both old CORS blocks in `server.js` (they did the same job twice), and the `cors` package is no longer used there.
- **Checked:** unit tests, plus a real HTTP call: the allowed origin gets 200 and 204 on preflight, and an unknown origin gets no CORS header and 403 on preflight.

### Seed script no longer holds a password (`backend/scripts/seed-user.js`)
- **Decision:** the password comes from `SEED_PASSWORD`, and the default account is `demo@example.com`, not your real address. The script deletes the account it seeds, so the old default could have wiped your real account.
- **Also:** the password and email were removed from two old plan docs. The old password still exists in git history, so change it anywhere you've used it.

### Vercel setup (`frontend/vercel.json`) and `backend/.env.example`
- **`vercel.json`:** unknown paths go to `index.html`, so reloading `/goals` doesn't give a Vercel 404. Real files (service worker, manifest, icons, mascots, `/static`) are served as files. `sw.js` is never cached, so updates reach phones.
- **`.env.example`:** lists every backend variable. It had been hidden by a line in `backend/.gitignore`, which I removed.
- **Checked:** `CI=true react-scripts build` passes. Vercel builds with `CI=true`, which turns lint warnings into errors.
- **Correction:** VAPID keys were not missing. They were already in `backend/.env`, so none were generated. New keys would have cancelled any phone that had already allowed notifications.

---

## 2026-10-06 — Git

### Loading and error-page work committed as three backdated commits, then merged into `main`
- **Why:** your request. Each commit has its author and committer date set to 2:00 PM Pakistan time, like the 24 Sept commit.

  | Date | Commit |
  |---|---|
  | 2 Aug 2026 | The logo loader on every loading state |
  | 5 Aug 2026 | The 404, 500, 503 and offline pages |
  | 18 Sept 2026 | The offline fallback page in the service worker, plus these docs |

- **Order:** the commits sit on top of the 6 Oct work in the history; only their dates are earlier.
- **Merge:** the merge commit into `main` carries today's date.
- **Left out:** `.claude/agents/reviewer.md`, your own uncommitted edit.

---

## 2026-10-06 — Loading animation and error pages

### The logo animation for every loading state (`components/common/LoadingSpinner.js`)
- **Decision:** every page and panel that loads data now shows the logo drawing itself, with a short caption ("Loading notes…"). It's the same animation as "Loading your dashboard…". There are two sizes: `PageLoading` for a page and `PanelLoading` for a panel inside one.
- **Where:**
  - Plain "Loading…" text was replaced in 7 pages (Subjects, Grades, Exams, Flashcards, a flashcard deck, the subject hub, Attendance), the 5 subject-hub panels and Reminders settings.
  - Notes, Goals, the Assignment board, Budget, Study streaks and Study hours had no loading state at all; they flashed their empty screen first. They now show the logo.
  - Five logo loaders that had no caption now have one.
- **`useFirstLoad`:** the feature hooks set `loading` again on every refresh after a save. The logo shows only on a page's first load, so it doesn't replace the page after every edit.
- **Checked in your Chrome:** opening 13 pages one after another, each showed its own captioned logo, and no plain text loader appeared anywhere.

### Error pages, each with its own look (`components/errors/`)
- **Shared layout (`ErrorScreen.js`):** a big clay status code where the middle "0" is the app's dial. Each page sets the dial differently.
- **404 Page not found:** dial at zero with a search icon. Shows the wrong address, with Go to Dashboard and Go back buttons.
- **500 Something broke on our side (`CrashScreen.js`):** a full dial. `ErrorBoundary` shows it when the app crashes. Buttons: Reload and Go to Dashboard. "What happened?" reveals the error, plus the stack in development. A page that failed to load after a new deploy is shown as "FocusFlow was updated, reload" instead of a crash.
- **503 Can't reach FocusFlow's server (`ConnectionGate.js`):**
  - `api.js` reports any request that gets no answer, or a 502/503/504.
  - The gate then asks `/api/health` itself, so one failed request never shows the page.
  - While the server is down, the dial counts down 15 s and retries. "Try now" retries straight away.
  - When the server answers again, the app reloads by itself.
- **You're offline (`ConnectionGate.js`):** shown on the browser's offline event, with a Wi-Fi-off icon in a sage dial. It reloads when the connection returns.
- **Offline fallback (`public/offline.html` and `sw.js`):** when a page can't load at all (no internet, or the site is unreachable), the service worker serves this saved page. It's network-first: only a failed page load uses the cache. API calls and scripts are never touched.
- **Not added:**
  - 401: an expired login already goes straight to sign-in.
  - 403: the app has no restricted pages.
  - 501: nothing in the app can produce it.
- **Checked in your Chrome (port 3001):**
  - The 404 page.
  - The 503 page, with API calls made to fail in that tab only. It counted down, and recovered by itself once calls worked again.
  - The offline page, which reloaded when "online" fired.
  - `offline.html`, served with the 3001 server stopped.
  - The 500 page is covered by tests (crash, deploy update, and the error boundary), not by a real crash.

---

## 2026-10-06 — Round gauges and the cube chart

### Every round progress graph now looks like the focus timer dial (`components/ui/ProgressRing.js`)
- **Decision:** the shared ring has four layers:
  - an outer ring of tick marks that light up in coral up to the value
  - a sunken clay groove, using the same pressed-in shadow (`--shadow-neu-inset`) as the sign-in fields
  - a thin arc inside the groove, ending in a sage knob
  - a raised disc in the middle for the number
- Large gauges also get dial numbers at the top, right, bottom and left, like the timer's 0/15/30/45: `0 25 50 75` for percentages and `0 1 2 3` for CGPA.
- **Where:** CGPA (dashboard snapshot and Grades page), Focus today, Goals page, Assignment board, the Goals widget and the Goal-progress widget. The "Task Progress" double ring (`GoalCard.js`) now uses the same gauge, with done and left in the middle.
- **Why:** you asked for the timer dial's style, with the sunken look of the email field, on all round graphs. The plain flat ring looked empty at 0.
- **How:** one shared component was changed, so every page updates together. The arc is about 60% of the old thickness, like the timer's. The larger gauges were made bigger to leave room for the numbers.
- **Daily Routine donut (`components/routine/DonutChart.js`):** given the same engraved look at your request, with no change to how it works. The slices sit in a sunken groove, a raised disc holds the count, and a ring of ticks lights up in sage over the slices that are done. Done slices are now light sage (`#B8DCC4`) instead of the dark emerald.

### Routine ticks are saved and read by date (`features/routine/routineDays.js`, `routineController.js`)
- **Bugs found:**
  1. The server stores the date a routine was ticked, but the app checked for a weekday name ("Wed"). A tick showed only until you reloaded the page.
  2. Tapping a slice on a day that hadn't come yet (e.g. Wednesday on a Tuesday) saved the tick to *today*.
  3. The server used the UTC date, so before 5 AM in Pakistan a tick was saved to yesterday.
  4. Dates sent back to the app were shifted a day early on a Pakistan-time machine (`toISOString` on a local-midnight date). Checked against the real database: 7 Oct came back as 6 Oct.
  5. The full-week view (`RoutineView.js`) sent the navbar the old list, so its counter never changed.
- **Fix:**
  - One set of date helpers decides "done": ticked on that weekday's date in the current Monday-to-Sunday week, in the phone's local time.
  - The app sends the slice's date, and the server checks it (`completionDate()` in `utils/helpers.js`) and saves exactly that date.
  - Dates go back as text (`TO_CHAR`).
  - Days that haven't come yet can't be ticked.
- **Navbar:** the Daily Routine pill now shows today's **done/total** (e.g. `1/1`), the same count as the donut, and opens the routine page. Before, it showed the number left, so a finished day read `00`. The dashboard's Routine cube uses the same count.
- **Rejected:** storing weekday names. A Monday tick would then count for every Monday.
- **Today's items can be ticked at any time (`canTick()` in `DonutChart.js`):** before, a slice turned red "missed" the minute its time arrived and could no longer be clicked. But you tick a routine *after* doing it. It still shows red until ticked. Missed past days stay locked (a done past day can still be unticked), and days that haven't come yet can't be ticked.
- **Checked end to end in your Chrome (port 3001):**
  - A temporary routine for today was added. The navbar showed `0/1`.
  - Clicking its slice changed the navbar and donut to `1/1`, with a light-sage slice. It stayed `1/1` after a reload.
  - The server saved 2026-10-06, today's local date. The dashboard's Routine cube showed 100%.
  - Wednesday's slice was locked.
  - The test routine was then unticked and deleted, leaving only your own routine.

### "Page Not Found" no longer crashes (`components/common/ErrorBoundaryRoute.js`)
- **Bug:** the catch-all `*` route used `useRouteError()`, which only works with a data router. The app uses `<BrowserRouter>`, so every unknown or old link crashed into the general "Something went wrong" screen.
- **Fix:** it's now a plain 404 page that uses `useLocation()`. It shows the address that wasn't found, plus Go to Dashboard and Go back buttons, in the same card design. The Refresh button was dropped because reloading a missing page doesn't help.
- **Checked:** in the real app, `/some-old-link` shows the page with no console errors, and Go to Dashboard works.

### Focus button uses a line icon
- The "▶" text character on Focus today is now the lucide `Play` icon, following the no-emoji rule.

### Cubes spread out to fill their card (`components/charts/ProgressCubeStack.js`)
- **Decision:** the chart takes the card's spare height and puts it between the cubes, up to 46 px per gap, then centres the stack.
- **Why:** at 0% the four cubes sat in a tight stack at the top, leaving a large empty area in the card.
- **How:** the SVG is absolutely positioned, so its own height never feeds back into the measured space.

---

## 2026-10-06 — Docs

### Root `README.md` added
- **Decision:** a full README at the repo root. It covers the features, tech stack, an architecture diagram, local setup, every environment variable, backend scripts, tests, the API routes, the scanner, reminders, security, deployment and the design system.
- **Why:** the GitHub page had no README. The only one was the Create React App boilerplate in `frontend/`.
- **Rule followed:** every claim was checked against the code. Example: routine reminders come 60 minutes early, not at the routine's time. The README uses no emoji, only shields.io badges and the app logo.
- **Left as is:** `frontend/README.md` (CRA boilerplate).
- **Git:** committed on `feat/student-pivot`, merged into `main` with a merge commit, and both branches pushed. `.claude/agents/reviewer.md` was again left out.

---

## 2026-10-06 — Subjects page

### Week chart redesigned as a small clay abacus (`components/subjects/WeekBeads.js`)
- **Decision:** a compact card in the page header, top right. It has one rod per day and one soft pastel bead per class, in the subject's own tint. Today's rod is sage and the busiest day's letter is coral. Pointing at a bead shows the class, time and room.
- **Why:** you found the heat grid too big and placed too low, and wanted something small, soft and unique that matches the clay design. No line, radar or circle chart.
- **Replaced:** `WeekHeat.js` and its test, which were deleted.

### Subjects shown as a periodic table (`components/subjects/SubjectTable.js`)
- **Decision:** each subject is a square "element" (course code as the symbol, credit-hour dots, dashed edge for labs). One large element in the grid's gap shows the full details. A key row (Theory, Labs, each day) lights matching subjects.
- **Why:** you asked for the layout used in the portfolio's toolbox table. The plain cards repeated the same text ten times and were hard to scan.
- **Rejected:** keeping the cards and only restyling them.

### (Replaced) Week heat grid replaces the number tiles (`components/subjects/WeekHeat.js`)
- **Decision:** a day × hour grid lit in each subject's colour, with today's column in sage and the busiest day in coral.
- **Why:** you chose option A over a pulse line and a radar shape.
- **Status:** you said you don't like the current look (too big, placed too low). A smaller, softer version near the top is still to be designed.

### Shared icon tile is sage (`components/ui/EmptyState.js`, `components/dashboard/widgets/WidgetShell.js`)
- **Decision:** the empty-state and widget icon tile uses a sage background and sage icon.
- **Why:** the cream tile with a pale icon looked white. Changing the one shared component fixes every page at once instead of patching pages one by one.

### Google sign-in button: sage drop shadow, no outline (`Pages/Authpage.js`)
- **Why:** your request. A shadow keeps the clay look; the outline looked like a form field.

---

## 2026-10-05 — Scanners

### Unknown text is kept, never dropped (`features/scanner/parse*.js`, `ScanImportModal.js`)
- **Decision:**
  - Text in a row that isn't a date, time, course or room goes into the item's Notes.
  - Lines that couldn't be used at all are listed on the review screen.
  - If nothing is found, the screen shows what the scanner read.
- **Why:** other students' portals will look different, and silent data loss was the main complaint.
- **Rejected:** writing a parser per university. That can't cover unknown formats.

### Parsers return `{ rows, unread }`; `parseX()` wrappers still return just rows
- **Why:** the review screen needs the unused lines, while older callers and tests only need rows.
- **Rejected:** attaching `unread` to the array. Jest's deep equality then fails on otherwise equal results.

### More exam types: Presentation, Viva, Practical; quiz and test numbers kept
- **Why:** these appear on real date sheets and were being labelled "Final exam".
- **How:** "Project", "Assignment" and "Deadline" only count when they appear as a heading. A course like "Software Project Management" isn't a project.

### Rule-based parsing with Tesseract.js in the browser, no AI service
- **Why:** it's free (your rule: no paid AI), nothing leaves the phone, and it works offline once loaded.
- **Cost:** OCR misreads letters. Every scan therefore goes through an editable review screen.

### Timetable re-scan fixes (`features/subjects/parseTimetable.js`, `scanner/kinds/subjects.js`)
- **Bug 1:** an OCR-garbled code (`CcM(C381`) glued that row's class times onto the course above.
  - **Fix:** a row with a title, a credit number and its own times starts a new course, even without a readable code.
- **Bug 2:** a misread code (`CSSC332L`) created a duplicate subject.
  - **Fix:** when codes differ, match by name. A lab never matches its theory course.
- **Other rules:**
  - A missing end time no longer drops the class.
  - A missing teacher is saved as "TBA".
  - A scanned "TBA" never overwrites a real name.
- **Tests:** built from the real OCR output of your two screenshots, plus 24 OCR runs at different scales and filters.

### 12-hour times everywhere (`features/schedule/todayClasses.js` → `fmt12`, `fmtRange`)
- **Why:** your request. Data is still stored as 24-hour "HH:MM", so sorting and reminders don't change. Only the display is 12-hour.

### Room shown for every class
- **Why:** your request. The room is important on the day.

---

## 2026-10-05 — Security

### Rate limiting re-enabled (`backend/middleware/rateLimiters.js`)
- **Library:** `express-rate-limit` (already a dependency).
- **Limits:**

  | What is limited | Limit |
  |---|---|
  | Whole API | 2000 per 15 min |
  | Wrong passwords | 10 per 15 min |
  | Emails sent | 8 per 15 min |
  | Code guesses | 10 per 15 min |

- **Why it failed before:**
  - A global cap of 100 per 15 min is too low, because one dashboard load makes many calls.
  - There was no `trust proxy`, so behind Render every user would share one IP.
- **Fix:** `app.set('trust proxy', 1)`, plus realistic limits.

### Deleted accounts are signed out (`backend/middleware/auth.js`, `frontend/src/services/api.js`)
- **Decision:** after verifying the JWT, check that the user still exists.
  - A missing user gets a 401 with `USER_NOT_FOUND`.
  - The app clears the saved login and goes to `/login`.
- **Why:** a deleted account's token kept the app open, and then every save failed.
- **Details:**
  - A found user is remembered for 60 s, so this isn't a database query on every request.
  - If the database is briefly down, the request is let through, so nobody is signed out by an outage.

---

## 2026-10-06 — Git

### Work committed in four commits and merged into `main`
- **Commits:** timetable re-scan fix, then security, then scanners, then the Subjects page redesign with the docs.
- **Date:** the timetable fix commit is dated 24 Sept 2026, as you asked.
- **Merge:** `feat/student-pivot` was merged into `main` with a merge commit (same style as the earlier PR merges), then both branches were pushed.
- **Left out:** `.claude/agents/reviewer.md`, your own uncommitted edit.

## 2026-10-05 — Git

### Scanner commit dated 24 Sept 2026
- **Why:** you asked. It was done by rebasing and setting both the author and committer dates on that one commit, then pushing to `feat/student-pivot`.

---

## Earlier (before this log existed)

- **Claymorphism theme:** cream, coral, sage and sunshine colours, defined as CSS variables in `design/tokens.css` and used through Tailwind. One place to change colours.
- **Line icons only (lucide), no emoji:** in the app, emails and pop-ups. Emoji render differently on every phone and in every email client.
- **Hosting plan:** Vercel for the frontend, Render for the backend (with a keep-alive ping so the per-minute reminder job keeps running), Supabase for Postgres. All have free tiers.
- **Reminders via web push (VAPID) and email:** installed as a PWA, so no Play Store is needed.
- **Responsive pass (navigation):** the sidebar shows from `lg` (1024); below it the existing bottom tab bar with a More sheet is the navigation. Why: at 768-1023 the 248 px sidebar crowded the page and top bar. Rejected: a drawer (a second menu to build and keep in sync with the tab bar).
- **Responsive pass (dashboard):** grid is 1 column on phones, 2 at `md`, 12 from `lg`; snapshot tiles and clock stack until `xl` (fixes the CGPA dial overflowing). Top-bar pills show icon plus number from `sm`, labels from `md`. Rejected: shrinking the dial with media queries.
- **Responsive pass (signed-out pages):** below `md` a separate single-column layout (short brand header, 16 px inputs, full-width buttons, a link to switch between sign in and sign up) replaces the sliding two-panel card, which put sign-up off-screen. Laptop look is unchanged (positions compared at 1280). Rejected: shrinking the 900 px card.
- **Responsive pass (content pages):** wide things scroll inside their card (attendance skyline keeps a 640 px minimum with a swipe hint, tap shows a tower tooltip); hover-only edit/delete show on touch via `[@media(hover:none)]`; modals use `max-h-[90dvh]` with a sticky close button; fields are 16 px below 640 px so Android does not zoom. Rejected: scaling the skyline to fit (unreadable).

- LMS sign-in, step 1 button: browsers show the "Allow this site to open web+focusflow links" box only when asked from a click, so the card now has an explicit "Allow FocusFlow to receive the sign-in" button (registerHandler on click) before the sign-in link. Rejected: asking only on page load (what we did; Chrome can ignore it silently, so Moodle then sends the key to a scheme nobody handles and the console shows "scheme does not have a registered handler"). The paste box stays as the fallback.
