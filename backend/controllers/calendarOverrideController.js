// A user-marked (or auto-imported) date range that changes how reminders behave that
// day: a holiday/no-class day silences class & attendance prompts; an exam_period
// silences the regular "did you attend [class]?" prompt and asks about that day's
// paper(s) instead (see utils/reminders.js computeDue + overrideFor).
const { getConnection } = require('../config/database');
const { generateId } = require('../utils/helpers');

const KINDS = ['holiday', 'exam_period', 'no_class'];

function toOverride(r) {
  return {
    id: r.OVERRIDE_ID,
    startDate: r.START_DATE,
    endDate: r.END_DATE,
    kind: r.KIND,
    label: r.LABEL || '',
    source: r.SOURCE || 'manual',
    createdAt: r.CREATED_AT,
  };
}

// Write one override. Shared with the nightly check-in's answer page
// (controllers/notifyController.js), which creates them without a login.
async function insertOverride(connection, userId, { startDate, endDate, kind, label, source = 'manual' }) {
  const id = generateId();
  await connection.execute(
    `INSERT INTO CALENDAR_OVERRIDES (override_id, user_id, start_date, end_date, kind, label, source)
     VALUES (:id, :userId, CAST(:startDate AS DATE), CAST(:endDate AS DATE), :kind, :label, :source)`,
    { id, userId, startDate, endDate, kind, label: label || null, source }
  );
  return id;
}

// What is wrong with a proposed override, or null when it is fine.
function overrideProblem({ startDate, endDate, kind }) {
  if (!startDate || !endDate) return 'startDate and endDate are required.';
  if (!KINDS.includes(kind)) return `kind must be one of: ${KINDS.join(', ')}.`;
  if (String(endDate) < String(startDate)) return 'endDate cannot be before startDate.';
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
    const result = await connection.execute(
      `SELECT override_id, TO_CHAR(start_date,'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date,'YYYY-MM-DD') AS end_date, kind, label, source, created_at
       FROM CALENDAR_OVERRIDES WHERE ${where.join(' AND ')}
       ORDER BY start_date DESC`,
      binds
    );
    res.json(result.rows.map(toOverride));
  } catch (err) {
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
    const { startDate, endDate, kind, label } = req.body || {};
    const problem = overrideProblem({ startDate, endDate, kind });
    if (problem) return res.status(400).json({ error: problem });
    connection = await getConnection();
    const id = await insertOverride(connection, req.user.userId, { startDate, endDate, kind, label });
    res.status(201).json({ id, startDate, endDate, kind, label: label || '', source: 'manual' });
  } catch (err) {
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

exports.KINDS = KINDS;
exports.insertOverride = insertOverride;
exports.overrideProblem = overrideProblem;
