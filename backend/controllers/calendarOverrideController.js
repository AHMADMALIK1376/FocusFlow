// A user-marked (or auto-imported) date range that changes how reminders behave that
// day: a holiday/no-class day silences class & attendance prompts; an exam_period
// silences the regular "did you attend [class]?" prompt and asks about that day's
// paper(s) instead (see utils/reminders.js computeDue + overrideFor).
const { getConnection } = require('../config/database');
const { generateId } = require('../utils/helpers');
const { fetchHolidays } = require('../services/holidayFeed');

// substitute_day is the opposite of the others: classes DO happen that date, taken from
// another weekday. When a holiday kills a Monday, the university runs Monday's timetable
// on the Saturday — so that Saturday "follows Monday".
const KINDS = ['holiday', 'exam_period', 'no_class', 'substitute_day'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Postgres: relation does not exist — the migration has not been run yet.
const MISSING_TABLE = '42P01';

function toOverride(r) {
  return {
    id: r.OVERRIDE_ID,
    startDate: r.START_DATE,
    endDate: r.END_DATE,
    kind: r.KIND,
    label: r.LABEL || '',
    followsWeekday: r.FOLLOWS_WEEKDAY || null,
    source: r.SOURCE || 'manual',
    createdAt: r.CREATED_AT,
  };
}

// Write one override. Shared with the nightly check-in's answer page
// (controllers/notifyController.js), which creates them without a login.
async function insertOverride(connection, userId, { startDate, endDate, kind, label, followsWeekday, source = 'manual' }) {
  const id = generateId();
  await connection.execute(
    `INSERT INTO CALENDAR_OVERRIDES (override_id, user_id, start_date, end_date, kind, label, follows_weekday, source)
     VALUES (:id, :userId, CAST(:startDate AS DATE), CAST(:endDate AS DATE), :kind, :label, :followsWeekday, :source)`,
    { id, userId, startDate, endDate, kind, label: label || null, followsWeekday: followsWeekday || null, source }
  );
  return id;
}

// A real calendar date written as YYYY-MM-DD, or null. The round trip rejects both a
// wrong shape and a date that does not exist (2026-02-30). It matters that this is strict:
// the dates reach Postgres as CAST(:d AS DATE), which also accepts 'infinity', 'today' and
// other inputs of its own — and a row from -infinity to infinity would silence every
// reminder, for ever, from one link.
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
function realDate(value) {
  const s = String(value);
  if (!ISO_DATE.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}

// Long enough for a whole academic year off, short enough that a mistake (or a stolen
// answer link) cannot turn the reminders off permanently.
const MAX_SPAN_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

// What is wrong with a proposed override, or null when it is fine.
function overrideProblem({ startDate, endDate, kind, followsWeekday }) {
  if (!startDate || !endDate) return 'startDate and endDate are required.';
  if (!KINDS.includes(kind)) return `kind must be one of: ${KINDS.join(', ')}.`;
  const from = realDate(startDate);
  const to = realDate(endDate);
  if (!from || !to) return 'Dates must be real calendar dates, written as YYYY-MM-DD.';
  if (to < from) return 'endDate cannot be before startDate.';
  if ((to - from) / DAY_MS > MAX_SPAN_DAYS) return `A range cannot be longer than ${MAX_SPAN_DAYS} days.`;
  if (kind === 'substitute_day') {
    if (!WEEKDAYS.includes(followsWeekday)) return `followsWeekday must be one of: ${WEEKDAYS.join(', ')}.`;
    // One date at a time. A weekend that takes Monday's classes on the Saturday and
    // Tuesday's on the Sunday is two entries, and saying "Sat to Sun both follow Monday"
    // is almost always a mistake rather than what the university actually did.
    if (startDate !== endDate) return 'A substitute day covers a single date — add one for each day.';
  }
  return null;
}

// GET /api/calendar-overrides (optional ?from=&to= to only list ones overlapping a range)
exports.list = async (req, res) => {
  let connection;
  try {
    connection = await getConnection();
    const { from, to } = req.query;
    const where = ['user_id = :userId'];
    const binds = { userId: req.user.userId };
    if (from) { where.push('end_date >= CAST(:from AS DATE)'); binds.from = from; }
    if (to) { where.push('start_date <= CAST(:to AS DATE)'); binds.to = to; }
    // follows_weekday arrived after the table did, so a half-migrated database is asked
    // again without it (42703 = no such column) rather than failing the whole list.
    const run = (withFollows) => connection.execute(
      `SELECT override_id, TO_CHAR(start_date,'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date,'YYYY-MM-DD') AS end_date, kind, label${withFollows ? ', follows_weekday' : ''}, source, created_at
       FROM CALENDAR_OVERRIDES WHERE ${where.join(' AND ')}
       ORDER BY start_date DESC`,
      binds
    );
    let result;
    try {
      result = await run(true);
    } catch (err) {
      if (!err || err.code !== '42703') throw err;
      result = await run(false);
    }
    res.json(result.rows.map(toOverride));
  } catch (err) {
    // The table arrives with scripts/migrate-calendar-overrides.js. Until it is run there
    // is simply nothing marked, which is the truth, rather than a broken page.
    if (err && err.code === MISSING_TABLE) return res.json([]);
    console.error('List calendar overrides error:', err);
    res.status(500).json({ error: 'Failed to load calendar overrides.' });
  } finally {
    if (connection) await connection.close();
  }
};

// POST /api/calendar-overrides  { startDate, endDate, kind, label? }
exports.create = async (req, res) => {
  let connection;
  try {
    const { startDate, endDate, kind, label, followsWeekday } = req.body || {};
    const problem = overrideProblem({ startDate, endDate, kind, followsWeekday });
    if (problem) return res.status(400).json({ error: problem });
    connection = await getConnection();
    const id = await insertOverride(connection, req.user.userId, { startDate, endDate, kind, label, followsWeekday });
    res.status(201).json({ id, startDate, endDate, kind, label: label || '', followsWeekday: followsWeekday || null, source: 'manual' });
  } catch (err) {
    if (err && err.code === MISSING_TABLE) {
      return res.status(503).json({ error: 'Days off need a database update: run scripts/migrate-calendar-overrides.js.' });
    }
    console.error('Create calendar override error:', err);
    res.status(500).json({ error: 'Failed to create calendar override.' });
  } finally {
    if (connection) await connection.close();
  }
};

// DELETE /api/calendar-overrides/:id
exports.remove = async (req, res) => {
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `DELETE FROM CALENDAR_OVERRIDES WHERE override_id = :id AND user_id = :userId`,
      { id: req.params.id, userId: req.user.userId }
    );
    if (!result.rowsAffected) return res.status(404).json({ error: 'Override not found.' });
    res.json({ success: true });
  } catch (err) {
    console.error('Remove calendar override error:', err);
    res.status(500).json({ error: 'Failed to remove calendar override.' });
  } finally {
    if (connection) await connection.close();
  }
};

