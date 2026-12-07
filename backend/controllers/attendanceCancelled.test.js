// "The class didn't happen": the third answer to an attendance question. The class was on
// the timetable and never took place, so it must not read as the student's absence.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { db, reset, TOKENS, get, post } = require('./notifyPages.helpers');
const notify = require('./notifyController');
const { summarize } = require('./subjectAttendanceController');

beforeEach(reset);

const saved = () => db.calls.find((c) => c.sql && /INSERT INTO SUBJECT_ATTENDANCE/.test(c.sql));
const reported = () => db.calls.some((c) => c.sql && /RETURNING notif_key/.test(c.sql));

test('a cancelled class is counted as neither attended nor missed', () => {
  const s = summarize([
    { status: 'Present' }, { status: 'Present' }, { status: 'Absent' },
    { status: 'Cancelled' }, { status: 'Cancelled' },
  ]);
  assert.equal(s.cancelled, 2);
  assert.equal(s.percentage, 67); // 2 of 3 real classes, not 2 of 5
  // Taking the cancelled ones away changes nothing about the percentage.
  assert.equal(summarize([{ status: 'Present' }, { status: 'Present' }, { status: 'Absent' }]).percentage, 67);
  // And it is kept apart from Excused, which is about the student, not the class.
  assert.equal(summarize([{ status: 'Excused' }, { status: 'Cancelled' }]).excused, 1);
  assert.equal(summarize([{ status: 'Excused' }, { status: 'Cancelled' }]).cancelled, 1);
});

test('the attendance question offers the third answer, and explains it does not count', async () => {
  const res = await get(notify, { t: TOKENS.att });
  assert.equal(res.statusCode, 200);
  assert.match(res.sent, /name="a" value="present"/);
  assert.match(res.sent, /name="a" value="absent"/);
  assert.match(res.sent, /name="a" value="cancelled"/);
  assert.match(res.sent, /not counted as a miss/i);
});

test('answering it stores Cancelled, never Absent', async () => {
  const res = await post(notify, { t: TOKENS.att, a: 'cancelled' });
  assert.equal(res.statusCode, 200);
  assert.equal(saved().params.status, 'Cancelled');
  assert.equal(saved().params.u, 'u1');   // the student comes from the token
  assert.equal(saved().params.d, '2026-10-06');
  assert.match(res.sent, /does not count as a miss/i);
});

test('a class that never happened sends no attendance report — there is nothing new to report', async () => {
  await post(notify, { t: TOKENS.att, a: 'cancelled' });
  assert.equal(reported(), false);
  // A real answer still does send one.
  reset();
  await post(notify, { t: TOKENS.att, a: 'present' });
  assert.equal(reported(), true);
});

test('Attended and Missed are untouched', async () => {
  let res = await post(notify, { t: TOKENS.att, a: 'present' });
  assert.equal(res.statusCode, 200);
  assert.equal(saved().params.status, 'Present');
  reset();
  res = await post(notify, { t: TOKENS.att, a: 'absent' });
  assert.equal(saved().params.status, 'Absent');
  reset();
  res = await post(notify, { t: TOKENS.att, a: 'maybe' });
  assert.equal(res.statusCode, 400);
  assert.equal(saved(), undefined);
});

// Answering from the phone's own button: the service worker (public/sw.js) shows a
// confirmation itself when, and only when, the reply carries a heading — because an
// attended/missed answer is followed by the attendance report push, and this one is not.
const fromPhone = async (a) => {
  const r = { statusCode: 200, body: null, sent: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  r.send = (b) => { r.sent = b; return r; };
  await notify.answer({ body: { t: TOKENS.att, a }, is: () => true }, r);
  return r;
};

test('a phone tap on "didn\'t happen" comes back with something to show, since no report follows', async () => {
  const res = await fromPhone('cancelled');
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.heading, 'Marked as not held');
  assert.match(res.body.detail, /does not count as a miss/i);
});

test('a phone tap on attended or missed sends no heading, because the report push confirms it', async () => {
  for (const a of ['present', 'absent']) {
    reset();
    const res = await fromPhone(a);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.heading, undefined, `${a} must leave the confirming to the report push`);
  }
});
