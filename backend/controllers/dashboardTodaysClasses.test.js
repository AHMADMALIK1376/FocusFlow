const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// The dashboard's class folders show each class's course code, credit hours and attendance (matched by
// subject id), so the combined endpoint must send them with today's classes.
let classRows;
const dbPath = path.join(__dirname, '..', 'config', 'database.js');
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    getConnection: async () => ({
      execute: async (sql) => {
        if (sql.includes('FROM SUBJECT_SCHEDULE')) return { rows: classRows };
        if (sql.includes('pending_count')) return { rows: [{ PENDING_COUNT: 0 }] };
        return { rows: [] };
      },
      close: async () => {},
    }),
  },
};
const { getCompleteDashboard } = require('./dashboardController');

const run = async () => {
  const res = { body: null, json(b) { this.body = b; return this; }, status() { return this; } };
  const quiet = console.log;
  console.log = () => {};
  try { await getCompleteDashboard({ user: { userId: 'u1' } }, res); } finally { console.log = quiet; }
  return res.body;
};

test("today's classes carry the subject id, course code and credit hours", async () => {
  classRows = [{
    SUBJECT_ID: 's1', SUBJECT_NAME: 'Database Systems', CODE: 'CS301', CREDIT_HOURS: '3',
    COLOR: '#E86562', START_TIME: '09:00', END_TIME: '10:15', ROOM: '204', INSTRUCTOR: 'Dr. Farah',
  }];
  const body = await run();
  assert.equal(body.success, true);
  assert.deepEqual(body.data.todaysClasses[0], {
    subjectId: 's1', subject: 'Database Systems', code: 'CS301', creditHours: 3,
    startTime: '09:00', endTime: '10:15', room: '204', color: '#E86562', lecturer: 'Dr. Farah',
  });
});

test('a missing code or credit hours comes back as null, never as 0 or a blank', async () => {
  classRows = [
    { SUBJECT_ID: 's2', SUBJECT_NAME: 'OS', CODE: '', CREDIT_HOURS: null, START_TIME: '11:30' },
    { SUBJECT_ID: 's3', SUBJECT_NAME: 'SE', CODE: null, CREDIT_HOURS: 0, START_TIME: '14:00' },
  ];
  const [a, b] = (await run()).data.todaysClasses;
  assert.deepEqual([a.code, a.creditHours, b.code, b.creditHours], [null, null, null, null]);
});
