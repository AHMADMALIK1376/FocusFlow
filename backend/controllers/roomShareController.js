// Room share: one student opens a sheet (text, files, flashcards, timetable), the others in the room type the code from
// that screen, and the student lets them in. Everything is gone when the room closes.
const { getConnection } = require('../config/database');
const { generateId } = require('../utils/helpers');
const { codeNow, codeFits, newSecret } = require('../utils/roomCode');
const files = require('../services/roomFiles');
const { removeRoom } = require('../services/roomSweep');

const MISSING_TABLE = '42P01';
const ALREADY_THERE = '23505';
const MINUTES = [10, 30, 60];
const MAX_ITEMS = 10;
const MAX_NOTE = 20000;
const MAX_CARDS = 500;
const MAX_PEOPLE = 100;
const PICTURES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const OTHER_WINDOW = 'Your sheet changed in another window. Go back and open it again.';
const REASONS = ['rude', 'unsafe', 'spam', 'stolen', 'other'];

class Refusal extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const CLOSED = () => new Refusal(410, 'This room has closed.', 'ROOM_CLOSED');

// Opens the connection, answers with what `work` returns, and turns problems into plain words.
// `work` may return a function: it runs after the connection is given back, so that a whole class asking for files
// does not hold the few connections there are while the file store answers.
const route = (work) => async (req, res) => {
  let connection;
  try {
    connection = await getConnection();
    let answer = await work(connection, req, req.user.userId);
    if (typeof answer === 'function') {
      const done = connection;
      connection = null;
      await done.close();
      answer = await answer();
    }
    res.json(answer);
  } catch (err) {
    if (err instanceof Refusal) return res.status(err.status).json({ error: err.message, code: err.code });
    if (err && err.code === MISSING_TABLE) {
      return res.status(503).json({ error: 'Room share needs a database update: run scripts/migrate-room-share.js.', code: 'NOT_SET_UP' });
    }
    if (err && err.code === ALREADY_THERE) return res.status(409).json({ error: OTHER_WINDOW });
    console.error('Room share error:', err);
    res.status(500).json({ error: 'Room share could not do that. Please try again.' });
  } finally {
    if (connection) await connection.close();
  }
};

const firstName = (fullName) => String(fullName || '').trim().split(/\s+/)[0].slice(0, 60) || 'Someone';
const words = (value, most) => (typeof value === 'string' ? value.slice(0, most) : '');

async function nameOf(connection, userId) {
  const r = await connection.execute('SELECT full_name FROM USERS WHERE user_id = :userId', { userId });
  return firstName(r.rows[0] && r.rows[0].FULL_NAME);
}

// What the others may see of an item. The sharer sees the same.
function toItem(r) {
  const item = { id: r.ITEM_ID, kind: r.KIND, name: r.NAME };
  if (r.KIND === 'file') return { ...item, size: Number(r.SIZE_BYTES) || 0, picture: PICTURES.includes(r.MIME) };
  const data = JSON.parse(r.DATA);
  if (r.KIND === 'cards') return { ...item, count: data[0], preview: data.slice(1).filter((front) => front != null) };
  return { ...item, count: data.length, classes: data };
}

// Cards come as [how many, the first three fronts]: everyone in the room asks every few seconds, and a deck can be long.
async function itemsOf(connection, roomId, onlyReady) {
  const r = await connection.execute(
    `SELECT item_id, kind, name, size_bytes, mime, ready,
       CASE WHEN kind = 'cards' THEN CAST(json_build_array(json_array_length(CAST(data AS JSON)),
         LEFT(CAST(data AS JSON)->0->>'front', 300), LEFT(CAST(data AS JSON)->1->>'front', 300), LEFT(CAST(data AS JSON)->2->>'front', 300)) AS TEXT)
       ELSE data END AS data
     FROM ROOM_SHARE_ITEMS
     WHERE room_id = :roomId ${onlyReady ? 'AND ready = 1' : ''} ORDER BY position`,
    { roomId }
  );
  return r.rows;
}

// My own room, open or still being filled. One whose time is up counts as none.
async function myRoom(connection, userId) {
  const r = await connection.execute(
    `SELECT room_id, secret, note, minutes, expires_at FROM ROOM_SHARES
     WHERE user_id = :userId AND (expires_at IS NULL OR expires_at > NOW())`,
    { userId }
  );
  return r.rows[0] || null;
}

