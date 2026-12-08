// Which public holiday feed actually works, and what it says. Run this from a machine
// with ordinary internet access — it needs no database and changes nothing.
//
//   node backend/scripts/check-holiday-feed.js            (this year)
//   node backend/scripts/check-holiday-feed.js 2027       (another year)
//   HOLIDAY_FEED_URL=https://… node backend/scripts/check-holiday-feed.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { parseIcs, holidaysIn, getText, feedUrls } = require('../services/holidayFeed');

const year = Number(process.argv[2]) || new Date().getFullYear();

(async () => {
  const urls = feedUrls();
  console.log(`Looking for ${year} holidays. Trying ${urls.length} feed${urls.length === 1 ? '' : 's'}.\n`);
  for (const url of urls) {
    process.stdout.write(`${url}\n  `);
    try {
      const events = parseIcs(await getText(url));
      if (!events.length) { console.log('answered, but held no events\n'); continue; }
      const holidays = holidaysIn(events, year);
      console.log(`WORKS — ${events.length} events in the feed, ${holidays.length} day(s) off in ${year}:\n`);
      for (const h of holidays) {
        const span = h.startDate === h.endDate ? h.startDate : `${h.startDate} to ${h.endDate}`;
        console.log(`    ${span}  ${h.name}`);
      }
      console.log('\nThis is the one FocusFlow will use. Nothing else to do.');
      return;
    } catch (err) {
      console.log(`no — ${err.message}\n`);
    }
  }
  console.log('None of them worked.');
  console.log('If you have a feed URL of your own, put it in backend/.env as HOLIDAY_FEED_URL and run this again.');
  process.exit(1);
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
