// One class moved off its timetable slot for one date: a teacher who takes Saturday's
// class on the Sunday instead, or calls it off for that week only. The timetable itself
// is unchanged — a move is for one date, not for ever.
const { getConnection } = require('../config/database');
const { generateId } = require('../utils/helpers');
const { classesOn, clashesIn } = require('../utils/reminders');

const MISSING_TABLE = '42P01';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function realDate(value) {
  const s = String(value);
  if (!ISO_DATE.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}

function toMove(r) {
  return {
    id: r.MOVE_ID,
    scheduleId: r.SCHEDULE_ID,
    subjectName: r.NAME || '',
    fromDate: r.FROM_DATE,
    toDate: r.TO_DATE || null,
    startTime: r.START_TIME || null,
    endTime: r.END_TIME || null,
    note: r.NOTE || '',
  };
}

// What is wrong with a proposed move, or null when it is fine.
function moveProblem({ scheduleId, fromDate, toDate, startTime, endTime }) {
  if (!scheduleId) return 'scheduleId is required.';
  if (!realDate(fromDate)) return 'fromDate must be a real calendar date, written as YYYY-MM-DD.';
  if (toDate != null && !realDate(toDate)) return 'toDate must be a real calendar date, written as YYYY-MM-DD, or left out to call the class off.';
  for (const [name, t] of [['startTime', startTime], ['endTime', endTime]]) {
    if (t != null && t !== '' && !HHMM.test(String(t))) return `${name} must be a time written as HH:MM.`;
  }
  if (startTime && endTime && String(endTime) <= String(startTime)) return 'endTime must be after startTime.';
  return null;
}

// GET /api/class-moves?from=&to=
exports.list = async (req, res) => {
  let connection;
  try {
    connection = await getConnection();
    const { from, to } = req.query;
    const where = ['m.user_id = :userId'];
    const binds = { userId: req.user.userId };
    if (from) { where.push('(m.from_date >= CAST(:from AS DATE) OR m.to_date >= CAST(:from AS DATE))'); binds.from = from; }
    if (to) { where.push('(m.from_date <= CAST(:to AS DATE) OR m.to_date <= CAST(:to AS DATE))'); binds.to = to; }
    const result = await connection.execute(
      `SELECT m.move_id, m.schedule_id, s.name,
              TO_CHAR(m.from_date,'YYYY-MM-DD') AS from_date, TO_CHAR(m.to_date,'YYYY-MM-DD') AS to_date,
              m.start_time, m.end_time, m.note
       FROM CLASS_MOVES m
       JOIN SUBJECT_SCHEDULE ss ON ss.schedule_id = m.schedule_id
       JOIN SUBJECTS s ON s.subject_id = ss.subject_id
       WHERE ${where.join(' AND ')}
       ORDER BY m.from_date DESC`,
      binds
    );
    res.json(result.rows.map(toMove));
  } catch (err) {
    if (err && err.code === MISSING_TABLE) return res.json([]);
    console.error('List class moves error:', err);
    res.status(500).json({ error: 'Failed to load class moves.' });
  } finally {
    if (connection) await connection.close();
  }
};

// POST /api/class-moves  { scheduleId, fromDate, toDate?, startTime?, endTime?, note? }
// Answers with any clashes the move causes on its new date. A clash is reported, never
// refused: the student knows what their university actually did, and may want it recorded
// so the reminders are right even while the timetable disagrees with itself.
exports.create = async (req, res) => {
  let connection;
  try {
    const { scheduleId, fromDate, toDate, startTime, endTime, note } = req.body || {};
    const problem = moveProblem({ scheduleId, fromDate, toDate, startTime, endTime });
    if (problem) return res.status(400).json({ error: problem });
    connection = await getConnection();

    // The slot must be one of this student's own.
    const owned = await connection.execute(
      `SELECT ss.schedule_id FROM SUBJECT_SCHEDULE ss JOIN SUBJECTS s ON s.subject_id = ss.subject_id
       WHERE ss.schedule_id = :scheduleId AND s.user_id = :userId`,
      { scheduleId, userId: req.user.userId }
    );
    if (!owned.rows.length) return res.status(404).json({ error: 'That class is not on your timetable.' });

    const id = generateId();
    await connection.execute(
      `INSERT INTO CLASS_MOVES (move_id, user_id, schedule_id, from_date, to_date, start_time, end_time, note)
       VALUES (:id, :userId, :scheduleId, CAST(:fromDate AS DATE), CAST(:toDate AS DATE), :startTime, :endTime, :note)
       ON CONFLICT (schedule_id, from_date) DO UPDATE SET
         to_date = EXCLUDED.to_date, start_time = EXCLUDED.start_time,
         end_time = EXCLUDED.end_time, note = EXCLUDED.note`,
      {
        id, userId: req.user.userId, scheduleId, fromDate,
        toDate: toDate || null, startTime: startTime || null, endTime: endTime || null,
        note: (note || '').slice(0, 200) || null,
      }
    );
    res.status(201).json({ id, scheduleId, fromDate, toDate: toDate || null, clashes: await clashesOnDate(connection, req.user.userId, toDate) });
  } catch (err) {
    if (err && err.code === MISSING_TABLE) {
      return res.status(503).json({ error: 'Moved classes need a database update: run scripts/migrate-class-moves.js.' });
    }
    console.error('Create class move error:', err);
    res.status(500).json({ error: 'Failed to save that move.' });
  } finally {
    if (connection) await connection.close();
  }
};

// DELETE /api/class-moves/:id — the class goes back to its timetable slot.
exports.remove = async (req, res) => {
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `DELETE FROM CLASS_MOVES WHERE move_id = :id AND user_id = :userId`,
      { id: req.params.id, userId: req.user.userId }
    );
    if (!result.rowsAffected) return res.status(404).json({ error: 'That move no longer exists.' });
    res.json({ success: true });
  } catch (err) {
    console.error('Remove class move error:', err);
    res.status(500).json({ error: 'Failed to remove that move.' });
  } finally {
    if (connection) await connection.close();
  }
};

