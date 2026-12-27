// The guards of Room share: who may see a room, and what is taken from the page. The SQL itself was run on a real
// Postgres; here the answers of the database are made up.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const fake = (file, exports) => { const id = path.join(__dirname, file); require.cache[id] = { id, filename: id, loaded: true, exports }; };
let calls;
let answers; // [[pattern, rows]], the first that fits wins
let dbError;
let filesOn;
let there;
fake('../config/database.js', {
  getConnection: async () => ({
    execute: async (sql, params) => {
      calls.push({ sql, params });
      if (dbError) throw dbError;
      const hit = answers.find(([pattern]) => pattern.test(sql));
      return { rows: hit ? hit[1] : [] };
    },
    close: async () => { calls.push({ closed: true }); },
  }),
});
fake('../services/roomFiles.js', {
  MAX_BYTES: 5 * 1024 * 1024,
  enabled: () => filesOn,
  uploadLink: async (p) => `up:${p}`,
  downloadLink: async (p, name) => `down:${p}:${name}`,
  arrived: async () => there,
  remove: async (paths) => { calls.push({ removed: paths }); },
});
const c = require('./roomShareController');
const { codeNow } = require('../utils/roomCode');

async function run(fn, { body, params = {}, query = {}, userId = 'u1' } = {}) {
  const res = { statusCode: 200, status(s) { this.statusCode = s; return this; }, json(b) { this.body = b; return this; } };
  await fn({ user: { userId }, body, params, query }, res);
  return res;
}
const ran = (pattern) => calls.find((x) => x.sql && pattern.test(x.sql));
const OPEN = { ROOM_ID: 'r1', SECRET: 's', NOTE: 'hi', MINUTES: 10, EXPIRES_AT: new Date(Date.now() + 600000) };
const VISIT = /JOIN ROOM_SHARE_PEOPLE/;
const sheet = (items, note = 'hi') => ({ body: { note, minutes: 10, items } });

beforeEach(() => { calls = []; answers = []; dbError = null; filesOn = true; there = {}; });

test('before the migration has run it says so, and gives the connection back', async () => {
  dbError = Object.assign(new Error('no table'), { code: '42P01' });
  const res = await run(c.mine);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, 'NOT_SET_UP');
  assert.ok(calls[calls.length - 1].closed);
});

test('any other fault is a plain 500 without its details', async () => {
  dbError = new Error('password=hunter2');
  const res = await run(c.mine);
  assert.equal(res.statusCode, 500);
  assert.ok(!JSON.stringify(res.body).includes('hunter2'));
});

test('the secret of the room is never in an answer', async () => {
  answers = [[/FROM ROOM_SHARES/, [{ ...OPEN, SECRET: 'top-secret' }]]];
  const res = await run(c.mine);
  assert.match(res.body.room.code, /^\d{6}$/);
  assert.ok(!JSON.stringify(res.body).includes('top-secret'));
});

test('a sheet is refused when it is empty, too long, too full, or open for an odd time', async () => {
  for (const body of [
    { note: ' ', minutes: 10, items: [] },
    { note: 'x'.repeat(20001), minutes: 10, items: [] },
    { note: 'x', minutes: 600, items: [] },
    { note: 'x', minutes: 10, items: Array(11).fill({ kind: 'timetable' }) },
    { note: 'x', minutes: 10, items: [null] },
    { note: 'x', minutes: 10, items: [{ kind: 'virus' }] },
    undefined,
  ]) assert.equal((await run(c.save, { body })).statusCode, 400);
  assert.equal(ran(/INSERT/), undefined);
});

test('a file over 5 MB, or any file while files are off, is refused', async () => {
  const file = { kind: 'file', name: 'a.pdf', size: 5 * 1024 * 1024 + 1 };
  assert.equal((await run(c.save, sheet([file]))).body.code, 'TOO_BIG');
  filesOn = false;
  assert.equal((await run(c.save, sheet([{ ...file, size: 1 }]))).body.code, 'NO_FILES');
  assert.equal(ran(/INSERT/), undefined);
});

