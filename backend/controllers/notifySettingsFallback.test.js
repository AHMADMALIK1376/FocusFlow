// Saving reminder settings must keep working on a database where
// scripts/migrate-calendar-overrides.js has not been run yet: the two evening check-in
// columns are simply left out of the write, instead of the whole save failing.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

let calls;
// 'ok' — the migration has been run; 'missing' — it has not; 'dead' — the database is down.
let mode = 'ok';
const dbPath = path.join(__dirname, '..', 'config', 'database.js');
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    getConnection: async () => ({
      execute: async (sql, params) => {
        calls.push({ sql, params });
        if (mode === 'dead') {
          const err = new Error('connection lost');
          err.code = '08006';
          throw err;
        }
        if (mode === 'missing' && /checkin_enabled/.test(sql)) {
          const err = new Error('column "checkin_enabled" of relation "notification_settings" does not exist');
          err.code = '42703';
          throw err;
        }
        if (/^\s*SELECT/i.test(sql)) return { rows: [] };
        return { rows: [], rowCount: 1 };
      },
      close: async () => { calls.push({ closed: true }); },
    }),
  },
};
const { updateSettings } = require('./notifyController');

function fakeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}
const save = async (body) => {
  calls = [];
  const res = fakeRes();
  await updateSettings({ user: { userId: 'u1' }, body }, res);
  return res;
};
const writes = () => calls.filter((c) => c.sql && /INSERT INTO NOTIFICATION_SETTINGS/.test(c.sql));

test('with the migration run, the check-in columns are written once', async () => {
  mode = 'ok';
  const res = await save({ checkinEnabled: true, checkinTime: '22:15' });
  assert.equal(res.statusCode, 200);
  const w = writes();
  assert.equal(w.length, 1);
  assert.match(w[0].sql, /checkin_enabled/);
  assert.equal(w[0].params.checkinTime, '22:15');
});

test('without the migration, the save is retried without those columns and still succeeds', async () => {
  mode = 'missing';
  const res = await save({ digestTime: '07:30' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { success: true });
  const w = writes();
  assert.equal(w.length, 2);                        // the first attempt, then the fallback
  assert.doesNotMatch(w[1].sql, /checkin_enabled/); // everything else is still saved
  assert.match(w[1].sql, /digest_time/);
  assert.equal(w[1].params.digestTime, '07:30');
  assert.ok(calls.some((c) => c.closed), 'the connection is still closed');
});

test('a database error that is not a missing column is not swallowed by the fallback', async () => {
  mode = 'dead';
  const res = await save({});
  assert.equal(res.statusCode, 500);
  assert.equal(writes().length, 0); // it failed on the read, long before any retry
});

test('an invalid check-in time is refused before anything is written', async () => {
  mode = 'ok';
  const res = await save({ checkinTime: '25:99' });
  assert.equal(res.statusCode, 400);
  assert.equal(writes().length, 0);
});
