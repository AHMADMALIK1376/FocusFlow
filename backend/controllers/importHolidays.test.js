// Importing official public holidays. The rule that matters: anything already marked wins,
// so an import never quietly overwrites what the student put there by hand.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

let calls;
let existingRows = [];
const dbPath = path.join(__dirname, '..', 'config', 'database.js');
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    getConnection: async () => ({
      execute: async (sql, params) => {
        calls.push({ sql, params });
        if (/^\s*SELECT/i.test(sql)) return { rows: existingRows };
        return { rows: [], rowsAffected: 1 };
      },
      close: async () => { calls.push({ closed: true }); },
    }),
  },
};

// The feed itself cannot be reached from CI, so it is stood in for.
const feedPath = path.join(__dirname, '..', 'services', 'holidayFeed.js');
const realFeed = require(feedPath);
let feedAnswer;
require.cache[feedPath].exports = { ...realFeed, fetchHolidays: async () => feedAnswer() };

const controller = require('./calendarOverrideController');

function fakeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}
async function importYear(year = 2026) {
  calls = [];
  const res = fakeRes();
  await controller.importHolidays({ user: { userId: 'u1' }, body: { year } }, res);
  return res;
}
const inserts = () => calls.filter((c) => c.sql && /INSERT INTO CALENDAR_OVERRIDES/.test(c.sql));

const HOLIDAYS = [
  { startDate: '2026-03-23', endDate: '2026-03-23', name: 'Pakistan Day' },
  { startDate: '2026-11-09', endDate: '2026-11-09', name: 'Iqbal Day' },
  { startDate: '2026-12-25', endDate: '2026-12-26', name: 'Quaid-e-Azam Day' },
];
const feedOk = () => ({ url: 'https://example.test/pk.ics', holidays: HOLIDAYS, events: 3 });

test('each holiday is stored once, with its name and its real span', async () => {
  existingRows = [];
  feedAnswer = feedOk;
  const res = await importYear();
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.added.length, 3);
  assert.deepEqual(res.body.skipped, []);

  const rows = inserts();
  assert.equal(rows.length, 3);
  assert.equal(rows[0].params.userId, 'u1');
  assert.equal(rows[0].params.kind, 'holiday');
  assert.equal(rows[0].params.label, 'Pakistan Day');
  assert.equal(rows[0].params.source, 'auto_google_pk'); // so an import is tellable later
  // A two-day holiday keeps both ends.
  const quaid = rows.find((r) => r.params.label === 'Quaid-e-Azam Day');
  assert.equal(quaid.params.startDate, '2026-12-25');
  assert.equal(quaid.params.endDate, '2026-12-26');
});

test('a day already marked by hand is left exactly as it is', async () => {
  // The student marked 9 November himself, and a paper period covering 23 March.
  existingRows = [
    { START_DATE: '2026-11-09', END_DATE: '2026-11-09' },
    { START_DATE: '2026-03-20', END_DATE: '2026-03-28' },
  ];
  feedAnswer = feedOk;
  const res = await importYear();
  assert.deepEqual(res.body.skipped.sort(), ['Iqbal Day', 'Pakistan Day']);
  assert.deepEqual(res.body.added.map((a) => a.name), ['Quaid-e-Azam Day']);
  assert.equal(inserts().length, 1); // nothing was written over
});

test('importing twice adds nothing the second time', async () => {
  existingRows = [];
  feedAnswer = feedOk;
  await importYear();
  // Second run: everything from the first is now there.
  existingRows = HOLIDAYS.map((h) => ({ START_DATE: h.startDate, END_DATE: h.endDate }));
  const again = await importYear();
  assert.deepEqual(again.body.added, []);
  assert.equal(again.body.skipped.length, 3);
  assert.equal(inserts().length, 0);
});

test('a feed that cannot be read says so plainly and writes nothing', async () => {
  existingRows = [];
  feedAnswer = () => { const e = new Error('No holiday feed could be read.'); e.tried = ['a — 404']; throw e; };
  const res = await importYear();
  assert.equal(res.statusCode, 502);
  assert.match(res.body.error, /add the days by hand/);
  assert.equal(inserts().length, 0);
});

test('a year that is not a year is refused', async () => {
  feedAnswer = feedOk;
  for (const bad of [1066, 3000, -1]) {
    calls = [];
    const res = fakeRes();
    await controller.importHolidays({ user: { userId: 'u1' }, body: { year: bad } }, res);
    assert.equal(res.statusCode, 400, `${bad} should be refused`);
  }
});

test('with no year given it imports the year we are in', async () => {
  existingRows = [];
  feedAnswer = feedOk;
  calls = [];
  const res = fakeRes();
  await controller.importHolidays({ user: { userId: 'u1' }, body: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.year, new Date().getFullYear());
});
