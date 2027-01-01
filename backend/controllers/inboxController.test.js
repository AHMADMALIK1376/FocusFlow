// The notifications page: the list, read / unread, answering in the list, and what happens
// before scripts/migrate-notification-inbox.js has been run.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';

let rows;      // NOTIFICATIONS
let marks;     // SUBJECT_ATTENDANCE writes
let missing;   // the table does not exist yet
let open;      // connections not given back
const TODAY = new Date();
const row = (key, kind, more = {}) => ({ USER_ID: 'u1', NOTIF_KEY: key, KIND: kind, TITLE: `T ${key}`, BODY: 'b', URL: '/subjects', DATA: null, CREATED_AT: TODAY, READ_AT: null, ANSWERED: null, ...more });
const ATT = { DATA: JSON.stringify({ subjectId: 's1', subjectName: 'Maths', date: '2027-01-01' }) };

async function execute(sql, b = {}) {
  const q = String(sql).replace(/\s+/g, ' ');
  if (/ NOTIFICATIONS /.test(q)) {
    if (missing) throw Object.assign(new Error('no table'), { code: '42P01' });
    assert.ok(b.userId, 'every statement is scoped to the student');
    const mine = rows.filter((r) => r.USER_ID === b.userId && (b.id === undefined || r.NOTIF_KEY === b.id));
    if (/^SELECT/.test(q.trim())) return { rows: mine };
    if (/SET answered/.test(q)) mine.forEach((r) => { r.ANSWERED = b.text; r.READ_AT = r.READ_AT || new Date(); });
    else if (/read_at = NULL/.test(q)) mine.forEach((r) => { r.READ_AT = null; });
    else if (/SET read_at/.test(q)) mine.forEach((r) => { r.READ_AT = r.READ_AT || new Date(); });
    else throw new Error('unexpected ' + q);
    return { rows: mine };
  }
  if (/SELECT subject_id FROM SUBJECTS/.test(q)) return { rows: b.s === 's1' && b.u === 'u1' ? [{ SUBJECT_ID: 's1' }] : [] };
  if (/INSERT INTO SUBJECT_ATTENDANCE/.test(q)) { marks.push(b); return { rows: [] }; }
  if (/UPDATE ASSIGNMENTS/.test(q)) return { rows: [] }; // the assignment was deleted meanwhile
  return { rows: [] };
}
require.cache[require.resolve('../config/database')] = {
  id: 'db', filename: 'db', loaded: true,
  exports: { getConnection: async () => { open += 1; return { execute, close: async () => { open -= 1; } }; } },
};
const inbox = require('./inboxController');

beforeEach(() => { rows = []; marks = []; missing = false; open = 0; });

async function call(fn, body, userId = 'u1') {
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await fn({ user: { userId }, body }, res);
  assert.equal(open, 0, 'the connection is given back');
  return res;
}

test('list: what each notification carries, and only my own', async () => {
  rows = [row('class:1', 'class', { READ_AT: TODAY }), row('att:1', 'attendance', ATT), row('submit:1', 'submit'), { ...row('x', 'class'), USER_ID: 'u2' }];
  const { body } = await call(inbox.list);
  assert.equal(body.ready, true);
  assert.deepEqual(body.items.map((i) => [i.id, i.read, i.answers.length]), [['class:1', true, 0], ['att:1', false, 3], ['submit:1', false, 0]]);
  assert.equal(body.items[1].DATA, undefined);
  assert.equal(JSON.stringify(body).includes('subjectId'), false, 'the stored question data stays on the server');
});

test('read, unread, read all', async () => {
  rows = [row('a', 'class'), row('b', 'class'), { ...row('c', 'class'), USER_ID: 'u2' }];
  assert.equal((await call(inbox.setRead, { id: 'a', read: true })).statusCode, 200);
  assert.ok(rows[0].READ_AT);
  await call(inbox.setRead, { id: 'a', read: false });
  assert.equal(rows[0].READ_AT, null);
  await call(inbox.readAll);
  assert.ok(rows[0].READ_AT && rows[1].READ_AT);
  assert.equal(rows[2].READ_AT, null, "another student's are untouched");
  assert.equal((await call(inbox.setRead, { id: 'c', read: true })).statusCode, 404);
  for (const bad of [undefined, {}, { id: 'a' }, { id: { x: 1 }, read: true }, { id: 'a', read: 'yes' }]) {
    assert.equal((await call(inbox.setRead, bad)).statusCode, 400);
  }
});

