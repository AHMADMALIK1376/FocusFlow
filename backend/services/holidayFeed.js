// Official public holidays, read from a public iCalendar feed (no sign-in, no API key,
// nothing paid). Google publishes one per country; the naming has changed over the years,
// so a few known shapes are tried in turn and HOLIDAY_FEED_URL overrides them all.
//
// This can only ever cover *official* holidays. It cannot know about paper periods, a
// university's own breaks, or a day called off for rain — those stay marked by hand, and
// an imported day can be deleted like any other.
const https = require('https');

const PK_FEEDS = [
  'https://calendar.google.com/calendar/ical/en.pk.official%23holiday%40group.v.calendar.google.com/public/basic.ics',
  'https://calendar.google.com/calendar/ical/en.pakistan%23holiday%40group.v.calendar.google.com/public/basic.ics',
  'https://calendar.google.com/calendar/ical/en.pk%23holiday%40group.v.calendar.google.com/public/basic.ics',
];

// The feeds to try, best first. One URL in HOLIDAY_FEED_URL replaces the list.
function feedUrls() {
  const override = String(process.env.HOLIDAY_FEED_URL || '').trim();
  return override ? [override] : PK_FEEDS;
}

// iCalendar folds long lines: a line beginning with a space or tab continues the one
// before it. Unfold before reading anything, or a long SUMMARY arrives cut in half.
function unfold(text) {
  return String(text || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
}

// "20261109" -> "2026-11-09". Also accepts the date-time form, whose date part is the same.
function icsDate(value) {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(String(value || '').trim());
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

// One day back from a date, as a string. DTEND in iCalendar is exclusive: a single-day
// holiday on the 9th is written as ending on the 10th.
function dayBefore(date) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// Escaped text in iCalendar: \, \; \n and a literal backslash.
function unescapeText(s) {
  return String(s || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
}

// Every dated event in an ICS feed, as { startDate, endDate, name, observance }.
// Anything without a date or a name is skipped rather than guessed at.
function parseIcs(text) {
  const body = unfold(text);
  const out = [];
  for (const chunk of body.split('BEGIN:VEVENT').slice(1)) {
    const block = chunk.split('END:VEVENT')[0];
    const field = (name) => {
      const m = new RegExp(`^${name}(?:;[^:\\n]*)?:(.*)$`, 'mi').exec(block);
      return m ? m[1].trim() : null;
    };
    const startDate = icsDate(field('DTSTART'));
    const name = unescapeText(field('SUMMARY'));
    if (!startDate || !name) continue;
    const rawEnd = icsDate(field('DTEND'));
    const endDate = rawEnd && rawEnd > startDate ? dayBefore(rawEnd) : startDate;
    // Google marks the days that are not actually days off, such as Mother's Day, as
    // observances. Those are kept out: marking one would silence real classes.
    const observance = /observance/i.test(field('DESCRIPTION') || '');
    out.push({ startDate, endDate, name, observance });
  }
  return out;
}

// The holidays of one year, days off only, oldest first.
function holidaysIn(events, year) {
  const y = String(year);
  return events
    .filter((e) => !e.observance && e.startDate.slice(0, 4) === y)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

// GET a URL as text. Plain https, no dependency, with a timeout so a hanging feed cannot
// hold a request open.
function getText(url, { timeoutMs = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'FocusFlow' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(getText(res.headers.location, { timeoutMs }));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`Feed answered ${res.statusCode}`));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve(body));
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error('Feed timed out')));
    req.on('error', reject);
  });
}

// Try each known feed until one answers with something that parses. Returns the holidays
// for the year and the URL that worked, so the caller can say where they came from.
async function fetchHolidays(year, { get = getText, urls = feedUrls() } = {}) {
  const tried = [];
  for (const url of urls) {
    try {
      const events = parseIcs(await get(url));
      if (events.length) return { url, holidays: holidaysIn(events, year), events: events.length };
      tried.push(`${url} — no events in the feed`);
    } catch (err) {
      tried.push(`${url} — ${err.message}`);
    }
  }
  const err = new Error('No holiday feed could be read.');
  err.tried = tried;
  throw err;
}

module.exports = { parseIcs, holidaysIn, fetchHolidays, feedUrls, getText, PK_FEEDS, unfold, icsDate, dayBefore };
