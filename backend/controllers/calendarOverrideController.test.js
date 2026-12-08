const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// A fake database connection, put in place of config/database before the controller loads
// (same pattern as preferencesController.test.js).
let rows;
let deleteAffected;
let calls;
let missingTable = false; // the migration has not been run on this database
const dbPath = path.join(__dirname, '..', 'config', 'database.js');
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    getConnection: async () => ({
      execute: async (sql, params) => {
        calls.push({ sql, params });
        if (missingTable) {
          const err = new Error('relation "calendar_overrides" does not exist');
          err.code = '42P01';
          throw err;
        }
        if (/^\s*SELECT/i.test(sql)) return { rows: rows || [] };
        if (/^\s*DELETE/i.test(sql)) return { rowsAffected: deleteAffected };
        return { rows: [], rowsAffected: 1 };
      },
      close: async () => { calls.push({ closed: true }); },
    }),
  },
};
const controller = require('./calendarOverrideController');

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
const makeOverride = (over) => run(controller.create, { body: { startDate: '2026-11-09', endDate: '2026-11-09', kind: 'holiday', ...over } });
const inserted = () => calls.find((c) => c.sql && /INSERT INTO CALENDAR_OVERRIDES/.test(c.sql));

test('create requires startDate, endDate and a known kind', async () => {
  let res = await run(controller.create, { body: { endDate: '2026-11-10', kind: 'holiday' } });
  assert.equal(res.statusCode, 400);
  res = await run(controller.create, { body: { startDate: '2026-11-10', endDate: '2026-11-10', kind: 'eid' } });
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /kind must be one of/);
});

test('create rejects an end date before the start date', async () => {
  const res = await run(controller.create, { body: { startDate: '2026-11-10', endDate: '2026-11-05', kind: 'holiday' } });
  assert.equal(res.statusCode, 400);
});

test('create inserts a row scoped to the user and returns it', async () => {
  const res = await run(controller.create, { body: { startDate: '2026-11-09', endDate: '2026-11-09', kind: 'holiday', label: 'Iqbal Day' } });
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.kind, 'holiday');
  assert.equal(res.body.label, 'Iqbal Day');
  const insert = calls.find((c) => /INSERT INTO CALENDAR_OVERRIDES/.test(c.sql));
  assert.ok(insert);
  assert.equal(insert.params.userId, 'u1');
  assert.equal(insert.params.startDate, '2026-11-09');
});

test('create defaults a missing label to null, not an empty required field', async () => {
  const res = await run(controller.create, { body: { startDate: '2026-12-01', endDate: '2026-12-14', kind: 'exam_period' } });
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.label, '');
  const insert = calls.find((c) => /INSERT INTO CALENDAR_OVERRIDES/.test(c.sql));
  assert.equal(insert.params.label, null);
});

test('list scopes to the user and maps rows to the API shape', async () => {
  rows = [{ OVERRIDE_ID: 'o1', START_DATE: '2026-12-01', END_DATE: '2026-12-14', KIND: 'exam_period', LABEL: 'Midterms', SOURCE: 'manual', CREATED_AT: '2026-11-01' }];
  const res = await run(controller.list, { query: { from: '2026-12-01', to: '2026-12-31' } });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, [{ id: 'o1', startDate: '2026-12-01', endDate: '2026-12-14', kind: 'exam_period', label: 'Midterms', followsWeekday: null, source: 'manual', createdAt: '2026-11-01' }]);
  const select = calls.find((c) => /SELECT/.test(c.sql));
  assert.equal(select.params.userId, 'u1');
  assert.equal(select.params.from, '2026-12-01');
});

test('only real calendar dates written as YYYY-MM-DD are accepted', async () => {
  // Postgres would take every one of these as a date of its own, and a row from -infinity
  // to infinity would silence every reminder for ever.
  for (const bad of ['infinity', '-infinity', 'today', 'yesterday', 'epoch', 'now', '09/11/2026', '2026-11-9', '2026-13-01', '2026-02-30', '']) {
    const res = await makeOverride({ startDate: bad });
    assert.equal(res.statusCode, 400, `start ${JSON.stringify(bad)} should be refused`);
    assert.equal(calls.some((c) => c.sql && /INSERT/.test(c.sql)), false, `start ${JSON.stringify(bad)} must write nothing`);
    const res2 = await makeOverride({ endDate: bad });
    assert.equal(res2.statusCode, 400, `end ${JSON.stringify(bad)} should be refused`);
  }
  // A leap day is a real date and goes through.
  assert.equal((await makeOverride({ startDate: '2028-02-29', endDate: '2028-02-29' })).statusCode, 201);
});

test('a range cannot be stretched past a year, so one answer cannot mute reminders for ever', async () => {
  assert.equal((await makeOverride({ startDate: '2026-01-01', endDate: '2026-12-31' })).statusCode, 201); // 364 days
  const res = await makeOverride({ startDate: '2026-01-01', endDate: '2027-12-31' });
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /longer than 366 days/);
});

test('before the migration: listing says nothing is marked, and adding says what to run', async () => {
  missingTable = true;
  const list = await run(controller.list, {});
  assert.equal(list.statusCode, 200);
  assert.deepEqual(list.body, []);

  const create = await makeOverride({});
  assert.equal(create.statusCode, 503);
  assert.match(create.body.error, /migrate-calendar-overrides/);
  missingTable = false;
});

test('a substitute day needs a real weekday to follow', async () => {
  const sub = (over) => makeOverride({ kind: 'substitute_day', startDate: '2026-10-10', endDate: '2026-10-10', ...over });
  for (const bad of [undefined, '', 'Caturday', 'monday', 'Mon', 7]) {
    const res = await sub({ followsWeekday: bad });
    assert.equal(res.statusCode, 400, `${JSON.stringify(bad)} should be refused`);
    assert.match(res.body.error, /followsWeekday must be one of/);
  }
  const ok = await sub({ followsWeekday: 'Monday' });
  assert.equal(ok.statusCode, 201);
  assert.equal(ok.body.followsWeekday, 'Monday');
  assert.equal(inserted().params.followsWeekday, 'Monday');
});

test('a substitute day covers one date — a weekend takes two entries, not one range', async () => {
  // Saturday follows Monday and Sunday follows Tuesday, so one range over both would be
  // wrong whichever weekday it named.
  const res = await makeOverride({ kind: 'substitute_day', startDate: '2026-10-10', endDate: '2026-10-11', followsWeekday: 'Monday' });
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /single date/);
  assert.equal(inserted(), undefined);
});

test('the other kinds still need no weekday, and never store one', async () => {
  for (const kind of ['holiday', 'exam_period', 'no_class']) {
    const res = await makeOverride({ kind, startDate: '2026-11-09', endDate: '2026-11-09' });
    assert.equal(res.statusCode, 201, `${kind} should still be accepted on its own`);
    assert.equal(inserted().params.followsWeekday, null);
  }
});

test('remove deletes only the caller\'s own override, 404 when it is not theirs or does not exist', async () => {
  deleteAffected = 0;
  let res = await run(controller.remove, { params: { id: 'o-missing' } });
  assert.equal(res.statusCode, 404);

  deleteAffected = 1;
  res = await run(controller.remove, { params: { id: 'o1' } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  const del = calls.find((c) => /DELETE FROM CALENDAR_OVERRIDES/.test(c.sql));
  assert.equal(del.params.userId, 'u1');
  assert.equal(del.params.id, 'o1');
});