test("somebody else's deck cannot be put on a sheet", async () => {
  const res = await run(c.save, sheet([{ kind: 'cards', deckId: 'theirs' }]));
  assert.equal(res.statusCode, 404);
  assert.deepEqual(ran(/FROM FLASHCARD_DECKS/).params, { deckId: 'theirs', userId: 'u1' });
});

test('an item that is not on my own sheet cannot be named', async () => {
  answers = [[/FROM ROOM_SHARES/, [OPEN]]];
  assert.equal((await run(c.save, sheet([{ id: 'other' }]))).statusCode, 409);
});

test('a file name keeps no folders or control letters, and a new file stays hidden until it arrived', async () => {
  answers = [[/FROM ROOM_SHARES/, [OPEN]]];
  const res = await run(c.save, sheet([{ kind: 'file', name: '../etc/\u0000pass.txt', size: 4 }]));
  const { params } = ran(/INSERT INTO ROOM_SHARE_ITEMS/);
  assert.ok(!/[/\\\u0000]/.test(params.name));
  assert.equal(params.ready, 0);
  assert.equal(res.body.uploads[0], `up:r1/${params.id}`);
});

test('a second try sends only what did not arrive, and waits for the file store without a connection', async () => {
  const row = (ITEM_ID) => ({ ITEM_ID, KIND: 'file', NAME: ITEM_ID, READY: 0 });
  answers = [[/FROM ROOM_SHARES/, [OPEN]], [/FROM ROOM_SHARE_ITEMS/, [row('i1'), row('i2')]]];
  there = { i1: 9 };
  const res = await run(c.save, sheet([{ id: 'i1' }, { id: 'i2' }]));
  assert.deepEqual(res.body.uploads, [null, 'up:r1/i2']);
  assert.equal(calls.filter((x) => x.closed).length, 1);
});

test('a change to a room whose time ran out says that it closed', async () => {
  assert.equal((await run(c.save, sheet([{ id: 'i1' }]))).body.code, 'ROOM_CLOSED');
});

test('two windows saving their first sheet at once: a plain answer, not a fault', async () => {
  dbError = Object.assign(new Error('duplicate key'), { code: '23505' });
  assert.equal((await run(c.save, sheet([]))).statusCode, 409);
});

test('the room does not open while a file is missing', async () => {
  answers = [[/FROM ROOM_SHARES/, [{ ...OPEN, EXPIRES_AT: null }]], [/FROM ROOM_SHARE_ITEMS/, [{ ITEM_ID: 'i1', KIND: 'file', NAME: 'a.pdf', READY: 0 }]]];
  const res = await run(c.open);
  assert.equal(res.body.code, 'NOT_ARRIVED');
  assert.equal(ran(/SET expires_at/), undefined);
  there = { i1: 9 };
  await run(c.open);
  assert.equal(ran(/SET ready = 1/).params.size, 9);
  assert.ok(ran(/SET expires_at/));
});

test('joining: right code, wrong code, own room, and two rooms with the same code', async () => {
  const code = codeNow('s').code;
  const join = (rooms, wanted = code) => { calls = []; answers = [[/r\.secret FROM/, rooms], [/COUNT/, [{ N: 0 }]], [/full_name/, [{ FULL_NAME: 'Sara Khan' }]]]; return run(c.join, { body: { code: wanted } }); };
  const room = { ROOM_ID: 'r1', USER_ID: 'u9', SECRET: 's' };
  assert.deepEqual((await join([room])).body, { roomId: 'r1' });
  assert.equal(ran(/INSERT INTO ROOM_SHARE_PEOPLE/).params.name, 'Sara'); // the first name only
  assert.equal((await join([room], 'abc')).body.code, 'WRONG_CODE');
  assert.equal((await join([{ ...room, USER_ID: 'u1' }])).body.code, 'OWN_ROOM');
  assert.equal((await join([room, { ...room, ROOM_ID: 'r2' }])).body.code, 'WRONG_CODE');
});