// Which classes end up on top of each other on a date, once the timetable, that date's
// calendar override and every move are taken together. This is the check the student
// would otherwise do by eye.
async function clashesOnDate(connection, userId, date) {
  if (!date || !realDate(date)) return [];
  const weekday = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

  const classes = await connection.execute(
    `SELECT ss.schedule_id, s.name, ss.day_of_week, ss.start_time, ss.end_time
     FROM SUBJECT_SCHEDULE ss JOIN SUBJECTS s ON s.subject_id = ss.subject_id
     WHERE s.user_id = :userId AND s.is_archived = 0`,
    { userId }
  );
  const moves = await connection.execute(
    `SELECT schedule_id, TO_CHAR(from_date,'YYYY-MM-DD') AS from_date, TO_CHAR(to_date,'YYYY-MM-DD') AS to_date, start_time, end_time
     FROM CLASS_MOVES WHERE user_id = :userId AND (from_date = CAST(:d AS DATE) OR to_date = CAST(:d AS DATE))`,
    { userId, d: date }
  );
  // A substitute day means this date runs another weekday's timetable.
  let runs = weekday;
  try {
    const ov = await connection.execute(
      `SELECT follows_weekday FROM CALENDAR_OVERRIDES
       WHERE user_id = :userId AND kind = 'substitute_day' AND start_date <= CAST(:d AS DATE) AND end_date >= CAST(:d AS DATE)`,
      { userId, d: date }
    );
    if (ov.rows.length && ov.rows[0].FOLLOWS_WEEKDAY) runs = ov.rows[0].FOLLOWS_WEEKDAY;
  } catch (err) {
    if (!err || (err.code !== MISSING_TABLE && err.code !== '42703')) throw err;
  }

  const onDate = classesOn(
    classes.rows.map((c) => ({ scheduleId: c.SCHEDULE_ID, name: String(c.NAME || '').trim(), day: c.DAY_OF_WEEK, start: c.START_TIME, end: c.END_TIME })),
    {
      date,
      weekday: runs,
      moves: moves.rows.map((m) => ({ scheduleId: m.SCHEDULE_ID, fromDate: m.FROM_DATE, toDate: m.TO_DATE, startTime: m.START_TIME, endTime: m.END_TIME })),
    }
  );
  return clashesIn(onDate).map(([a, b]) => ({ a: a.name, b: b.name, aAt: `${a.start}–${a.end}`, bAt: `${b.start}–${b.end}` }));
}

exports.moveProblem = moveProblem;
exports.clashesOnDate = clashesOnDate;