async function showMine(connection, room) {
  const open = Boolean(room.EXPIRES_AT);
  const people = await connection.execute(
    `SELECT person_id, name, status FROM ROOM_SHARE_PEOPLE WHERE room_id = :roomId AND status IN ('waiting', 'in') ORDER BY asked_at`,
    { roomId: room.ROOM_ID }
  );
  const withStatus = (s) => people.rows.filter((p) => p.STATUS === s).map((p) => ({ id: p.PERSON_ID, name: p.NAME }));
  return {
    room: {
      open,
      note: room.NOTE || '',
      minutes: room.MINUTES,
      items: (await itemsOf(connection, room.ROOM_ID, false)).map(toItem),
      waiting: withStatus('waiting'),
      joined: withStatus('in'),
      ...(open ? { ...codeNow(room.SECRET), endsInMs: new Date(room.EXPIRES_AT).getTime() - Date.now() } : {}),
    },
    files: files.enabled(),
  };
}

// GET /api/room-share/mine
exports.mine = route(async (connection, req, userId) => {
  const room = await myRoom(connection, userId);
  return room ? showMine(connection, room) : { room: null, files: files.enabled() };
});

// The classes of the student's own timetable, as [{ name, code, creditHours, instructor, day, start, end, room }].
async function myWeek(connection, userId) {
  const r = await connection.execute(
    `SELECT s.name, s.code, s.credit_hours, s.instructor, ss.day_of_week, ss.start_time, ss.end_time, ss.room
     FROM SUBJECT_SCHEDULE ss JOIN SUBJECTS s ON s.subject_id = ss.subject_id
     WHERE s.user_id = :userId AND COALESCE(s.is_archived, 0) = 0 ORDER BY ss.start_time`,
    { userId }
  );
  return r.rows.map((c) => ({
    name: c.NAME, code: c.CODE, creditHours: c.CREDIT_HOURS, instructor: c.INSTRUCTOR,
    day: c.DAY_OF_WEEK, start: c.START_TIME, end: c.END_TIME, room: c.ROOM,
  }));
}

// A new item from the page. Cards and classes are read here from the student's own account, never taken from the page.
async function newItem(connection, userId, wanted) {
  if (wanted.kind === 'file') {
    if (!files.enabled()) throw new Refusal(503, 'Sharing files is not switched on yet. Text, cards and your timetable work.', 'NO_FILES');
    const size = Number(wanted.size);
    if (!(size > 0)) throw new Refusal(400, 'That file is empty.');
    if (size > files.MAX_BYTES) throw new Refusal(400, 'The website takes up to 5 MB a file.', 'TOO_BIG');
    // eslint-disable-next-line no-control-regex
    const name = words(wanted.name, 500).replace(/[\u0000-\u001f/\\]/g, ' ').trim().slice(-200) || 'File';
    return { kind: 'file', name, size, mime: words(wanted.mime, 100) || null, data: null };
  }
  if (wanted.kind === 'cards') {
    const deck = await connection.execute(
      'SELECT name FROM FLASHCARD_DECKS WHERE deck_id = :deckId AND user_id = :userId',
      { deckId: String(wanted.deckId), userId }
    );
    if (!deck.rows.length) throw new Refusal(404, 'Those cards were not found.');
    const cards = await connection.execute(
      `SELECT front, back FROM FLASHCARDS WHERE deck_id = :deckId ORDER BY created_at LIMIT ${MAX_CARDS}`,
      { deckId: String(wanted.deckId) }
    );
    if (!cards.rows.length) throw new Refusal(400, `There are no cards in ${deck.rows[0].NAME} yet.`);
    return { kind: 'cards', name: String(deck.rows[0].NAME).slice(0, 200), size: 0, mime: null, data: JSON.stringify(cards.rows.map((c) => ({ front: c.FRONT, back: c.BACK }))) };
  }
  if (wanted.kind === 'timetable') {
    const week = await myWeek(connection, userId);
    if (!week.length) throw new Refusal(400, 'There are no classes on your timetable yet.');
    return { kind: 'timetable', name: 'My timetable', size: 0, mime: null, data: JSON.stringify(week) };
  }
  throw new Refusal(400, 'That cannot be shared.');
}

