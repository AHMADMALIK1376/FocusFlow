// Reading an official public-holiday feed. The parsing is what matters here: the network
// side is one small function, and the feed itself cannot be reached from CI.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseIcs, holidaysIn, fetchHolidays, feedUrls, icsDate, dayBefore } = require('./holidayFeed');

// Shaped like a real Google holiday feed: folded lines, an escaped comma, a multi-day
// holiday with an exclusive DTEND, and an observance that is not a day off.
const FEED = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT',
  'DTSTART;VALUE=DATE:20261109',
  'DTEND;VALUE=DATE:20261110',
  'SUMMARY:Iqbal Day',
  'DESCRIPTION:Public holiday',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART;VALUE=DATE:20261225',
  'DTEND;VALUE=DATE:20261227',
  'SUMMARY:Quaid-e-Azam Day\\, Christmas',
  'DESCRIPTION:Public holiday',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART;VALUE=DATE:20260510',
  'SUMMARY:Mother',
  " 's Day",                        // folded: one leading space marks a continuation
  'DESCRIPTION:Observance',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART;VALUE=DATE:20250323',
  'SUMMARY:Pakistan Day',
  'DESCRIPTION:Public holiday',
  'END:VEVENT',
  'BEGIN:VEVENT',                   // no date: skipped rather than guessed at
  'SUMMARY:Something undated',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

test('a date and the day before it are read the iCalendar way', () => {
  assert.equal(icsDate('20261109'), '2026-11-09');
  assert.equal(icsDate('20261109T000000Z'), '2026-11-09');
  assert.equal(icsDate('nonsense'), null);
  assert.equal(dayBefore('2026-11-10'), '2026-11-09');
  assert.equal(dayBefore('2027-01-01'), '2026-12-31'); // across the year
  assert.equal(dayBefore('2026-03-01'), '2026-02-28');
});

test('every dated event is read, with folded lines joined and escapes undone', () => {
  const events = parseIcs(FEED);
  assert.equal(events.length, 4); // the undated one is left out
  const iqbal = events.find((e) => e.name === 'Iqbal Day');
  assert.deepEqual(iqbal, { startDate: '2026-11-09', endDate: '2026-11-09', name: 'Iqbal Day', observance: false });
  // A folded SUMMARY arrives whole, not cut in half.
  assert.ok(events.some((e) => e.name === "Mother's Day"));
  // An escaped comma is a comma.
  assert.ok(events.some((e) => e.name === 'Quaid-e-Azam Day, Christmas'));
});

test('DTEND is exclusive, so a two-day holiday ends on its real last day', () => {
  const twoDay = parseIcs(FEED).find((e) => e.name.startsWith('Quaid'));
  assert.equal(twoDay.startDate, '2026-12-25');
  assert.equal(twoDay.endDate, '2026-12-26'); // the feed says 27th; that is the day after
});

test('observances are not days off and are kept out', () => {
  const kept = holidaysIn(parseIcs(FEED), 2026);
  assert.deepEqual(kept.map((h) => h.name), ['Iqbal Day', 'Quaid-e-Azam Day, Christmas']);
  assert.ok(!kept.some((h) => h.name.includes('Mother')));
});

test('only the year asked for comes back, oldest first', () => {
  assert.deepEqual(holidaysIn(parseIcs(FEED), 2025).map((h) => h.startDate), ['2025-03-23']);
  assert.deepEqual(holidaysIn(parseIcs(FEED), 2030), []);
});

test('rubbish in gives nothing out rather than throwing', () => {
  for (const bad of ['', null, undefined, 'not an ics file at all', 'BEGIN:VEVENT\nEND:VEVENT']) {
    assert.deepEqual(parseIcs(bad), []);
  }
});

test('the feeds are tried in turn until one answers something readable', async () => {
  const tried = [];
  const get = async (url) => {
    tried.push(url);
    if (tried.length < 3) throw new Error('Feed answered 404');
    return FEED;
  };
  const res = await fetchHolidays(2026, { get, urls: ['a', 'b', 'c'] });
  assert.deepEqual(tried, ['a', 'b', 'c']);
  assert.equal(res.url, 'c');
  assert.deepEqual(res.holidays.map((h) => h.name), ['Iqbal Day', 'Quaid-e-Azam Day, Christmas']);
});

test('a feed that answers but holds no events is passed over, not accepted as empty', async () => {
  const get = async (url) => (url === 'empty' ? 'BEGIN:VCALENDAR\r\nEND:VCALENDAR' : FEED);
  const res = await fetchHolidays(2026, { get, urls: ['empty', 'real'] });
  assert.equal(res.url, 'real');
});

test('when no feed can be read, the error says what was tried', async () => {
  const get = async () => { throw new Error('Feed timed out'); };
  await assert.rejects(
    () => fetchHolidays(2026, { get, urls: ['a', 'b'] }),
    (err) => {
      assert.match(err.message, /No holiday feed could be read/);
      assert.equal(err.tried.length, 2);
      assert.match(err.tried[0], /Feed timed out/);
      return true;
    }
  );
});

test('HOLIDAY_FEED_URL replaces the built-in list entirely', () => {
  const before = process.env.HOLIDAY_FEED_URL;
  assert.ok(feedUrls().length > 1);
  process.env.HOLIDAY_FEED_URL = 'https://example.test/pk.ics';
  assert.deepEqual(feedUrls(), ['https://example.test/pk.ics']);
  process.env.HOLIDAY_FEED_URL = '   ';          // blank is not an override
  assert.ok(feedUrls().length > 1);
  if (before === undefined) delete process.env.HOLIDAY_FEED_URL; else process.env.HOLIDAY_FEED_URL = before;
});
