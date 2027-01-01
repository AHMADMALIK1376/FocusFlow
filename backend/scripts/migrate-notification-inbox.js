// Additive migration: the table behind the notifications page (every reminder that went out, whether it
// was read, and the answer given). Idempotent.
// Usage: node backend/scripts/migrate-notification-inbox.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const SQL = `
CREATE TABLE IF NOT EXISTS NOTIFICATIONS (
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
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON NOTIFICATIONS(user_id, created_at DESC);
`;

(async () => {
  const client = new Client({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT) || 5432,
    database: process.env.PGDATABASE || 'postgres',
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  await client.query(SQL);
  const t = await client.query("SELECT to_regclass('public.notifications') AS t");
  console.log('notifications table:', t.rows[0].t || 'MISSING');
  console.log('Notifications page ready');
  await client.end();
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
