const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// A fake database connection, put in place of config/database before the controller loads
// (same pattern as preferencesController.test.js).
let rows;
let deleteAffected;
let calls;
const dbPath = path.join(__dirname, '..', 'config', 'database.js');
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    getConnection: async () => ({
      execute: async (sql, params) => {
        calls.push({ sql, params });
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
  assert.deepEqual(res.body, [{ id: 'o1', startDate: '2026-12-01', endDate: '2026-12-14', kind: 'exam_period', label: 'Midterms', source: 'manual', createdAt: '2026-11-01' }]);
  const select = calls.find((c) => /SELECT/.test(c.sql));
  assert.equal(select.params.userId, 'u1');
  assert.equal(select.params.from, '2026-12-01');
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
