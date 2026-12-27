# Room share: the test app

**Goal:** before building Room share, find out on three real Android phones whether its three risky parts work:
the signal and the code keep it in one room, the notification comes with the app closed, and files go from phone to
phone with no internet at a useful speed.

## What it is
A separate small app, "Room share test" (`com.ahmadmalik.focusflow.roomtest`), built from `mobile/` with
`EXPO_PUBLIC_ROOM_TEST=1`. It installs beside FocusFlow, needs no account and never talks to the server.

## Parts
- `mobile/modules/room` (Kotlin, meant to be kept for the real feature): the Bluetooth signal (`Signal.kt`), hearing it
  with the app closed and the notification (`SignalReceiver.kt`), and Google Nearby Connections (`RoomModule.kt`).
- `mobile/src/lib/room.js` (kept): the rules. Six digits, new every 15 seconds, the previous one still works, five wrong
  tries lock the door, permissions per Android version.
- `mobile/src/roomTest/` and `.github/workflows/room-test.yml` (thrown away after the test): the screen, the log, the build.

## What the test does not do
- No QR code, no notes sheet, no real files: made-up files of 1, 5 and 50 MB, deleted on arrival.
- The lock counts wrong codes per connection. The real feature must also hold for someone who connects again.
- The room's number is sent openly, so another phone could pretend to be the room and catch a typed code. Such a phone shows
  up as a second line here. The real feature must tie the code to the connection instead of sending it as plain text.
- `modules/room` is built into every app from `mobile/`, so FocusFlow would ask for Bluetooth too. Not to be merged before
  Room share itself is in FocusFlow.
- The sharer keeps the app open. There is no background service.
- After the phone restarts, "Receive nearby" works again only once the app has been opened.
- With three phones, at most two people receive at once.

## Good enough to go on
1. In the same room the notification comes within a minute or so with the app closed, on at least two of the three phones.
2. A phone joins and gets 5 MB with mobile data off and Wi-Fi not connected to anything.
3. The numbers for the next room and the corridor are known. The signal is expected to pass a wall: the code is what keeps
   the room closed.
