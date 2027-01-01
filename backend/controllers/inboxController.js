// The notifications page (signed in). The table and its rules: services/inbox.js.
const { getConnection } = require('../config/database');
const inbox = require('../services/inbox');
const { answerToken } = require('../services/notificationScheduler');
const notify = require('./notifyController');

const NOT_READY = 'Notifications are not set up on the server yet.';

// Opens a connection, runs fn, and turns any problem into a plain answer.
async function withDb(res, fn) {
  let connection;
  try {
    connection = await getConnection();
    return await fn(connection);
  } catch (err) {
    if (inbox.noTable(err)) return res.status(409).json({ error: NOT_READY }); // not 503: the app reads that as "server down";
    console.error('Notifications page error:', err);
    return res.status(500).json({ error: 'Could not load or save your notifications. Please try again.' });
  } finally {
    if (connection) await connection.close();
  }
}

// GET /api/notify/inbox
exports.list = (req, res) => withDb(res, async (connection) => {
  try {
    return res.json({ ready: true, items: await inbox.list(connection, req.user.userId) });
  } catch (err) {
    if (!inbox.noTable(err)) throw err;
    return res.json({ ready: false, items: [] });
  }
});

// PUT /api/notify/inbox/read  { id, read }
exports.setRead = (req, res) => {
  const { id, read } = req.body || {};
  if (typeof id !== 'string' || !id || typeof read !== 'boolean') return res.status(400).json({ error: 'Choose a notification.' });
  return withDb(res, async (connection) => {
    const found = await inbox.setRead(connection, req.user.userId, id, read);
    return found ? res.json({ success: true }) : res.status(404).json({ error: 'That notification no longer exists.' });
  });
};

// PUT /api/notify/inbox/read-all
exports.readAll = (req, res) => withDb(res, async (connection) => {
  await inbox.readAll(connection, req.user.userId);
  return res.json({ success: true });
});

// POST /api/notify/inbox/answer  { id, action }
// Saved by the same code as an answer from the phone pop-up or the email (notifyController.answer),
// which also marks it read. The connection is given back first, because that code opens its own.
exports.answer = async (req, res) => {
  const { id, action } = req.body || {};
  if (typeof id !== 'string' || !id) return res.status(400).json({ error: 'Choose a notification.' });
  const userId = req.user.userId;
  let token = null;
  const refused = await withDb(res, async (connection) => {
    const n = await inbox.find(connection, userId, id);
    if (!n) return res.status(404).json({ error: 'That notification no longer exists.' });
    const allowed = n.data && (inbox.LIST_ANSWERS[n.kind] || []).some((b) => b.action === action);
    if (!allowed) return res.status(400).json({ error: 'That answer does not fit this question.' });
    token = answerToken(n.kind, userId, n.data, id);
    return null;
  });
  if (!token) return refused;
  return notify.answer({ is: () => 'application/json', body: { t: token, a: action } }, res);
};
