// The evening "anything different about tomorrow?" question: the page it opens, and what
// answering it writes. Creating an override here needs no login — the signed link is the
// credential, exactly like the attendance and submit questions.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { db, reset, TOKENS, get, post } = require('./notifyPages.helpers');
const notify = require('./notifyController');

beforeEach(reset);

const inserted = () => db.calls.find((c) => c.sql && /INSERT INTO CALENDAR_OVERRIDES/i.test(c.sql));
const closed = () => db.calls.some((c) => c.closed);

test('the question page offers a normal day, and a range with a name for days off', async () => {
  const res = await get(notify, { t: TOKENS.day });
  assert.equal(res.statusCode, 200);
  assert.match(res.sent, /Anything different about Wednesday 7 October\?/);
  assert.match(res.sent, /name="a" value="normal"/);
  assert.match(res.sent, /name="a" value="mark"/);
  // All three kinds, and both dates defaulted to the day being asked about.
  for (const kind of ['holiday', 'exam_period', 'no_class']) assert.match(res.sent, new RegExp(`value="${kind}"`));
  assert.match(res.sent, /id="from" name="from" type="date" value="2026-10-07"/);
  assert.match(res.sent, /id="to" name="to" type="date" value="2026-10-07"/);
});

test('"normal classes" stores nothing', async () => {
  const res = await post(notify, { t: TOKENS.day, a: 'normal' });
  assert.equal(res.statusCode, 200);
  assert.match(res.sent, /stays a normal class day/);
  assert.equal(inserted(), undefined);
  assert.equal(closed(), true);
});

test('marking a holiday writes one override for the signed-in student', async () => {
  const res = await post(notify, { t: TOKENS.day, a: 'mark', kind: 'holiday', from: '2026-11-09', to: '2026-11-09', label: 'Iqbal Day' });
  assert.equal(res.statusCode, 200);
  const ins = inserted();
  assert.ok(ins);
  assert.equal(ins.params.userId, 'u1');     // from the token, never from the form
  assert.equal(ins.params.kind, 'holiday');
  assert.equal(ins.params.startDate, '2026-11-09');
  assert.equal(ins.params.endDate, '2026-11-09');
  assert.equal(ins.params.label, 'Iqbal Day');
  assert.equal(ins.params.source, 'manual');
  assert.match(res.sent, /Monday 9 November/);
  assert.match(res.sent, /Iqbal Day/);
});

test('a paper period over several days reads as a span, and an unnamed one gets plain words', async () => {
  const res = await post(notify, { t: TOKENS.day, a: 'mark', kind: 'exam_period', from: '2026-12-01', to: '2026-12-12' });
  assert.equal(res.statusCode, 200);
  assert.equal(inserted().params.label, null);
  assert.match(res.sent, /Tuesday 1 December to Saturday 12 December/);
  assert.match(res.sent, /Papers/);
});

test('the dates fall back to the day asked about when the form sends none', async () => {
  await post(notify, { t: TOKENS.day, a: 'mark', kind: 'no_class' });
  assert.equal(inserted().params.startDate, '2026-10-07');
  assert.equal(inserted().params.endDate, '2026-10-07');
});

test('a bad kind, a backwards range or a stray answer saves nothing', async () => {
  let res = await post(notify, { t: TOKENS.day, a: 'mark', kind: 'eid', from: '2026-11-09', to: '2026-11-09' });
  assert.equal(res.statusCode, 400);
  assert.equal(inserted(), undefined);

  reset();
  res = await post(notify, { t: TOKENS.day, a: 'mark', kind: 'holiday', from: '2026-11-09', to: '2026-11-02' });
  assert.equal(res.statusCode, 400);
  assert.equal(inserted(), undefined);

  reset();
  res = await post(notify, { t: TOKENS.day, a: 'maybe' });
  assert.equal(res.statusCode, 400);
  assert.equal(inserted(), undefined);
});

test('the no-login link cannot write a date Postgres would read as infinity', async () => {
  // The link is the credential and lasts three days, so a forwarded or leaked email must
  // not be able to switch every reminder off for ever.
  for (const bad of ['infinity', '-infinity', 'today', 'epoch', '2026-02-30']) {
    const res = await post(notify, { t: TOKENS.day, a: 'mark', kind: 'holiday', from: bad, to: '2026-11-09' });
    assert.equal(res.statusCode, 400, `${bad} should be refused`);
    assert.equal(inserted(), undefined, `${bad} must write nothing`);
    reset();
  }
});

test('the no-login link cannot mark a century off either', async () => {
  const res = await post(notify, { t: TOKENS.day, a: 'mark', kind: 'holiday', from: '2026-01-01', to: '2126-01-01' });
  assert.equal(res.statusCode, 400);
  assert.equal(inserted(), undefined);
});

test('a very long name is cut to what the column holds', async () => {
  await post(notify, { t: TOKENS.day, a: 'mark', kind: 'holiday', from: '2026-11-09', to: '2026-11-09', label: 'x'.repeat(300) });
  assert.equal(inserted().params.label.length, 100);
});
