# Notifications page (website and Android app)

**Goal:** one place for every reminder FocusFlow sent, with what is still unread, and questions answered on the spot.

## What the student sees
- A bell with the number of unread ones: in the website's top bar, and at the top right of the app's main screens.
- A page with a switch at the top: All, Unread, Read, each with its count.
- Folders by day: Today, Yesterday, Last week, Older. On a laptop today is on the left and the rest on the right.
- Unread: coral tint, bold title, coral dot. Read: plain, grey icon, empty ring.
- Tapping a row marks it read and opens its page. Tapping the dot only switches read and unread. "Mark all read" is there while something is unread.
- "Did you attend?" and "Did you submit?" are answered in the list. Questions that need more than a tap (marks, days off) open their page.

## How
- Table `NOTIFICATIONS`, one row per reminder, written by the reminder job. Kept 30 days; the page shows the newest 100.
- `GET /api/notify/inbox`, `PUT /inbox/read`, `PUT /inbox/read-all`, `POST /inbox/answer`.
- Answers go through the same code as the phone pop-up and the email, so an answer given anywhere shows here.
- The page's rules are one file, `frontend/src/features/notifications/inboxLogic.js`, used by both apps.

## Database
The server creates the table when it starts; `node backend/scripts/migrate-notification-inbox.js` does the same by hand (additive, safe to run twice). Until the table exists, reminders go out as before and the page says it is being set up.

## Not in this version
- Reminders sent before this table existed: their text was never saved.
- The Android app's own alarms, which live on the phone.