test('a full room takes nobody else', async () => {
  answers = [[/r\.secret FROM/, [{ ROOM_ID: 'r1', USER_ID: 'u9', SECRET: 's' }]], [/COUNT/, [{ N: 100 }]]];
  assert.equal((await run(c.join, { body: { code: codeNow('s').code } })).body.code, 'FULL');
});

test('someone who waits, was refused or left sees none of the sheet and gets no file', async () => {
  const params = { roomId: 'r1', itemId: 'i1' };
  for (const STATUS of ['waiting', 'no', 'left']) {
    answers = [[VISIT, [{ ROOM_ID: 'r1', OWNER_ID: 'u9', NOTE: 'the answers', STATUS }]]];
    assert.ok(!JSON.stringify((await run(c.room, { params })).body).includes('the answers'));
    for (const fn of [c.link, c.addCards]) assert.equal((await run(fn, { params, body: {} })).statusCode, 410);
    assert.equal((await run(c.report, { params, body: { reason: 'rude' } })).statusCode, 410);
  }
  answers = [];
  assert.equal((await run(c.room, { params })).body.code, 'ROOM_CLOSED');
});

test('only a real picture is shown on the page, anything else is saved as a file', async () => {
  const link = (MIME) => { answers = [[VISIT, [{ ROOM_ID: 'r1', STATUS: 'in' }]], [/FROM ROOM_SHARE_ITEMS/, [{ ITEM_ID: 'i1', NAME: 'x', MIME }]]]; return run(c.link, { params: { roomId: 'r1', itemId: 'i1' }, query: { show: '1' } }); };
  assert.equal((await link('image/png')).body.url, 'down:r1/i1:null');
  assert.equal((await link('image/svg+xml')).body.url, 'down:r1/i1:x');
  assert.equal((await link('text/html')).body.url, 'down:r1/i1:x');
});

test("copied cards cannot go to somebody else's subject", async () => {
  answers = [[VISIT, [{ ROOM_ID: 'r1', STATUS: 'in' }]], [/FROM ROOM_SHARE_ITEMS/, [{ ITEM_ID: 'i1', NAME: 'x', DATA: '[]' }]]];
  assert.equal((await run(c.addCards, { params: {}, body: { subjectId: 'theirs' } })).statusCode, 404);
  assert.equal(ran(/INSERT INTO FLASHCARD_DECKS/), undefined);
});

test('letting in needs a clear yes or no, and only touches my own room', async () => {
  assert.equal((await run(c.answer, { body: { ids: ['p1'] } })).statusCode, 400);
  answers = [[/FROM ROOM_SHARES/, [OPEN]]];
  await run(c.answer, { body: { ids: ['p1'], letIn: false } });
  assert.deepEqual(ran(/UPDATE ROOM_SHARE_PEOPLE/).params, { status: 'no', roomId: 'r1', ids: ['p1'] });
});

test('blocking also takes me out of the room, and an unknown reason is refused', async () => {
  answers = [[VISIT, [{ ROOM_ID: 'r1', OWNER_ID: 'u9', NOTE: 'n', STATUS: 'in' }]]];
  assert.equal((await run(c.report, { params: { roomId: 'r1' }, body: { reason: 'x' } })).statusCode, 400);
  await run(c.report, { params: { roomId: 'r1' }, body: { reason: 'spam', block: true } });
  assert.equal(ran(/INSERT INTO ROOM_SHARE_REPORTS/).params.reason, 'spam');
  assert.deepEqual(ran(/INSERT INTO ROOM_SHARE_BLOCKS/).params, { userId: 'u1', ownerId: 'u9' });
  assert.ok(ran(/status = 'left'/));
});