// PUT /api/room-share/mine  { note, minutes, items: [{ id } | { kind: 'file', name, size, mime } | { kind: 'cards', deckId } | { kind: 'timetable' }] }
// Saves the sheet, before opening and also while the room is open. Answers with where to send each file.
// The others see a new file only after /mine/open has checked that it arrived.
exports.save = route(async (connection, req, userId) => {
  const { note, minutes, items } = req.body || {};
  if (typeof note !== 'string' || note.length > MAX_NOTE) throw new Refusal(400, `The text can be up to ${MAX_NOTE} letters.`);
  if (!MINUTES.includes(minutes)) throw new Refusal(400, 'Choose 10 minutes, 30 minutes or 1 hour.');
  if (!Array.isArray(items) || items.length > MAX_ITEMS || items.some((i) => !i || typeof i !== 'object')) {
    throw new Refusal(400, `A sheet holds up to ${MAX_ITEMS} things.`);
  }
  if (!note.trim() && !items.length) throw new Refusal(400, 'Put something on your sheet first.');

  let room = await myRoom(connection, userId);
  if (!room && items.some((i) => i.id)) throw CLOSED(); // its time ran out while it was being changed
  const had = room ? await itemsOf(connection, room.ROOM_ID, false) : [];
  // Everything is checked before anything is changed.
  const plan = [];
  for (const wanted of items) {
    const old = wanted.id && had.find((h) => h.ITEM_ID === wanted.id);
    if (wanted.id && !old) throw new Refusal(409, OTHER_WINDOW);
    plan.push(old ? { old } : { fresh: await newItem(connection, userId, wanted) });
  }

  if (!room) {
    // An older room of theirs whose time is up may still be waiting for the clean-up.
    const stale = await connection.execute('SELECT room_id FROM ROOM_SHARES WHERE user_id = :userId', { userId });
    for (const s of stale.rows) await removeRoom(connection, s.ROOM_ID);
    await connection.execute(
      'INSERT INTO ROOM_SHARES (room_id, user_id, secret, note, minutes) VALUES (:id, :userId, :secret, :note, :minutes)',
      { id: generateId(), userId, secret: newSecret(), note, minutes }
    );
    room = await myRoom(connection, userId);
  } else {
    await connection.execute('UPDATE ROOM_SHARES SET note = :note, minutes = :minutes WHERE room_id = :roomId', { note, minutes, roomId: room.ROOM_ID });
  }
  const roomId = room.ROOM_ID;

  const gone = had.filter((h) => !plan.some((p) => p.old === h));
  const goneFiles = gone.filter((h) => h.KIND === 'file').map((h) => `${roomId}/${h.ITEM_ID}`);
  if (goneFiles.length && files.enabled()) await files.remove(goneFiles);
  for (const g of gone) await connection.execute('DELETE FROM ROOM_SHARE_ITEMS WHERE item_id = :id', { id: g.ITEM_ID });

  const ids = [];
  const missing = []; // for each item: true when its file is still to come
  for (let i = 0; i < plan.length; i++) {
    const { old, fresh } = plan[i];
    const id = old ? old.ITEM_ID : generateId();
    if (old) {
      await connection.execute('UPDATE ROOM_SHARE_ITEMS SET position = :i WHERE item_id = :id', { i, id });
    } else {
      await connection.execute(
        `INSERT INTO ROOM_SHARE_ITEMS (item_id, room_id, kind, name, size_bytes, mime, data, position, ready)
         VALUES (:id, :roomId, :kind, :name, :size, :mime, :data, :i, :ready)`,
        { id, roomId, kind: fresh.kind, name: fresh.name, size: fresh.size, mime: fresh.mime, data: fresh.data, i, ready: fresh.kind === 'file' ? 0 : 1 }
      );
    }
    ids.push(id);
    missing.push(old ? old.KIND === 'file' && !old.READY : fresh.kind === 'file');
  }
  const mine = await showMine(connection, { ...room, NOTE: note, MINUTES: minutes });
  return async () => {
    // On a second try some files may have arrived already. The file store gives no new link for those.
    const again = plan.some((p, i) => p.old && missing[i]);
    const there = again ? await files.arrived(roomId) : {};
    const uploads = await Promise.all(ids.map((id, i) => (missing[i] && !(id in there) ? files.uploadLink(`${roomId}/${id}`) : null)));
    return { ...mine, uploads };
  };
});

// POST /api/room-share/mine/open — checks that the files arrived, then opens the room (or shows the edited sheet).
exports.open = route(async (connection, req, userId) => {
  const room = await myRoom(connection, userId);
  if (!room) throw CLOSED();
  const waiting = (await itemsOf(connection, room.ROOM_ID, false)).filter((i) => !i.READY);
  if (waiting.length) {
    const there = await files.arrived(room.ROOM_ID);
    const lost = waiting.find((i) => !there[i.ITEM_ID]);
    if (lost) throw new Refusal(409, `${lost.NAME} did not arrive. Try again.`, 'NOT_ARRIVED');
    for (const i of waiting) {
      await connection.execute('UPDATE ROOM_SHARE_ITEMS SET ready = 1, size_bytes = :size WHERE item_id = :id', { size: there[i.ITEM_ID], id: i.ITEM_ID });
    }
  }
  if (!room.EXPIRES_AT) {
    await connection.execute(
      `UPDATE ROOM_SHARES SET expires_at = NOW() + CAST(:minutes AS INTEGER) * INTERVAL '1 minute' WHERE room_id = :roomId`,
      { minutes: room.MINUTES, roomId: room.ROOM_ID }
    );
  }
  return showMine(connection, await myRoom(connection, userId));
});

