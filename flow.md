# How FocusFlow runs

How execution moves through the code: entry points, order, and which part calls which.
Update this file with every change.

---

## 1. Frontend (React, Create React App) — `frontend/`

### Entry point
`frontend/src/index.js`
1. Loads `index.css` and `i18n` (the app's shared words, English only; it also forgets a language saved by the old selector).
2. Renders `<App />`.
3. Calls `registerServiceWorker()` (`features/notifications/push.js`). This enables reminder pop-ups and installing the app on a phone.

### `App.js` — providers, outer to inner
Before React starts, the inline script in `public/index.html` paints the cached colour theme (see "Colour theme").
`ThemeProvider` → splash → `PreferencesProvider` (with `ThemeApplier` inside: font + colours, preview first) → `UserProvider` (login state) → `AppProvider` (shared data) → `ToastProvider` → `Routes`

### Routes
- **Sign-in screens:** `/login`, `/signup`, `/verify`, `/forgot-password`, `/reset-password-verify`, `/reset-password`.
  - `Pages/Authpage.js` is the layout. It renders the form from `components/auth/*` through `<Outlet />`.
- **App screens (need login):** `/dashboard` (`Pages/Home.js`), `/subjects`, `/subjects/:id`, `/grades`, `/exams`, `/projects` (assignments board), `/routine`, `/attendance`, `/flashcards`, `/notes`, `/goals`, `/habits`, `/time`, `/budget`, `/settings`.
- Pages are loaded on demand with `React.lazy`.
- **v1 feature flags** (`config/featureFlags.js`, both sides): `/notes`, `/goals`, `/time` and `/budget` are wrapped in `<FeatureRoute feature="...">` (`components/common/FeatureRoute.js`). A disabled feature's route redirects to `/dashboard` instead of rendering the page — see "Feature flags" below.
- **Any other address** (`*`) shows `components/common/ErrorBoundaryRoute.js`, the 404 page, built on `components/errors/ErrorScreen.js`. It uses only `useLocation`/`useNavigate`, because `useRouteError` needs a data router and the app uses `<BrowserRouter>`.

### Daily Routine (10 Dec 2026)
- `Pages/DailyRoutine.js` loads the routines (`routineAPI.getAll`) and copies them into `AppContext` (`setTimetable`) so the navbar and dashboard agree. A day's folder, timeline and consistency all read the same `getDayTasks(day)`; "next" comes from `nextUp` and the weeks from the last 8 dates of that weekday.
- Add: `AddRoutinePopup` → `routineAPI.create({ activity, time, repeatOn, dayColors })` → the new routine is added and sorted by time. Edit: `EditRoutinePopup` → `routineAPI.update(id, ...)` → reload. Delete (from Edit or a card): `DeleteRoutinePopup` → `handleDeleteRoutine(id, mode)`: `deleteAll` for the whole week, `delete` for every day, or `update` with the days that stay. The pop-ups share `components/routine/RoutinePopup.js`; their rules are in `features/routine/routinePlan.js`.

### Deep Flow (10 Dec 2026)
- `Pages/FocusModePage.js` loads the sessions (`focusAPI.getSessions`) and the subject names (`subjectAPI.getAll`, for the chips) with `Promise.allSettled`. The clock (hours, minutes, seconds, isActive) and the run around it (`useFocusRun`: task, start, length) live in `AppContext`, which ticks the clock. The page starts and pauses the run; stopping early calls `endFocusSession(false)`; when the clock reaches zero, `useFocusRun` calls `endFocusSession(true)` itself, on any page. Either way the session is saved (`focusAPI.createSession`) and exposed as `savedFocus`, which Deep Flow adds to its roadmap.
- The four folders, the week bars and the roadmap groups come from `features/focus/focusStats.js` (`focusStats`, `lastSevenDays`, `groupByDay`, `sessionProgress`). The daily goal is `focusGoalMinutes` from `usePreferences()` (`setFocusGoal`), saved and synced like every preference.

### Subject page (folder cards, 9 Dec 2026)
- `Pages/SubjectHubPage.js` loads the subject (`subjectAPI.get`) and calls each section's hook once: `useSubjectAttendance` (`features/subjects/`, `GET/POST/DELETE /api/subject-attendance/...`), `useKanban`, `useGrades`, `useExams`, `useDecks`. The results feed the four at-a-glance folders and are passed as props to `AttendancePanel` (`attendance`), `AssignmentsPanel` (`kanban`), `GradesPanel` (`gradesData`), `ExamsPanel` (`examsData`) and `FlashcardsPanel` (`decksData`); an action in a panel refreshes the page's copy, so the header updates too.
- Next class, beads, the week strip, class length and the subject's folder colours come from `features/subjects/subjectHub.js`.

### Dashboard (folder cards, 9 Dec 2026)
- `Pages/Home.js` reads `todaysClasses`, `attendanceSummary`, `timetable` (routines) and `tasks` (assignments) from `AppContext`, and fetches CGPA (`gradeAPI.getGpa`) and exams (`examAPI.getAll`) itself with `Promise.allSettled`, so one failing never blanks the other.
- `todaysClasses` comes from `GET /api/dashboard/complete` (`dashboardController.getCompleteDashboard`), now with `subjectId`, `code` and `creditHours` per class.
- Cards, all in `components/dashboard/folder/`: `StatFolders.js` (Attendance cycles `attendanceCycle(summary.subjects)` every 5 s and turns `danger` for an at-risk subject; Today's class cycles `dayProgress(...).upcoming`; CGPA), `ClassFolderList.js` (per class: `attendanceFor`, `toneFor`, `creditDots`), `RoutineRing.js` (`routineItems` → `ringSlices` → `routineTimeline`), `RailCards.js` (`upcomingExams`, `openAssignments`). Every rule is in `features/dashboard/folderData.js`.
- `MascotFolder.js` reads and writes the mascot through `usePreferences()` (`profile.mascot`, `profile.avatarUrl`) and is shown by `components/layout/Sidebar.js` (expanded, `lg` and up) and by `Home.js` below `lg`.

### Feature flags (v1)
- `config/featureFlags.js` exists twice, frontend and backend, each exporting the same `DISABLED_FEATURES` set (currently `notes`, `goals`, `timetrack`, `finance`). It is a plain source-level list — nothing in the running app (storage, a context value, a query param) can change it; only editing both files and redeploying can.
- **Nav:** `components/layout/navItems.js` filters the shared `NAV_ITEMS` array before `Sidebar` and `MobileTabBar` ever see it, so a disabled feature's link exists nowhere to click.
- **Dashboard widgets:** `dashboard/registry.js` filters `WIDGETS` itself, so `WidgetManager` (the on/off switches) and `DashboardGrid` (`WIDGET_BY_ID[id]`) both lose the entry — a saved dashboard that still has an old `enabled.notes = true` from before the flag renders nothing for it, rather than erroring.
- **Routes:** the four pages are wrapped in `<FeatureRoute feature="...">` (`components/common/FeatureRoute.js`), which redirects to `/dashboard` for a disabled feature instead of rendering the page — so a typed or bookmarked URL does not work either.
- **Backend:** `middleware/featureFlag.js` (`requireFeature(id)`) sits in front of `/api/notes`, `/api/goals`, `/api/budget` and `/api/study-hours` in `server.js`, ahead of auth and the controller, and 404s a disabled route the same way `requireCronSecret` already does for a secret-less cron route. This is what actually stops a direct API call (devtools, curl) from reading or writing anything — the UI changes above are just where a real visitor sees it.

### Loading
- Switching pages: `Suspense` → `PageLoader` (the logo, "Loading page…").
- Inside a page: `PageLoading` / `PanelLoading` (`components/common/LoadingSpinner.js`). Pages wrap the hook's `loading` in `useFirstLoad()`, so the logo shows only on the first load.
- The loader's two lines are the coral PNGs while the brand is the default coral. On any other brand each line is a `ThemedMark` painted in `rgb(var(--brand))`, inside a `.ff-loader-line` wrapper that carries the wipe mask.

### Errors and lost connection
- **App crash:** `ErrorBoundary` → `components/errors/CrashScreen.js` (500, or "FocusFlow was updated" for a failed page chunk).
- **No answer from the API:** `authFetch` in `services/api.js` dispatches `SERVER_TROUBLE_EVENT`. `components/errors/ConnectionGate.js` (mounted last in `App.js`, above everything) calls `pingServer()`, which checks `/api/health`:
  - If the check fails, it shows the 503 page and retries every 15 s.
  - When the server answers again, it reloads.
- **Device offline:** the browser's `offline` event → the gate's offline page. The `online` event → check → reload.
- **App can't load at all:** `public/sw.js` handles failed page loads (`navigate` requests) by serving the cached `public/offline.html` (cache `ff-offline-v4`, named after `THEME_CACHE_VERSION`, with the app icon and the FocusFlow mark). The page carries its own copy of the `ff-theme-boot` script, so it opens in the colours in `focusflow:theme.colors`; with a non-default brand a second small script adds `ff-themed`, which swaps the icon for a brand tile.
- `ErrorScreen` (404, 500, 503, offline) reads `useActiveTheme()`; outside the provider that is the colours this browser remembers (see Colour theme).

### Colour theme
1. A component calls `useAppTheme()` (`preferences/useAppTheme.js`): `theme`, `setTheme`, `resetTheme`, `previewTheme`.
2. `PreferencesProvider` holds `state.theme` (saved, part of the v3 preferences) and `themePreview` (not saved).
   - `setTheme(next)` cleans it with `sanitizeTheme`, ends any preview and saves; it returns `false` for an invalid theme.
   - `previewTheme(next)` shows colours without saving; `previewTheme(null)` ends the preview. **The editor must call `previewTheme(null)` when it closes without saving.**
3. `ThemeApplier` runs `useApplyColorTheme()`. In a layout effect it calls `deriveTokens(themePreview || shownTheme)` (`design/theme/deriveTokens.js`), then `applyTheme` (every token inline on `<html>`, `color-scheme`, the `theme-color` meta).
4. The theme on screen (not a preview) is also written to `focusflow:theme.colors` by `writeThemeCache(shownTheme, ...)`. The default palette removes that key. `shownTheme` comes from `pickShownTheme` (`design/theme/deviceTheme.js`): the account theme once `own` (signed in and `useServerSync` has loaded), otherwise the device theme, otherwise the saved one. While `own`, an effect writes the account theme to `focusflow:theme.device` (removed when it is the default).
5. Next page load: the inline script in `public/index.html` (and the same one in `public/offline.html`) reads the cache and sets the same tokens before the first paint (the splash included). Only caches of the current version (5) are used; older ones are ignored.
6. Sync: the theme is a field of the preferences document, so `useServerSync` sends it to `USER_PREFERENCES` with everything else. `backend/utils/preferences.js` checks its shape (only `#RRGGBB` colours). `savePreferences` refuses (409) a save with a lower `schemaVersion` than the stored one, so an out-of-date tab cannot overwrite a newer document.
7. Sign-out (or a 401): `useServerSync` resets preferences to default (`loaded` goes false), and `PreferencesProvider` drops any preview and sets `signedIn` false on the same event. `own` is false, so `shownTheme` is the device theme: the sign-in page keeps the last student's colours, and `theme.device` and the cache are kept. Another account loading replaces the device theme; saving Reset removes it.
8. Charts and the dashboard clock call `useChartColors()` (`components/charts/chartColors.js`). It reads the active theme from context through `useActiveTheme()` (`preferences/useActiveTheme.js`: the preview if one is open, else `shownTheme`, cleaned), so they re-render on every preview and save. Outside a provider `useActiveTheme()` returns `initialShownTheme()` (device theme, else the saved preferences' theme, else none), and `chartColors()` reads `<html>` (`tokenHex`). The budget pucks and home cubes call `useCategoryColors()` (`components/charts/categoryColors.js`: the normal six colours, or brand, accent and a spread-out list on a custom theme).
9. The logo marks: `components/layout/Logo.js` and the navbar read `useActiveTheme()`. With no logo colour they render the PNG as it is. With one, `ThemedMark` paints the same shape in `rgb(var(--logo))` with a CSS mask. The loader paints in `rgb(var(--brand))` only when the brand is not the default coral (see Loading).
10. The sign-in and onboarding illustrations call `useThemedLottie()` (`design/theme/lottieTint.js`), which turns only their blue, purple and cyan decoration by the brand's hue shift.

### Settings page — `Pages/SettingsPage.js`
1. The header card shows the student's mascot (`components/common/Mascot.js`). "Choose mascot" opens `MascotPicker`, which saves through `updateProfile`.
2. Six cards follow: Profile, Reminders, University LMS, Appearance, Dashboard and workspaces, and Privacy and cookies.
3. A card click sets `?open=<id>` in the address (`useSearchParams`).
4. The page reads `?open=`. If it names a card, one `Modal` opens with that card's controls.
   - The modal uses `trapFocus` and `fullHeightOnMobile`.
   - The controls are `RemindersSettings`, `FontSelector`, `WidgetManager` with `DashboardSwitcher`, `LmsConnectCard`, `components/consent/CookieChoice.js`, or the profile form.
5. Escape, the close button or the back button removes `?open=`, and the pop-up closes.

### Keyboard in pop-ups
- `Modal` with `trapFocus` moves focus in, wraps Tab, and gives focus back to the opener on close (Settings cards, Design Studio, `MascotPicker`).
- A menu or list inside a pop-up (`DashboardSwitcher`) handles Escape itself and calls `stopPropagation()`, so Escape closes the menu first and only a second Escape closes the pop-up.

### Focus ring colour
`deriveTokens()` puts `--ring` in the token set (the brand colour on the default; for other themes the brand colour walked lighter or darker until it is 3:1 on the card and the page). Components use `focus-visible:ring-focus-ring` (or `outline-focus-ring`). `design/focusRing.test.js` fails if a file goes back to a brand-coloured focus ring.

### Text on tinted badges
`Badge` and `StatCard` put `text-<tone>-ink` on `bg-<tone>/NN`. `deriveTokens()` outputs `--success-ink`, `--info-ink`, `--focus-ink`, `--brand-ink`, `--muted-ink` (and `--warn-ink`): equal to today's colours on the default; on other themes the guard walks each until it is 4.5:1 on the card and on its own tint (`WASHES`). `design/statusText.test.js` fails if a badge goes back to plain tone text.
Solid status fills (delete pop-up, danger `Button`, the done tick) take `text-on-focus` / `text-on-warn` / `text-on-success`: today's white or dark ink on the default, white or near-black (whichever reaches 4.5:1; 3:1 for the tick) on other themes.

### Design Studio — `components/studio/DesignStudio.js`
1. Appearance has a "Design your dashboard" button. It sets `?open=studio` with `replace`, so the Appearance entry becomes the Studio entry. A link to `?open=studio` opens it too. `SettingsPage` always renders `<DesignStudio open={...} />`, so it can see the Back button.
2. On open the Studio copies the saved theme into a draft (`studioReducer`: `draft` and an undo list of up to 20).
3. Every change (a palette, a swatch, a hex code, the colour input, Auto, Undo, Reset) goes through `withPalette` / `withRole` into the draft. Colour-input drags are limited to one change per animation frame and merge into one undo step until blur.
4. `previewTheme(draft)` runs after each change, so the whole app (and the small preview card) shows the draft. `useDeferredValue` feeds `deriveTokens` and `readabilityNotes`, which write the Readability check and decide if Save is on.
5. Save: re-checks the live draft, calls `setTheme(draft)` (which saves, caches, syncs and ends the preview), shows the toast and closes.
6. Cancel and Discard: `previewTheme(null)` and close. Escape, the X or the backdrop with unsaved changes show the question inside the dialog (Save and close / Discard changes / Keep editing); with none, they close.
7. Back with unsaved changes: the address no longer says `studio`, the Studio sees it did not close itself, calls `onReopen()` (Settings pushes `?open=studio` again) and shows the question. Closing the tab with unsaved changes gets the browser's own prompt (`beforeunload`).
8. Whenever it closes or unmounts, `previewTheme(null)` runs, so a preview cannot get stuck.

### Dashboard profile card — `components/dashboard/ProfileCard.js`
- `Home.js` renders it with the name, streak, done count and focus count. It reads `profile` from preferences itself.
- **Photo:** if `profile.avatarUrl` is set, the photo fills the card.
- **Mascot:** if `profile.mascot` is set instead, a sage backdrop fills the card, and the mascot is sized from it with CSS container units.
- **Neither:** the initial and "Pick a mascot".
- "Change mascot" opens `MascotPicker`. A mascot pick saves `{ mascot, avatarUrl: null }`. "Add a picture of yourself" runs the file through `fileToAvatar` (square crop, 256 px JPEG) and saves `{ avatarUrl, mascot: null }`; a bad file shows a message and nothing changes. The same pop-up is used by Settings and the header menu.

### Talking to the backend — `services/api.js`
1. Every page calls a helper such as `subjectAPI.getAll()` or `examAPI.create()`.
2. The helper calls `authFetch()`.
3. `authFetch()` adds the `X-Requested-With: FocusFlow` header and calls `fetch('/api/...')` on the app's own address (Vercel passes `/api` on to the server; the dev server does the same). The sign-in is the HttpOnly cookie `ff_session`, which the browser attaches by itself, so no script reads it and nothing is kept in `localStorage` but a "signed in" marker. `REACT_APP_API_URL` must stay unset.
4. `handleResponse()` checks the reply:
   - Not OK: it throws the server's `error` message.
   - **401 with `USER_NOT_FOUND`, `TOKEN_EXPIRED` or `INVALID_TOKEN`:** it clears the saved login (`clearAllUserData`) and goes to `/login`.

---

## 2. Backend (Node + Express) — `backend/`

### Entry point
`backend/server.js`

### Order on start-up
1. `dotenv` loads `.env`.
2. Required environment variables are checked. The server exits if any are missing.
3. Middleware runs in this order:
   1. CORS
   2. `helmet` (security headers)
   3. `compression`
   4. `trust proxy`
   5. Rate limiters (`middleware/rateLimiters.js`)
   6. JSON body parser
   7. Request timeout
   8. Request log
4. Routes are mounted: `/api/auth`, `/api/subjects`, `/api/exams`, `/api/grades`, `/api/assignments`, `/api/notify`, and the rest.
5. `startServer()`:
   - `config/database.js` → `initialize()` creates the Postgres (Supabase) pool.
   - `startNotificationScheduler()` (`services/notificationScheduler.js`) starts the per-minute reminder job.
   - `app.listen(PORT)`.

### Staying signed in
1. Signing in (or verifying a new account's email, or Google) makes the server set the `ff_session` cookie (HttpOnly, Secure, SameSite=Lax, 20 days). The page keeps only the marker `focus_signedin` (`setToken('session')` in `services/api.js`).
2. Every call goes to `/api` on the app's own address: `vercel.json` passes it to Render in production, and `package.json` "proxy" passes it to port 5555 in development. `authFetch` sends the cookie (`credentials: 'include'`) and `X-Requested-With: FocusFlow`.
3. `middleware/auth.js` reads the cookie (or the old Authorization header and upgrades it to a cookie), refuses changes that lack the header (`CSRF`), and re-sets the cookie when the login is more than a day old.
4. Signing out: `authAPI.logout()` asks the server to clear the cookie and clears the marker. A dead cookie is cleared by the server.
5. `GuestOnly` (`components/auth/GuestOnly.js`) wraps "/", "/login" and "/signup": if you're signed in it goes to `/dashboard`.

### Cookie choice
- `CookieBanner` (mounted in `App.js`) asks on the first visit and stores the choice in `features/consent/consent.js`.
- Google's sign-in script is added by `features/consent/googleSignIn.js` only after "Accept all", or when the Google button is pressed and the student agrees. `/privacy` (`Pages/PrivacyPage.js`) explains everything. The choice can be changed there and in Settings → Privacy and cookies, both through `components/consent/CookieChoice.js`.

### Preferences on the account
- `PreferencesProvider` calls `useServerSync` (`preferences/useServerSync.js`). On sign-in (the `ff:auth` event from `setToken`) it loads `GET /api/preferences`; the account's copy wins, and if there is none this browser's copy is uploaded. When the tab comes back into view and nothing is unsaved, it loads the account again (the phone app may have changed it).
- Edits are saved with `PUT /api/preferences` after 1.5 s (or when the tab is hidden). Signing out wipes the browser's copy.
- Backend: `routes/preferencesRoutes.js` → `controllers/preferencesController.js` → table `USER_PREFERENCES` (`utils/preferences.js` checks the document).

### Welcome set-up (onboarding)
- Sign-up → email code → `VerifyForm` calls `markNeedsOnboarding()` → `/onboarding`.
- First-ever Google sign-in: the server replies `isNewUser`, and the app does the same.
- `RequireOnboarding` sends you to `/onboarding` only while that flag is on. `OnboardingPage` clears it when you finish. Signing in never sets it.

### One request, start to finish
1. Browser request.
2. CORS (`middleware/cors.js`): in production only `APP_URL` and `ALLOWED_ORIGINS` are let through.
3. Rate limiter.
4. `routes/<x>Routes.js`.
5. `middleware/auth.js`:
   - Verifies the JWT.
   - Checks the user still exists (remembered for 60 s).
   - Sets `req.user`.
6. `controllers/<x>Controller.js`.
7. `getConnection()` → SQL `execute()` → `connection.close()`.
8. JSON reply.

### Reminders
1. `notificationScheduler.js`, every minute.
2. `utils/reminders.js` decides what is due (class, exam, attendance question, morning digest, evening check-in).
3. `services/notifyChannels.js` sends it:
   - web push
   - email through `emailService.js` → `emailQueueService.js`, using the templates in `emailTemplates.js`

#### Days with no classes (holidays, paper periods)
`notificationScheduler.loadUserData` also loads the `CALENDAR_OVERRIDES` rows covering today or tomorrow (a missing table — the migration not run — is caught and read as "no overrides", so reminders carry on as before). `computeDue` asks `overrideFor(overrides, date)` for the one covering today, if any:
- `holiday` / `no_class`: no class reminders and no attendance questions, and the morning digest names the day instead of listing classes.
Which classes actually run on a date is `classesOn(classes, {date, weekday, moves})` in `utils/reminders.js`: the weekday's timetable, minus the classes a teacher moved off that date, plus the ones moved onto it (`CLASS_MOVES`, loaded by `loadUserData`), at whatever times the move gave. `clashesIn()` then reports any that overlap, which the morning email names. `POST /api/class-moves` answers with the clashes a move causes on its new date.

- `substitute_day`: the opposite of a day off. `classDay` becomes the weekday in `follows_weekday`, so that date's class reminders and attendance questions are the ones from the weekday whose timetable moved, at their usual times, keyed by the real date.
- `exam_period`: no class reminders and no per-class attendance question either, but every exam that day with a subject gets `att:exam:<examId>:<date>`, "Did you sit [paper]?", which carries the same `kind: 'attendance'` and the same data as a class question — so the answer token, the answer page, the `SUBJECT_ATTENDANCE` write and the report email are all the existing ones.

`POST /api/calendar-overrides/import-holidays` reads a public iCalendar feed through `services/holidayFeed.js` (three known URL shapes tried in turn, `HOLIDAY_FEED_URL` overrides them) and adds the official holidays of a year, skipping every date already covered.

A row is written from three places, all through `calendarOverrideController.insertOverride`: `POST /api/calendar-overrides` (the "Days with no classes" card on the Attendance page, `components/attendance/DaysOffPanel.js` → `calendarOverrideAPI`), and the evening check-in's answer page, which has no login.

#### The evening check-in
`computeDue` adds `checkin:<tomorrow>` at `checkin_time` (default 21:00) only when `checkin_enabled` is on, tomorrow has classes on the timetable, and no override already covers tomorrow. `withAnswerLink` gives it the `day` token; its `extra` action is an email-only button that opens the page with no answer picked (the phone's one-tap button is "Normal classes" alone, because a holiday needs dates and a name). `GET /api/notify/answer` with `p === 'day'` draws the question; `POST` either stores nothing (`a=normal`) or calls `insertOverride` (`a=mark`, with `kind`, `from`, `to`, `label`).

#### Reminder emails
`deliver` → `loadUserTheme(connection, user.userId)` (`emailTheme.js`: reads `USER_PREFERENCES`, null on any problem) → `buildReminderEmail(n, appUrl, theme)` (`notifyChannels.js`; falls back to the default look if the template throws) → `reminderEmail` → `emailPalette(theme)` (`emailTheme.js`, using the generated engine copy in `services/theme/`; the default or an invalid theme gives `DEFAULT_PALETTE`; others are derived and made readable) → templates in `emailTemplates.js` (colours only from the palette) → `iconAttachment` (`emailIcons.js`: the existing file for a ready-made colour, a tinted buffer for another, the nearest ready-made file if tinting fails). Sign-up and reset code emails stay in the default look.

#### Answer pages (opened from a reminder)
`GET /api/notify/answer` → `readToken` (bad or expired: default look, no database) → `lookOf(p.u)` (opens a connection with one try (`getConnection(1, 0)`) only to read the theme via `loadUserTheme`, waits at most 1.5 s for it, closes it in `finally` even if it arrives late, default look on any problem or delay) → `page()` with CSS from `pageCss(palette)` and icons from `iconSet('web', palette)`. `POST` saves the answer first, then `lookOn(connection, p.u)` reads the theme for the confirmation or error page (not after a database error). Both use the default look when anything fails.

#### Pictures in the chosen colour
`themeCode(theme)` (`design/theme/theme.js`) turns the colours into a short code. `GET /api/brand/<name>.png?t=<code>` and `/api/brand/manifest.json?t=<code>` (`routes/brandRoutes.js`, no sign-in) → `services/brandArt.js` paints the masks in `assets/brand` → cached for a week. Used by web push (`notifyChannels.js` puts the addresses in the message; `sw.js` accepts only `/api/brand/`), the email logo, and `brandIcons.js`, which points the page's icon and manifest there. On the normal coral the ready-made files are used.

### Reminders on a free, sleeping server (10 Oct 2026)
1. **Trigger:** the in-process `node-cron` (every minute while awake), a pass 20 s after boot, or the monitor calling `GET /api/cron/tick?key=...` every 5 minutes (`routes/cronRoutes.js` → `middleware/cronSecret.js` → `cronLimiter` → `runGuardedTick`).
2. `runGuardedTick` skips if a pass is already running, else `runTick`: for each verified user, `computeDue` (window runs from the target time to the event start) → claim in `NOTIFICATION_LOG` → send on push / email / WhatsApp → `judge()` decides: any channel worked = keep the claim; all failed = `release()` so the next pass retries, up to `MAX_ATTEMPTS`. `saveResult` stores the outcome.
3. `schedulerStatus.recordTick` writes the heartbeat row (`SCHEDULER_STATUS`).
4. **Email path:** `notifyChannels.sendEmail` → `emailQueueService.addEmail(..., { wait: true })` → provider from `getProvider()` (`smtp`, `gmail-api`, `apps-script`) → result goes back as `{ ok, permanent, message }` and `recordEmail` updates the status row.
5. **Sign-up codes:** `authController` → `sendCodeEmail` (waits up to 14 s, no queue retry) → `emailSent.ok` false gives the honest "couldn't send" reply.
6. **Settings → Reminders → "Is it working?":** `ReminderStatus.js` → `notifyAPI.getStatus` → `GET /api/notify/status` → `readStatus` + `describeProvider` + the user's push devices → `summarise`. The button `POST /api/notify/test { kind: "email" }` sends a real test email and reports the true result.

### Staying signed in (10 Oct 2026)
`authFetch` → `authFetchOnce`. On 401 with code `NO_TOKEN` it asks `/auth/me` (`sessionStillValid`) before doing anything; only a definitive failure clears the signed-in marker, calls `rememberReason(code)` (`signOutReason.js`) and goes to login, where `LoginForm` shows the remembered reason once. Server side, `middleware/auth.js` `logAuthFailure` writes the 401 line.

### Timetable scan (17 Oct 2026)
1. `ScanImportModal` → for the timetable kind only `ocrPage(file, onProgress, true)` runs two readings: sparse (PSM 11) → `words`, block (PSM 6) → `text` and `plainWords` (`wordsFromOcr` flattens Tesseract's blocks > paragraphs > lines > words).
2. `rebuildRows(words, plainWords)` (`tableLayout.js`): header band (two lines allowed) → column boundaries → row anchors (section number / course code) → each word to its row and column → tab-separated rows. If it returns `null` or yields no course, the plain `text` is used.
3. `parseTimetable` → `assignColors` → `reconcile` against the saved subjects (new / changed / same; a blank or "TBA" scan never overwrites a saved value).
4. On save, `TimetableImportModal` calls `useApp().refreshSubjectData()` (dashboard card and attendance graph), then the page's own refresh.
5. Adding, editing, deleting or restoring a subject by hand on `SubjectsPage` does the same: after the change it calls `refreshSubjectData()`.

### Subjects page (18 Oct 2026)
0. `SubjectsPage` reads the student's view with `useSubjectsView()` (preference `subjectsView`, default 'cube'; synced to the account); the header `ViewSwitch` changes it. 'table' renders the original `PeriodicTable` (cycling large element, chips) with the page mascot and buttons in the header and `WeekTimeline` beside it; 'cube' renders the hero below.
1. Cube view: `SubjectsPage` → `useSubjects()` → `useSubjectStats(subjects)` (attendance) → `MascotCorner` (left, near the top), `RubikCube` (centre, buttons under it), `WeekTimeline` with the small `ViewSwitch` under it (right). `RubikCube` gives each face one subject (`faceTiles`, centre = code and name, 8 info blocks), tumbles in one rAF loop, swaps the next subject onto faces turned away (`cubeMotion`), runs a scramble-and-solve show with `applyMove`/`solveSequence`, rotates on drag, and calls `onOpen` from a centre block. Table view: `PeriodicTable` with `WeekBeads` and the switch on the right, the mascot under the title and the buttons after the grid.
2. Add, edit, delete or restore a subject, or a timetable import: the page's own refresh, then `refreshSubjectData()` for the dashboard. The table and week graph re-render from the new list.
3. "Progress graph" button → `/subjects/progress` → `SubjectProgressPage`: `useSubjects()` → `useSubjectStats(subjects)` (loads `GET /subject-attendance/overview` and `GET /grades` together, each may fail on its own) → `buildStats` → `AtomChart`. The page owns mode, metric (remembered in `localStorage`) and the selected subject.

### Attendance skyline hover (24 Oct 2026)
`AttendanceSkylinePage` loads `subjectAttendanceAPI.getAllForUser()` (`GET /subject-attendance/all`, each day now carries `classes`). The cell's `classes` go into the hover state; the tooltip lists each class with `classStatus(status)`.

---

### University LMS sync (31 Oct 2026)
0. Settings > University LMS (`features/lms/LmsConnectCard.js`) reads `GET /api/lms/status`. It shows "not switched on" unless the server has `LMS_TOKEN_KEY` and the tables.
1. The card registers `web+focusflow` with the browser (`registerHandler`). "Sign in with the LMS" goes to the university's Moodle launch address with `urlscheme=web+focusflow` (Moodle only accepts letters, numbers and . + -). After the Microsoft sign-in Moodle redirects to `web+focusflow://token=<key>`, the browser opens `/settings?open=lms&lmskey=<that link>`, and the card reads the key (`keyFromAddress`), wipes it (`history.replaceState`), and calls `POST /api/lms/connect`. Fallback: "Sign in the manual way" (`moodlemobile` scheme) plus a paste box.
2. `lmsController.connect` finds the 32-character key in the text (`utils/lms.js parseLaunchText`), checks it with Moodle (`core_webservice_get_site_info`), stores it encrypted in `LMS_CONNECTIONS`, and starts a first sync. It waits up to 15 s for the result; if the sync is still running it answers `syncing: true` and the card polls `GET /api/lms/status` (which reports `syncing`) every 3 s.
3. `services/lmsSync.js syncUser`: courses (`LMS_ITEM_MAP` remembers which LMS course is which subject) -> subjects and their class slot; assignments + submission status -> board cards; the calendar's attendance events for the semester -> `LMS_SESSIONS`. Only differences are written, so a quiet run writes nothing. A course or assignment the LMS refuses is skipped (`skipIfOnlyThisOne`), unless `siteInfo` is refused too, which means the key is dead.
4. It runs when the dashboard opens (`useLmsAutoSync`, once per browser session; the server skips if synced in the last 10 minutes), from "Sync now" (not more than once a minute), and every 20 minutes for connections that are due (`startLmsSync`, started next to the reminder scheduler).
5. `GET /api/subject-attendance/overview` adds `classesTotal`, `classesLeft`, `lastClassDate` per subject from `LMS_SESSIONS`; the attendance page shows them under each subject.
6. Disconnect (`DELETE /api/lms`) deletes the key, the remembered mapping, the sessions and the marks; subjects and cards stay.
7. Phase 2: the same calendar read (`calendarEvents`) also returns quizzes, which become Quiz rows in `EXAMS_DEADLINES` (remembered in `LMS_ITEM_MAP` as `quiz`). `syncGrades` reads each course's marks (`gradereport_user_get_grade_items`) into `LMS_GRADES` in one batched statement, only for changed marks. `GET /api/lms/grades` groups them by subject for the Grades page (`LmsGradesPanel`), read-only and never part of the CGPA.

### Subject page and repairs (31 Oct 2026)
- `SubjectHubPage`: slim tinted header (pencil and delete on hover) above two columns of tinted compact panels. The pencil goes to `/subjects?edit=<id>`; `SubjectsPage` reads that once on load, opens the edit form and clears the address.
- Every sync starts with `repairSubjects` (before it maps courses): it merges a sync-made copy into the student's own subject of the same name (`mergeSubject` moves the rows, then deletes the copy) or cleans the copy's escaped name and long code.

### LMS files, emails and attendance paste (31 Oct 2026)
- Sync (`syncFiles`) stores each assignment's attachment list in `LMS_FILES` (name, size, path on the LMS). `GET /api/assignments` adds `files: [{id, name, size}]` to a card; the board shows them (`AttachmentLinks`) as links to `/api/lms/file/<id>`, which the server answers by fetching the file from the LMS with the student's key (`lmsController.getFile`).
- Emails: `notificationScheduler.loadUserData` also loads `pending` (not submitted, not due today/tomorrow; only in the morning-email window) and `fresh` (LMS items added after connecting, last two days). `computeDue` turns `pending` into the "Not submitted yet" part of the digest and each `fresh` item into one `lmsnew:` message.
- Attendance paste: Settings > University LMS > Attendance from the LMS (`AttendanceImport`) posts the pasted text to `POST /api/lms/attendance` (`dryRun` first); `utils/lmsAttendance.js` reads it; new and changed days are written in one statement into `SUBJECT_ATTENDANCE`.
- Attendance in the Android app: `settings/lms-attendance.js` (first sign-in) and `features/LmsAttendance.js` (again on opening, out of sight) both show `LmsPage`, which runs `lmsReader.js` on the LMS; `lmsAttendance.js saveReading` joins courses of one subject and posts each to `POST /api/lms/attendance`.
- `GET /api/lms/courses` (`lmsController.getCourses`) tells the Android app which LMS course is which subject, so it can read each course's Attendance page and post the text to the same `POST /api/lms/attendance`.

## 3. Scanner flow (screenshot → saved data)

Used by Subjects, Daily Routine, Exams, Grades and Assignments.

1. The page opens `features/scanner/ScanImportModal.js` with a **kind**:
   - `kinds/subjects.js`
   - `kinds/exams.js`
   - `kinds/grades.js`
   - `kinds/assignments.js`
2. **Input:** a screenshot goes through `ocr.js` → `ocrImage()`:
   - Tesseract.js runs in the browser.
   - The image is scaled up about 2x and turned greyscale.
   - It returns the page text.
   - Pasted text skips OCR.
3. **Parse:** `kind.parse(text)` calls one parser:
   - `subjects/parseTimetable.js` → `parseTimetable()` (course rows, slots, TBA)
   - `scanner/parseDateSheet.js` → `scanDateSheet()` → `{ rows, unread }`
   - `scanner/parseMarks.js` → `scanMarks()` → `{ rows, unread }`
   - `scanner/parseAssignments.js` → `scanAssignments()` → `{ rows, unread }`
   - Shared helpers live in `scanner/textParse.js`: dates, time ranges, course codes, fuzzy text match.
4. **Compare:** `scanner/reconcile.js` → `reconcile(scanned, existing, { match, fields })`. Each row is marked `new`, `changed` (with its field differences) or `same`. Saved items the scan didn't mention are listed as unmatched.
   - If fewer than half of the scanned rows match, the modal asks whether to replace the old data.
5. **Review:** each row is editable, and the lines that couldn't be used are listed.
6. **Save:** the modal applies the changes in this order:
   1. `kind.create()` for new rows.
   2. `kind.update()` for changed rows (only the fields that changed).
   3. `kind.remove()` for removed items, only if everything else saved.
   - Each of these calls `services/api.js`.

---

## 4. Subjects page

`Pages/SubjectsPage.js`
1. `useSubjects()` loads the subjects.
2. `<WeekTimeline>` (`components/subjects/WeekTimeline.js`) sits in the top band, right:
   - `weekDays`, `timeRange`, `pillGeometry` and `layoutDay` turn the subjects into one pill per class on a thin track per day; overlaps share lanes of the same track height.
   - It uses `fmtRange` from `features/schedule/todayClasses.js` and `subjectPalette` from `components/subjects/subjectPalette.js`.
3. `<RubikCube>` (`components/subjects/RubikCube.js`, maths in `rubikModel.js`) shows the subjects on a 3D Rubik's cube.
   - Tapping a sticker solves the cube and opens `SubjectDetailCard`; its Open goes to `/subjects/:id` (`Pages/SubjectHubPage.js`).
   - Edit opens the subject form modal; Delete keeps the confirm.

---

## 5. Files changed in this work (5–6 Oct 2026)

| Area | Files |
|---|---|
| Timetable scan fix | `frontend/src/features/subjects/parseTimetable.js`, `features/scanner/kinds/subjects.js` |
| Scanners keep all data | `features/scanner/parseDateSheet.js`, `parseAssignments.js`, `parseMarks.js`, `textParse.js`, `kinds/exams.js`, `kinds/assignments.js`, `kinds/grades.js`, `ScanImportModal.js` |
| 12-hour times | `features/schedule/todayClasses.js` (`fmtRange`), `Pages/SubjectHubPage.js`, `Pages/ExamsPage.js` |
| Subjects page redesign | `components/subjects/SubjectTable.js` (new), `components/subjects/WeekBeads.js` (new), `Pages/SubjectsPage.js` |
| Sage touches | `Pages/Authpage.js`, `components/auth/*.js`, `components/ui/EmptyState.js`, `components/dashboard/widgets/WidgetShell.js` |
| Rate limiting | `backend/middleware/rateLimiters.js` (new), `backend/server.js` |
| Deleted-account sign-out | `backend/middleware/auth.js`, `frontend/src/services/api.js` |
| Dial-style round gauges | `components/ui/ProgressRing.js` (`ringLayout()` works out the radii; it's used by `StudentSnapshot.js`, `GoalCard.js`, `widgets/GoalsCard.js`, `widgets/ProgressRingCard.js`, `Pages/Home.js`, `GradesPage.js`, `GoalsPage.js`, `KanbanPage.js`) |
| Cube chart fills its card | `components/charts/ProgressCubeStack.js` (measures the card's spare height and turns it into gaps), `Pages/Home.js` (the card is a flex column) |
| Routine ticks by date | `features/routine/routineDays.js` (new), `components/routine/DonutChart.js`, `RoutineView.js`, `Pages/DailyRoutine.js`, `context/AppContext.js`, `layout/Navbar.js`, `dashboard/DailyTimetableCard.js`, `services/api.js`, `backend/controllers/routineController.js`, `backend/utils/helpers.js` |

### Ticking a routine slice
1. `DonutChart` → `onToggle(id, day)`. Days that haven't come yet are blocked.
2. `toggleComplete()` (in `DailyRoutine.js` or `RoutineView.js`) → `dateOfWeekday(day)` gives the local date in this week.
3. `routineAPI.complete(id, date)` → `POST /api/routines/:id/complete { date }`.
4. `completeRoutine` checks the date with `completionDate()`, then adds or removes that date's row in `ROUTINE_COMPLETIONS` and replies `{ completed }`.
5. The page applies `setDoneOn()` to its list and to `AppContext`. `routineToday()` then updates the navbar's done/total and the dashboard's Routine cube.
| Tests | `*.test.js` beside each file above, plus fixtures in `features/scanner/__fixtures__/` and `features/subjects/__fixtures__/` |

## Exams & Deadlines page (`Pages/ExamsPage.js`)
1. `useExams` loads the items (`/exams`); `groupExams()` buckets them into overdue / today / week / later / done.
2. The hero draws `DeadlineSkyline` and `NextUpFolder` (`nextUp()`, `countdownParts()`).
3. The view switch picks the folders (an `ExamItem` per item, ticks call `toggle`) or `ExamCalendar` (`monthWeeks()`; a click calls `openEdit`).

## Assignments page (`Pages/KanbanPage.js`)
1. `useKanban` loads the cards (`/assignments`); `cardsByColumn` orders each column.
2. The summary counts the columns and the overdue open tasks (`isOverdue`).
3. Each column is a `Folder`; its cards (filtered by the subject chips) sit in a list capped at `LIST_MAX`. `dueInfo()` picks each due chip.
4. Dragging: `onDragStart` remembers the card for the `DragOverlay`; `onDragEnd` asks `dropTarget()` where it lands and calls `moveCard` (PUT `/assignments/:id/move`).

## Subjects page (`Pages/SubjectsPage.js`)
1. `useSubjects` loads the subjects; `useSubjectStats` gives each one's attendance (`{ attended, total, pct }`).
2. `useSubjectsView` picks the view (saved in the preferences): `WeekFolders` or `PeriodicTable`.
3. `WeekFolders` calls `weekPlan(subjects, now)` (`features/subjects/weekPlan.js`) for each day's classes, free gaps, today and the class on now, and draws a `Folder` per day. Hover or focus on a class sets the pop-up; `popBeside()` places `SubjectPop` beside it; click navigates to `/subjects/:id`.
4. `PeriodicTable` draws a tile per subject and one opened in a `Folder` (pointed at, or each in turn); its buttons open, edit or delete.

## Dashboard attendance card (`components/dashboard/AttendanceHeatmap.js`)
1. Loads every attendance day (`/subject-attendance/all`).
2. `buildSkyline(byDate, year)` walks the year, picks the term weeks with `termWindow()`, and returns each day's tower faces (sorted back to front), the month and weekday labels, the viewBox, and the numbers (`computeStreaks()`).
3. The SVG scales into a box as tall as the old heatmap grid. Hovering a tower shows its day; clicking the chart or the link opens `/attendance`.

## Attendance page (`Pages/AttendanceSkylinePage.js`)
The days of the year, the cameras and the shapes come from `features/attendance/skylineYear.js`, shared with the Android app.
1. On load it fetches every attendance day (`/subject-attendance/all`), the per-subject overview, holidays/paper periods and exams.
2. The data pass walks the year week by week. It builds one entry per day (label, classes, days off), the stats, and per-week totals. `termWindow()` (`features/attendance/skylineRules.js`) picks the weeks to show in Term view and the weeks are shifted so the window starts at 0.
3. The geometry pass turns those days into isometric towers for the current camera (Isometric / Skyline / Top glide).
4. Hover shows the tooltip. A click or tap on a tower sets `selectedKey`; the Selected day folder reads that day, and `neighbourDay()` finds the previous and next class day for the arrows.
5. "Needs attention" lists overview subjects with `isAtRisk`, using `classesToRecover()`.
6. `DaysOffPanel` and `MovedClassesPanel` are folders; their + buttons toggle their own forms, Public holidays calls `importHolidays`.
7. `SubjectBreakdown` sorts the overview's subjects, draws each row's beads from `subjectBeads()`, and caps the list at `VISIBLE_SUBJECTS` rows. Hover or focus on a row sets `pop`; `popPlacement()` puts `SubjectPop` below the row (above it when there is no room) as a fixed card, so the scrolling list does not clip it. Scrolling the list closes it.

## Notifications page (`Pages/NotificationsPage.js`, `mobile/src/app/notifications.js`)
1. `runTick()` claims a due reminder, then `services/inbox.js` `keep()` saves it in `NOTIFICATIONS`, then it is delivered. A retry keeps the first row; rows older than 30 days are deleted.
2. Website: `InboxProvider` (in `Layout`) loads `GET /notify/inbox` for both the bell (`BellButton`) and the page. App: `Bell` and the page share `useData('/notify/inbox')`.
3. `inboxLogic.js` counts, filters by tab, groups by day and words the times, for both.
4. Opening a row or tapping its dot: `PUT /notify/inbox/read`. "Mark all read": `PUT /notify/inbox/read-all`. Both show at once and go back if the save fails.
5. Answering: `POST /notify/inbox/answer` finds the saved question, signs the same token the pop-up uses and hands it to `notifyController.answer`, which saves the answer and calls `saveAnswer()`. Answers from the pop-up or the email end in the same place.
6. At start, `server.js` calls `ensureTable()`, which creates `NOTIFICATIONS` if it is missing. Still no table (42P01): the list comes back with `ready: false` and the page says so.

## Responsive layout
`Layout` shows `Sidebar` from `lg` and `MobileTabBar` (with the More sheet) below it. Pages sit in one column on phones and widen at `md`/`lg`/`xl`. Signed-out pages render a phone-only header and switch link (`md:hidden`) and the sliding two-panel card from `md`. Modals cap at 90dvh and scroll inside. Wide charts scroll inside their card.

LMS sign-in card: step 1 button calls registerHandler (navigator.registerProtocolHandler) on a click, then the sign-in link goes to launch.php; if the browser still does not hand the key back, the paste box is used.

## Android app (`mobile/`, 26 Dec 2026)
1. **Start:** `src/app/_layout.js` loads the fonts, then `ThemeProvider` → `SessionProvider` → `ToastProvider` → the screens. `lib/session.js` reads who was signed in from the phone, shows the app at once, and asks `/auth/me` in the background. Only a definite "no" signs out. The first open while signed out goes to Welcome and a new account to `setup.js` (both sent there by `_layout.js`, because the router picks any open screen when a guard closes one), otherwise the four tabs in `(tabs)/`.
2. **Reading data:** a screen calls `useData(path)` or `useAll({...})` (`lib/data.js`). The copy saved on the phone shows first, the server's answer replaces it, and `Screen` shows loading, offline, error or empty from the same object. Requests go through `lib/api.js` (cookie, `X-Requested-With`, 70 second limit because the free server can be waking up).
3. **Saving:** `post`/`put`/`del`, then `afterChange()` (`lib/save.js`) reloads what is on screen and sets the reminders again. Forms use `lib/useForm.js` (draft, "Leave without saving?", newer values for untouched fields).
4. **Which classes run on a day:** `classesOnDate()` in `lib/study.js`, from the timetable, `/calendar-overrides` and `/class-moves`. The Week view shows the plain timetable.
5. **Reminders:** `syncReminders()` (`lib/notifications.js`) reads everything, `planReminders()` (`lib/reminders.js`) makes the list for 7 days, and the old ones are replaced. A tap goes to `handleResponse()`, which saves the answer and opens the right screen.
6. **Focus timer:** `lib/focusRun.js` keeps `{ run, waiting }` on the phone. `finishFocus()` moves the run to `waiting`, and `sendFocus()` posts it to `/focus/sessions`. Signing out sends it first; if the server ended the sign-in, it waits for the same person.
7. **Scanner:** `scan.js` → `lib/readPicture.js` → `modules/text-reader` (words and boxes) → `readWords()` (`features/scan/scan.js`: the web's `rebuildRows` and parsers) → `Review` (`compare()` with what is saved) → `saveAll()`, which deletes old items only after everything new is saved.
8. **Builds:** `.github/workflows/android.yml` makes the APK, `android-release.yml` puts the newest APK on the Releases page when a tag `app-v*` is pushed, `android-store.yml` makes the signed AAB, and the `mobile` job in `ci.yml` runs lint, tests and a bundle.
9. **Moving between pages:** the bottom bar (`(tabs)/_layout.js` → `navigateToTab`) and the sidebar (`LogoMenu` → `Sidebar` → `openPage()` in `lib/pages.js`). A tab page is gone back to; any other page replaces the one that was open above the tabs, so Back returns to a tab. The sidebar's list is `PAGES`, the website's ten pages; `/assignments` shows the same `features/plan/Assignments.js` as the Plan tab.
10. **First and later:** `useAll(paths, extra, later)` asks for `later` paths once the first ones have something to show. `d.late.x` (`loading`, `error`, `reload`) goes to `<Part of={d.late.x}>` (`ui/Status.js`), which shows grey shapes, the content, or "Tap to try again".
11. **Alarms:** `syncReminders()` also calls `setAlarms()` (`lib/alarms.js`) → `planAlarms()` makes the list for 7 days → `FocusAlarm.set()` (`modules/alarm`). In Kotlin, `Alarms` keeps the list and gives the next one to `setAlarmClock`; `AlarmReceiver` starts `RingService` (tone, vibration, 3 minutes at most) and `AlarmActivity` (the full screen). Stop or Snooze ends it and the following alarm is set. A second alarm that is due while one rings waits in `RingService`. The pages are `alarms/index.js`, `wake.js`, `background.js` and `sound.js`; a changed setting goes to the phone at once. Wake-up alarms go through `FocusAlarm.setWakes()` and repeat by themselves. An answer button opens `/answer?id=…&say=…` (`app/answer.js`), which saves it with `saveAnswer()`. Logging out clears everything.
    - **New LMS work:** `lib/lmsWatch.js` runs in the background about every 15 minutes (registered in `mobile/index.js`) and when the app opens → `GET /api/lms/new` (`services/lmsFresh.js`, the same query as the emails) → `ringNews()` rings once for what this phone has not seen.
    - **Opening screen:** `ui/Splash.js` lies over the first page until the sign-in is known and its animation is done or tapped away. One clock drives everything; `lib/keyframes.js` turns the design's CSS keyframes into its steps, and `FLO_LAYERS` in `ui/floArt.js` is Flo in parts.
12. **Home page:** `(tabs)/index.js` puts together `features/home/` (greeting, folders, skyline, cards) with the numbers from `lib/home.js`. `Folder` and `MixCard` (`ui/Folder.js`) are the cards; `Pairs` and `Grid2` (`ui/Screen.js`) put two beside each other at the same height. `<Screen logo>` shows the logo at the top of the page.
13. **Flashcards:** `flashcards/index.js` (decks) → `flashcards/[id].js` (cards) → `Study` → `POST /flashcards/cards/:id/review` for each answer. The server decides when a card comes back.
14. **Daily routine:** `routine.js` lists `activitiesOn(day)`, drawn as a ring (`features/routine/DayRing.js`); a tick posts `/routines/:id/complete` with that day's date. **Days off:** `DaysOffPanel` and `MovedPanel` (`features/attendance/DayPanels.js`, on the Attendance page and `days-off.js`) write `/calendar-overrides` and `/class-moves`, then the reminders are set again.
15. **University LMS:** `settings/lms.js` → `settings/lms-sign-in.js` (the LMS inside the app, `launch.php`) → Microsoft → the LMS opens `<any name>://token=...` → `mayOpen()` catches it and closes the page → `POST /lms/connect` → "LMS login successful" → `firstLook()` waits for the first sync and counts the courses. A key link from outside the app is dropped in `src/app/+native-intent.js`. `freshenLms()` runs when the app opens. Marks show at the end of Grades (`LmsMarks`).
16. **Pop-ups:** a form that is its own address (`deadline.js`, `assignment.js`, `subject/edit.js`, `settings/profile.js`) uses `FormScreen`, one opened inside a page uses `EditWindow`. Both draw `WindowBox` (`ui/EditWindow.js`).
17. **Subjects:** `(tabs)/subjects.js` shows `WeekFolders` or `SubjectTable` (the choice is `subjectsView` in the preferences). `subject/[id].js` puts together `AttendanceCard` and `SubjectCards`. Ticking an exam or assignment goes through `lib/tick.js`, which shows it first and puts it back if the server did not get it.
18. **Exams & Deadlines:** `(tabs)/plan.js` → `features/plan/Deadlines.js`: numbers, `ComingUp` (towers from the web's `deadlineSkyline`, the next one from `nextUp`), then folders by `groupExams` or `Month`.
19. **Timer page:** `focus.js` → `FocusDial` sets the length, `PurposeField` the purpose (`lib/focusPage.js`), `startFocus()` starts the run of point 6. The numbers, the week and the roadmap come from the web's `focusStats`.
20. **Attendance page:** `attendance/index.js` → `yearOfDays()` (the web's `skylineYear.js`) → `BigSkyline` draws the weeks in view. A tap finds its tower with `towerAt()` (`lib/towers.js`) and shows that day in the Selected day folder.
21. **Page actions:** `PageHead` takes `action` and `more` and draws them with `HeadActions` (the small link, and the menu under the three dots); pages with a `BackHeader` pass `ActionLink` or `HeadActions` as `right`.
22. **The chosen colour:** `ThemeProvider` keeps `look` on the phone; `LookSync` (`features/LookSync.js`) compares it with the account's `theme` through `settleLook()` (`theme/palette.js`) and then either takes the account's or saves the phone's. `buildTheme()` gives `own`, the chosen colour.
    - **Flo:** `floXml(pose, brand)` (`ui/floArt.js`) passes each coral shade through `recolour()` (`theme/colour.js`).
    - **Notifications and alarms:** `setNoteColour()` (`lib/notifications.js`); alarms get `own`, and in Kotlin `Recolour` paints Flo's picture and hands it to the page as `Flo.get()`.
    - **App icon:** `wearIcon()` (`lib/appIcon.js`) → `FocusIcon` (`modules/app-icon`) remembers the name and switches the `activity-alias` once the app is left. `plugins/with-app-icons.js` writes the aliases from `icons.json`; `make-icons.py` draws them.

**Deleting an account:** web Settings (`features/account/DeleteAccount.js`) or the app (`settings/delete.js`) → `POST /auth/delete-account` → password or email checked → `DELETE FROM USERS` for the signed-in id (everything cascades) → `forgetUser()` clears the sign-in cache → the cookie is cleared.

**Email verification:** `/verify` → `POST /auth/verify-email` → a new account with the right code is verified and signed in; an already verified one is asked to log in.