test('answering in the list marks the attendance, reads it and keeps the answer', async () => {
  rows = [row('att:1', 'attendance', ATT)];
  const res = await call(inbox.answer, { id: 'att:1', action: 'cancelled' });
  assert.equal(res.statusCode, 200);
  assert.equal(marks.length, 1);
  assert.deepEqual([marks[0].u, marks[0].s, marks[0].d, marks[0].status], ['u1', 's1', '2027-01-01', 'Cancelled']);
  assert.equal(rows[0].ANSWERED, "Didn't happen");
  assert.ok(rows[0].READ_AT);
  const { body } = await call(inbox.list);
  assert.deepEqual(body.items[0].answers, [], 'an answered question has no buttons');
});

test('answering is refused for a wrong answer, a plain notification, or someone else', async () => {
  rows = [row('att:1', 'attendance', ATT), row('class:1', 'class')];
  assert.equal((await call(inbox.answer, { id: 'att:1', action: 'yes' })).statusCode, 400);
  assert.equal((await call(inbox.answer, { id: 'class:1', action: 'present' })).statusCode, 400);
  assert.equal((await call(inbox.answer, { id: 'att:1', action: 'present' }, 'u2')).statusCode, 404);
  assert.equal((await call(inbox.answer, {})).statusCode, 400);
  assert.equal(marks.length, 0);
});

test('an answer that could not be saved is not shown as answered', async () => {
  rows = [row('submit:1', 'submit', { DATA: JSON.stringify({ source: 'assignment', itemId: 'gone', title: 'Essay' }) })];
  assert.equal((await call(inbox.answer, { id: 'submit:1', action: 'yes' })).statusCode, 404);
  assert.equal(rows[0].ANSWERED, null);
  assert.equal(rows[0].READ_AT, null);
});

test('before the database script has been run: an empty list, and a plain message on a change', async () => {
  missing = true;
  assert.deepEqual((await call(inbox.list)).body, { ready: false, items: [] });
  const res = await call(inbox.readAll);
  assert.equal(res.statusCode, 409);
  assert.match(res.body.error, /not set up/);
});

test('what is kept: LMS news is its own kind, and the pop-up instruction is left out', () => {
  const { kindOf, bodyOf } = require('../services/inbox');
  assert.equal(kindOf({ key: 'lmsnew:a:1', kind: 'submit' }), 'lms');
  assert.equal(kindOf({ key: 'submit:a:1', kind: 'submit' }), 'submit');
  assert.equal(bodyOf({ body: '1:15 PM–3:20 PM · LR26. Tap Attended or Missed.' }), '1:15 PM–3:20 PM · LR26.');
  assert.equal(bodyOf({ body: 'Line one\nLine two' }), 'Line one\nLine two');
  assert.equal(bodyOf({}), '');
});

test('at start the server adds only what is missing, and starts even if that fails', async () => {
  const { ensureTable } = require('../services/inbox');
  const ran = [];
  let closed = 0;
  const conn = { execute: async (sql) => { ran.push(sql); return { rows: [] }; }, close: async () => { closed += 1; } };
  assert.equal(await ensureTable(async () => conn), true);
  assert.equal(ran.length, 2);
  for (const sql of ran) assert.match(sql, /^CREATE (TABLE|INDEX) IF NOT EXISTS [^;]+$/);
  assert.equal(await ensureTable(async () => ({ ...conn, execute: async () => { throw new Error('no permission'); } })), false);
  assert.equal(closed, 2);
  assert.equal(await ensureTable(async () => { throw new Error('db down'); }), false);
});

test('the table in the full schema file is the same one', () => {
  const init = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'config', 'postgres-init.sql'), 'utf8').replace(/\r\n/g, '\n');
  for (const sql of require('../config/notificationsTable')) assert.ok(init.includes(`${sql};`));
});
