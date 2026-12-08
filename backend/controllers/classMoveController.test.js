// One class moved off its timetable slot for one date, and the clash check that goes
// with it: the thing the student currently does in his head when a teacher moves a class
// onto a day that is already running another weekday's timetable.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

let calls;
let rowsFor;          // decides what each query answers
let missingTable = false;
const dbPath = path.join(__dirname, '..', 'config', 'database.js');
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    getConnection: async () => ({
      execute: async (sql, params) => {
        calls.push({ sql, params });
        if (missingTable && /CLASS_MOVES/.test(sql)) {
          const err = new Error('relation "class_moves" does not exist');
          err.code = '42P01';
          throw err;
        }
        return rowsFor(sql);
      },
      close: async () => { calls.push({ closed: true }); },
    }),
  },
};
const controller = require('./classMoveController');

function fakeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}
async function run(fn, req) {
  calls = [];
  const res = fakeRes();
  await fn({ user: { userId: 'u1' }, params: {}, query: {}, ...req }, res);
  return res;
}
const inserted = () => calls.find((c) => c.sql && /INSERT INTO CLASS_MOVES/.test(c.sql));

// The student's timetable: two classes on Tuesday.
const TIMETABLE = [
  { SCHEDULE_ID: 'cc', NAME: 'Compiler Construction', DAY_OF_WEEK: 'Tuesday', START_TIME: '13:15', END_TIME: '15:20' },
  { SCHEDULE_ID: 'db', NAME: 'ADBMS Lab', DAY_OF_WEEK: 'Tuesday', START_TIME: '08:00', END_TIME: '11:05' },
];
// By default: the slot is owned, the timetable is the above, nothing else is marked.
const plainDb = (movedRows = []) => (sql) => {
  if (/FROM SUBJECT_SCHEDULE ss JOIN SUBJECTS s[\s\S]*schedule_id = :scheduleId/.test(sql)) return { rows: [{ SCHEDULE_ID: 'cc' }] };
  if (/SELECT ss.schedule_id, s.name/.test(sql)) return { rows: TIMETABLE };
  if (/FROM CLASS_MOVES/.test(sql) && /SELECT schedule_id/.test(sql)) return { rows: movedRows };
  if (/FROM CALENDAR_OVERRIDES/.test(sql)) return { rows: [] };
  return { rows: [], rowsAffected: 1 };
};

const move = (over) => run(controller.create, {
  body: { scheduleId: 'cc', fromDate: '2026-10-10', toDate: '2026-10-11', ...over },
});

test('a move needs a class, real dates and sane times', async () => {
  rowsFor = plainDb();
  assert.equal((await move({ scheduleId: '' })).statusCode, 400);
  for (const bad of ['infinity', 'today', '2026-02-30', '10/10/2026', '']) {
    assert.equal((await move({ fromDate: bad })).statusCode, 400, `fromDate ${bad}`);
    assert.equal((await move({ toDate: bad })).statusCode, 400, `toDate ${bad}`);
  }
  for (const bad of ['25:00', '9:00', 'noon', '12:60']) {
    assert.equal((await move({ startTime: bad })).statusCode, 400, `time ${bad}`);
  }
  const backwards = await move({ startTime: '12:00', endTime: '10:00' });
  assert.equal(backwards.statusCode, 400);
  assert.match(backwards.body.error, /endTime must be after startTime/);
});

test('a class that is not on this student\'s timetable is refused', async () => {
  rowsFor = (sql) => (/schedule_id = :scheduleId/.test(sql) ? { rows: [] } : plainDb()(sql));
  const res = await move({});
  assert.equal(res.statusCode, 404);
  assert.equal(inserted(), undefined);
});

test('a move is stored against the signed-in student, for one date', async () => {
  rowsFor = plainDb();
  const res = await move({ startTime: '10:00', endTime: '12:00', note: 'Sir moved it' });
  assert.equal(res.statusCode, 201);
  const ins = inserted();
  assert.equal(ins.params.userId, 'u1');
  assert.equal(ins.params.scheduleId, 'cc');
  assert.equal(ins.params.fromDate, '2026-10-10');
  assert.equal(ins.params.toDate, '2026-10-11');
  assert.equal(ins.params.startTime, '10:00');
  assert.equal(ins.params.note, 'Sir moved it');
  // Moving the same class again for the same date replaces it rather than stacking up.
  assert.match(ins.sql, /ON CONFLICT \(schedule_id, from_date\) DO UPDATE/);
});

test('leaving the new date out calls the class off for that date', async () => {
  rowsFor = plainDb();
  const res = await move({ toDate: undefined });
  assert.equal(res.statusCode, 201);
  assert.equal(inserted().params.toDate, null);
  assert.deepEqual(res.body.clashes, []); // nothing to clash with: it is not happening
});

test('a move onto a day that already has a class at that time is reported, not refused', async () => {
  // Sunday 11 Oct is already running Tuesday's timetable, and the teacher put Compiler
  // Construction at 09:00, on top of the lab that runs 08:00-11:05.
  rowsFor = (sql) => {
    if (/FROM CALENDAR_OVERRIDES/.test(sql)) return { rows: [{ FOLLOWS_WEEKDAY: 'Tuesday' }] };
    if (/FROM CLASS_MOVES/.test(sql) && /SELECT schedule_id/.test(sql)) {
      return { rows: [{ SCHEDULE_ID: 'cc', FROM_DATE: '2026-10-10', TO_DATE: '2026-10-11', START_TIME: '09:00', END_TIME: '10:30' }] };
    }
    return plainDb()(sql);
  };
  const res = await move({ startTime: '09:00', endTime: '10:30' });
  assert.equal(res.statusCode, 201);           // saved: the university did what it did
  assert.equal(res.body.clashes.length, 1);
  assert.deepEqual([res.body.clashes[0].a, res.body.clashes[0].b].sort(), ['ADBMS Lab', 'Compiler Construction']);
});

test('a move that lands on a free day reports no clash', async () => {
  rowsFor = (sql) => {
    if (/FROM CLASS_MOVES/.test(sql) && /SELECT schedule_id/.test(sql)) {
      return { rows: [{ SCHEDULE_ID: 'cc', FROM_DATE: '2026-10-10', TO_DATE: '2026-10-11', START_TIME: '09:00', END_TIME: '10:30' }] };
    }
    return plainDb()(sql);
  };
  // No substitute day, so Sunday runs nothing of its own.
  const res = await move({ startTime: '09:00', endTime: '10:30' });
  assert.equal(res.statusCode, 201);
  assert.deepEqual(res.body.clashes, []);
});

test('before the migration: listing is empty and saving says which script to run', async () => {
  missingTable = true;
  rowsFor = plainDb();
  const list = await run(controller.list, {});
  assert.equal(list.statusCode, 200);
  assert.deepEqual(list.body, []);
  const res = await move({});
  assert.equal(res.statusCode, 503);
  assert.match(res.body.error, /migrate-class-moves/);
  missingTable = false;
});

test('removing a move puts the class back, and only the student\'s own', async () => {
  rowsFor = () => ({ rows: [], rowsAffected: 0 });
  assert.equal((await run(controller.remove, { params: { id: 'nope' } })).statusCode, 404);
  rowsFor = () => ({ rows: [], rowsAffected: 1 });
  const ok = await run(controller.remove, { params: { id: 'm1' } });
  assert.equal(ok.statusCode, 200);
  const del = calls.find((c) => c.sql && /DELETE FROM CLASS_MOVES/.test(c.sql));
  assert.equal(del.params.userId, 'u1');
});
