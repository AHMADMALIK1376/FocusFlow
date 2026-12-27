# Room share on the website

**Goal:** a student opens a sheet (text, photos, files, flashcards, timetable) and only the people in the same room get it.
The screens are the owner's approved drawings. Sharing from phone to phone without internet is a separate piece of work in
the Android app (`2026-12-27-room-share-test.md`).

## What holds it to one room
1. Six digits and a QR code on the sharer's screen, new every 15 seconds; the one before still works.
2. The sharer sees each first name and taps "Let in" or "No".
3. Five wrong codes in 15 minutes stop that account from trying.

Someone in the room can still read the code out to a friend elsewhere. The friend's name then shows, and the sharer decides.

## Limits
10 things on a sheet, 5 MB a file, 20,000 letters, 500 cards a deck, 100 people, 10, 30 or 60 minutes.

## Parts
- Database: `ROOM_SHARES`, `ROOM_SHARE_ITEMS`, `ROOM_SHARE_PEOPLE`, `ROOM_SHARE_BLOCKS`, `ROOM_SHARE_REPORTS`
  (`backend/scripts/migrate-room-share.js`). Before it has run, Room share says it is not set up; nothing else changes.
- Server: `routes/roomShareRoutes.js`, `controllers/roomShareController.js`, `services/roomFiles.js` (Supabase Storage),
  `services/roomSweep.js` (deleting), `utils/roomCode.js`.
- Website: `Pages/RoomSharePage.js`, `features/roomshare/`, a "Room share" button in the top bar.

## Left out for now
- Anything that needs the Android app: "This room is offline" and "Get this one in the Android app".
- Reporting after the room has closed.
- A page to read reports or undo a block. Reports are rows in `ROOM_SHARE_REPORTS`; the owner reads them in Supabase.
- Changing the sheet together. Only the sharer edits.