// DELETE /api/room-share/mine
exports.close = route(async (connection, req, userId) => {
  const rooms = await connection.execute('SELECT room_id FROM ROOM_SHARES WHERE user_id = :userId', { userId });
  for (const r of rooms.rows) {
    // It is closed to everyone at once. Files that could not be deleted now are deleted by the sweep.
    try { await removeRoom(connection, r.ROOM_ID); } catch (err) { console.error('Room files not deleted yet:', err.message); }
  }
  return { success: true };
});

// POST /api/room-share/mine/people  { ids: [...], letIn: true | false }
exports.answer = route(async (connection, req, userId) => {
  const { ids, letIn } = req.body || {};
  if (!Array.isArray(ids) || ids.length > MAX_PEOPLE || typeof letIn !== 'boolean') throw new Refusal(400, 'Say who, and yes or no.');
  const room = await myRoom(connection, userId);
  if (!room) throw CLOSED();
  await connection.execute(
    `UPDATE ROOM_SHARE_PEOPLE SET status = :status WHERE room_id = :roomId AND status = 'waiting' AND person_id = ANY(:ids)`,
    { status: letIn ? 'in' : 'no', roomId: room.ROOM_ID, ids: ids.map(String) }
  );
  return showMine(connection, room);
});

// POST /api/room-share/join  { code }
exports.join = route(async (connection, req, userId) => {
  const code = words(req.body && req.body.code, 6);
  const rooms = await connection.execute(
    `SELECT r.room_id, r.user_id, r.secret FROM ROOM_SHARES r
     WHERE r.expires_at > NOW() AND NOT EXISTS (
       SELECT 1 FROM ROOM_SHARE_BLOCKS b
       WHERE (b.user_id = r.user_id AND b.blocked_id = :userId) OR (b.user_id = :userId AND b.blocked_id = r.user_id))`,
    { userId }
  );
  const fits = rooms.rows.filter((r) => codeFits(r.SECRET, code));
  // Two rooms with the same six digits at the same moment: nobody is let into the wrong one, the next code is different.
  if (fits.length !== 1) throw new Refusal(404, 'That code did not work.', 'WRONG_CODE');
  const [room] = fits;
  if (room.USER_ID === userId) throw new Refusal(400, 'This is your own room.', 'OWN_ROOM');
  const people = await connection.execute(
    `SELECT COUNT(*) AS n FROM ROOM_SHARE_PEOPLE WHERE room_id = :roomId AND user_id <> :userId AND status IN ('waiting', 'in')`,
    { roomId: room.ROOM_ID, userId }
  );
  if (people.rows[0].N >= MAX_PEOPLE) throw new Refusal(409, `This room is full. It holds ${MAX_PEOPLE} people.`, 'FULL');
  await connection.execute(
    `INSERT INTO ROOM_SHARE_PEOPLE (person_id, room_id, user_id, name) VALUES (:id, :roomId, :userId, :name)
     ON CONFLICT (room_id, user_id) DO UPDATE SET asked_at = NOW(),
       status = CASE WHEN ROOM_SHARE_PEOPLE.status = 'in' THEN 'in' ELSE 'waiting' END`,
    { id: generateId(), roomId: room.ROOM_ID, userId, name: await nameOf(connection, userId) }
  );
  return { roomId: room.ROOM_ID };
});

// The room as one of its people. Not asked, or left: the same answer as a room that does not exist.
async function visit(connection, req, userId, onlyIn) {
  const r = await connection.execute(
    `SELECT r.room_id, r.user_id AS owner_id, r.note, r.expires_at, p.status FROM ROOM_SHARES r
     JOIN ROOM_SHARE_PEOPLE p ON p.room_id = r.room_id AND p.user_id = :userId
     WHERE r.room_id = :roomId AND r.expires_at > NOW()`,
    { userId, roomId: req.params.roomId }
  );
  const room = r.rows[0];
  if (!room || room.STATUS === 'left' || (onlyIn && room.STATUS !== 'in')) throw CLOSED();
  return room;
}

async function itemIn(connection, room, itemId, kind) {
  const r = await connection.execute(
    'SELECT item_id, name, mime, data FROM ROOM_SHARE_ITEMS WHERE item_id = :itemId AND room_id = :roomId AND kind = :kind AND ready = 1',
    { itemId, roomId: room.ROOM_ID, kind }
  );
  if (!r.rows.length) throw new Refusal(404, 'That is no longer on the sheet.', 'GONE');
  return r.rows[0];
}

