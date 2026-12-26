# FocusFlow for Android: plan

**Goal.** A real Android app, on the Play Store, that looks like the phone design (not the website) and uses the same
server, accounts and database as the web app.

**Approach.** React Native with Expo (SDK 58), in `mobile/`, written in JavaScript like the rest of the project.
Rejected: wrapping the website (the design is different, and Google turns away plain wrappers), and Kotlin (a second
language, and every study rule would have to be written twice).

**How it is put together**
- `src/app/` holds one file per screen (Expo Router). `src/ui/` is the design's parts, `src/theme/` its colours and
  type, `src/lib/` data, sign-in, reminders and sums, `src/features/` pieces shared by a few screens.
- Study rules (GPA, streaks, countdowns, timetable, scanner parsers, palettes) are imported from `frontend/src` as
  `@web/...`, so web and phone can never disagree.
- Sign-in is the same HttpOnly cookie. Android's own cookie store keeps it; the app's code never sees it.
- Every answer from the server is also saved on the phone, so the last known data shows with no internet.
- Reminders are set on the phone a week ahead, so they arrive with no internet and with the free server asleep.
- The scanner reads pictures on the phone with Google's free text reader (ML Kit). No AI service, nothing uploaded.

**Order of work.** Shared parts; sign-in; Today; an installable file; Subjects and attendance; Plan; Progress; focus
timer; scanner; first-time set-up; Settings; account deletion (a new server route, which Google requires); tests; docs.

**Not in version 1.** Flashcards (the design marks them as version 2). Days off and the daily routine are managed on
the web, as the Settings screen says (the app does follow days off). Notes, budget and goals are switched off on the web too. Google sign-in and server push both need keys only the owner can make, so they come after.

**Testing.** Unit tests for every sum, screen tests with a stand-in server, every screen compared with its drawing at
360, 320 and 412 wide in light and dark, and an install on a real phone by the owner.