// POST /api/calendar-overrides/import-holidays  { year }
// Official public holidays from a free public feed. Only ever adds days that are not
// already marked: anything the student put there by hand wins, and an imported day can be
// deleted like any other. It cannot know about paper periods, a university's own breaks,
// or a day called off for rain — those stay manual, which is the whole point of the
// evening check-in.
exports.importHolidays = async (req, res) => {
  let connection;
  try {
    const year = Number(req.body && req.body.year) || new Date().getFullYear();
    if (year < 2000 || year > 2100) return res.status(400).json({ error: 'year must be a real year.' });

    let found;
    try {
      found = await fetchHolidays(year);
    } catch (err) {
      console.error('Holiday feed error:', err.message, err.tried || '');
      return res.status(502).json({ error: 'Could not read the public holiday calendar right now. Try again later, or add the days by hand.' });
    }

    connection = await getConnection();
    const existing = await connection.execute(
      `SELECT TO_CHAR(start_date,'YYYY-MM-DD') AS start_date, TO_CHAR(end_date,'YYYY-MM-DD') AS end_date
       FROM CALENDAR_OVERRIDES WHERE user_id = :userId`,
      { userId: req.user.userId }
    );
    const taken = new Set();
    for (const r of existing.rows) {
      for (const d = new Date(`${r.START_DATE}T00:00:00Z`); d <= new Date(`${r.END_DATE}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
        taken.add(d.toISOString().slice(0, 10));
      }
    }

    const added = [];
    const skipped = [];
    for (const h of found.holidays) {
      if (taken.has(h.startDate) || taken.has(h.endDate)) { skipped.push(h.name); continue; }
      await insertOverride(connection, req.user.userId, {
        startDate: h.startDate, endDate: h.endDate, kind: 'holiday', label: h.name.slice(0, 200), source: 'auto_google_pk',
      });
      taken.add(h.startDate);
      added.push({ name: h.name, startDate: h.startDate, endDate: h.endDate });
    }
    res.json({ year, added, skipped, source: found.url });
  } catch (err) {
    if (err && err.code === MISSING_TABLE) {
      return res.status(503).json({ error: 'Days off need a database update: run scripts/migrate-calendar-overrides.js.' });
    }
    console.error('Import holidays error:', err);
    res.status(500).json({ error: 'Failed to import the holidays.' });
  } finally {
    if (connection) await connection.close();
  }
};

exports.KINDS = KINDS;
exports.WEEKDAYS = WEEKDAYS;
exports.insertOverride = insertOverride;
exports.overrideProblem = overrideProblem;