// GET /api/room-share/rooms/:roomId — asked every few seconds by everyone who waits or reads.
exports.room = route(async (connection, req, userId) => {
  const room = await visit(connection, req, userId, false);
  const answer = { status: room.STATUS, owner: await nameOf(connection, room.OWNER_ID) };
  if (room.STATUS !== 'in') return answer;
  return { ...answer, note: room.NOTE || '', items: (await itemsOf(connection, room.ROOM_ID, true)).map(toItem) };
});

// POST /api/room-share/rooms/:roomId/leave
exports.leave = route(async (connection, req, userId) => {
  await connection.execute(
    `UPDATE ROOM_SHARE_PEOPLE SET status = 'left' WHERE room_id = :roomId AND user_id = :userId`,
    { roomId: req.params.roomId, userId }
  );
  return { success: true };
});

// GET /api/room-share/rooms/:roomId/items/:itemId/link  (?show=1 to show a picture instead of saving it)
exports.link = route(async (connection, req, userId) => {
  const room = await visit(connection, req, userId, true);
  const item = await itemIn(connection, room, req.params.itemId, 'file');
  const show = req.query.show === '1' && PICTURES.includes(item.MIME);
  return async () => ({ url: await files.downloadLink(`${room.ROOM_ID}/${item.ITEM_ID}`, show ? null : item.NAME) });
});

// POST /api/room-share/rooms/:roomId/items/:itemId/add  { subjectId? } — a copy of the cards as a deck of their own.
exports.addCards = route(async (connection, req, userId) => {
  const room = await visit(connection, req, userId, true);
  const item = await itemIn(connection, room, req.params.itemId, 'cards');
  const subjectId = (req.body && req.body.subjectId) || null;
  if (subjectId) {
    const owned = await connection.execute('SELECT 1 FROM SUBJECTS WHERE subject_id = :subjectId AND user_id = :userId', { subjectId, userId });
    if (!owned.rows.length) throw new Refusal(404, 'Subject not found.');
  }
  const cards = JSON.parse(item.DATA);
  const deckId = generateId();
  // One statement, so a deck is never saved with half its cards.
  await connection.execute(
    `WITH deck AS (
       INSERT INTO FLASHCARD_DECKS (deck_id, user_id, subject_id, name) VALUES (:deckId, :userId, :subjectId, :name) RETURNING deck_id)
     INSERT INTO FLASHCARDS (card_id, deck_id, front, back, box, due_date)
     SELECT c.id, deck.deck_id, c.front, c.back, 1, CURRENT_DATE
     FROM deck, UNNEST(CAST(:ids AS TEXT[]), CAST(:fronts AS TEXT[]), CAST(:backs AS TEXT[])) AS c(id, front, back)`,
    { deckId, userId, subjectId, name: item.NAME, ids: cards.map(generateId), fronts: cards.map((c) => c.front), backs: cards.map((c) => c.back) }
  );
  return { id: deckId, count: cards.length };
});

// POST /api/room-share/rooms/:roomId/report  { reason, block }
// The words on the sheet are kept with the report: the room itself is gone within the hour.
exports.report = route(async (connection, req, userId) => {
  const { reason, block } = req.body || {};
  if (reason != null && !REASONS.includes(reason)) throw new Refusal(400, 'Choose what is wrong.');
  if (reason == null && !block) throw new Refusal(400, 'Choose what is wrong.');
  const room = await visit(connection, req, userId, true);
  if (reason) {
    const names = (await itemsOf(connection, room.ROOM_ID, true)).map((i) => `${i.KIND}: ${i.NAME}`).join('\n');
    await connection.execute(
      `INSERT INTO ROOM_SHARE_REPORTS (report_id, reporter_id, owner_id, reason, note, item_names) VALUES (:id, :userId, :ownerId, :reason, :note, :names)`,
      { id: generateId(), userId, ownerId: room.OWNER_ID, reason, note: room.NOTE, names }
    );
  }
  if (block) {
    await connection.execute(
      'INSERT INTO ROOM_SHARE_BLOCKS (user_id, blocked_id) VALUES (:userId, :ownerId) ON CONFLICT DO NOTHING',
      { userId, ownerId: room.OWNER_ID }
    );
    await connection.execute(
      `UPDATE ROOM_SHARE_PEOPLE SET status = 'left' WHERE room_id = :roomId AND user_id = :userId`,
      { roomId: room.ROOM_ID, userId }
    );
  }
  return { success: true };
});
