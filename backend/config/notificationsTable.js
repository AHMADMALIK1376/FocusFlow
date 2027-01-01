// The table behind the notifications page (every reminder that went out, whether it was read, and the
// answer given). Both statements only add what is missing. Used by the server when it starts
// (services/inbox.js ensureTable) and by scripts/migrate-notification-inbox.js.
module.exports = [
  `CREATE TABLE IF NOT EXISTS NOTIFICATIONS (
  user_id    VARCHAR(50) NOT NULL REFERENCES USERS(user_id) ON DELETE CASCADE,
  notif_key  VARCHAR(200) NOT NULL,
  kind       VARCHAR(20) NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT,
  url        VARCHAR(200),
  data       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at    TIMESTAMPTZ,
  answered   VARCHAR(200),
  PRIMARY KEY (user_id, notif_key)
)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON NOTIFICATIONS(user_id, created_at DESC)`,
];
