// The notifications page: every reminder that goes out is also kept here (table NOTIFICATIONS), with
// whether the student has read it and what they answered. The server creates the table when it starts.
// If that did not work, reminders go out as before and the page says it is not ready yet.
const TABLE = require('../config/notificationsTable');

const KEEP_DAYS = 30;
const MAX_ITEMS = 100;

const noTable = (err) => Boolean(err) && err.code === '42P01';

// Called once when the server starts. Best effort: the server starts either way.
async function ensureTable(getConnection) {
  let connection;
  try {
    connection = await getConnection();
    for (const sql of TABLE) await connection.execute(sql);
    console.log('Notifications table: ready');
    return true;
  } catch (err) {
    console.error('Notifications table: could not be created:', err.message);
    return false;
  } finally {
    if (connection) await connection.close();
  }
}

// The questions that can be answered with one tap in the list. Marks and days off need more than
// a tap, so those open their page instead.
const LIST_ANSWERS = {
  attendance: [
    { action: 'present', title: 'Attended' },
    { action: 'absent', title: 'Missed' },
    { action: 'cancelled', title: "Didn't happen" },
  ],
  submit: [{ action: 'yes', title: 'Submitted' }, { action: 'no', title: 'Not yet' }],
};

// Something new on the LMS travels as an exam or a submit reminder; the page shows it as its own kind.
const kindOf = (n) => (String(n.key).startsWith('lmsnew:') ? 'lms' : n.kind);

// "Tap Attended or Missed." is for the pop-up; on the page the buttons sit right below.
const bodyOf = (n) => String(n.body || '').replace(/\s*Tap Attended or Missed\.$/, '');

// Best effort: a reminder must still go out if it cannot be kept. Retries of the same one keep the first row.
async function keep(connection, userId, n) {
  try {
    await connection.execute(
      `INSERT INTO NOTIFICATIONS (user_id, notif_key, kind, title, body, url, data)
       VALUES (:userId, :key, :kind, :title, :body, :url, :data)
       ON CONFLICT DO NOTHING`,
      { userId, key: n.key, kind: kindOf(n), title: n.title, body: bodyOf(n), url: n.url || '', data: n.data ? JSON.stringify(n.data) : null }
    );
    await connection.execute(
      `DELETE FROM NOTIFICATIONS WHERE user_id = :userId AND created_at < NOW() - INTERVAL '${KEEP_DAYS} days'`, { userId }
    );
  } catch (err) {
    if (!noTable(err)) console.error(`Could not keep ${n.key} for the notifications page:`, err.message);
  }
}

function rowToItem(r) {
  const answers = (r.DATA && !r.ANSWERED && LIST_ANSWERS[r.KIND]) || [];
  return {
    id: r.NOTIF_KEY, kind: r.KIND, title: r.TITLE, body: r.BODY || '', url: r.URL || '',
    createdAt: r.CREATED_AT, read: Boolean(r.READ_AT), answered: r.ANSWERED || null, answers,
  };
}

async function list(connection, userId) {
  const r = await connection.execute(
    `SELECT notif_key, kind, title, body, url, data, created_at, read_at, answered
     FROM NOTIFICATIONS
     WHERE user_id = :userId AND created_at >= NOW() - INTERVAL '${KEEP_DAYS} days'
     ORDER BY created_at DESC, notif_key LIMIT ${MAX_ITEMS}`,
    { userId }
  );
  return r.rows.map(rowToItem);
}

async function find(connection, userId, id) {
  const r = await connection.execute(
    `SELECT kind, data FROM NOTIFICATIONS WHERE user_id = :userId AND notif_key = :id`, { userId, id }
  );
  const row = r.rows[0];
  return row ? { kind: row.KIND, data: row.DATA ? JSON.parse(row.DATA) : null } : null;
}

// false when there is no such notification for this student.
async function setRead(connection, userId, id, read) {
  const r = await connection.execute(
    `UPDATE NOTIFICATIONS SET read_at = ${read ? 'COALESCE(read_at, NOW())' : 'NULL'}
     WHERE user_id = :userId AND notif_key = :id RETURNING notif_key`,
    { userId, id }
  );
  return r.rows.length > 0;
}

async function readAll(connection, userId) {
  await connection.execute(`UPDATE NOTIFICATIONS SET read_at = NOW() WHERE user_id = :userId AND read_at IS NULL`, { userId });
}

// Answered anywhere (list, phone pop-up, email): it is read, and the page shows the answer. Best effort,
// because by then the answer itself is already saved.
async function saveAnswer(connection, userId, id, text) {
  if (!id) return;
  try {
    await connection.execute(
      `UPDATE NOTIFICATIONS SET answered = :text, read_at = COALESCE(read_at, NOW()) WHERE user_id = :userId AND notif_key = :id`,
      { text: String(text).slice(0, 200), userId, id }
    );
  } catch (err) {
    if (!noTable(err)) console.error(`Could not note the answer to ${id}:`, err.message);
  }
}

module.exports = { ensureTable, keep, list, find, setRead, readAll, saveAnswer, kindOf, bodyOf, noTable, LIST_ANSWERS };
