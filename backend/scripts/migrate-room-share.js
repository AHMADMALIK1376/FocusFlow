// Additive migration: Room share — an open sheet, what is on it, who asked to join, blocks and reports.
// Also makes the private place for its files, when SUPABASE_URL and SUPABASE_SECRET_KEY are set.
// Idempotent: safe to run again.
// Usage: node backend/scripts/migrate-room-share.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');
const files = require('../services/roomFiles');

const SQL = `
CREATE TABLE IF NOT EXISTS ROOM_SHARES (
  room_id    VARCHAR(50) PRIMARY KEY,
  user_id    VARCHAR(50) NOT NULL UNIQUE REFERENCES USERS(user_id) ON DELETE CASCADE,
  secret     VARCHAR(100) NOT NULL,
  note       TEXT,
  minutes    INTEGER NOT NULL DEFAULT 10,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_room_shares_expires ON ROOM_SHARES(expires_at);
CREATE TABLE IF NOT EXISTS ROOM_SHARE_ITEMS (
  item_id    VARCHAR(50) PRIMARY KEY,
  room_id    VARCHAR(50) NOT NULL REFERENCES ROOM_SHARES(room_id) ON DELETE CASCADE,
  kind       VARCHAR(12) NOT NULL,
  name       VARCHAR(200) NOT NULL,
  size_bytes BIGINT DEFAULT 0,
  mime       VARCHAR(100),
  data       TEXT,
  position   INTEGER DEFAULT 0,
  ready      SMALLINT DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_room_share_items_room ON ROOM_SHARE_ITEMS(room_id);
CREATE TABLE IF NOT EXISTS ROOM_SHARE_PEOPLE (
  person_id VARCHAR(50) PRIMARY KEY,
  room_id   VARCHAR(50) NOT NULL REFERENCES ROOM_SHARES(room_id) ON DELETE CASCADE,
  user_id   VARCHAR(50) NOT NULL REFERENCES USERS(user_id) ON DELETE CASCADE,
  name      VARCHAR(60) NOT NULL,
  status    VARCHAR(10) NOT NULL DEFAULT 'waiting',
  asked_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (room_id, user_id)
);
CREATE TABLE IF NOT EXISTS ROOM_SHARE_BLOCKS (
  user_id    VARCHAR(50) NOT NULL REFERENCES USERS(user_id) ON DELETE CASCADE,
  blocked_id VARCHAR(50) NOT NULL REFERENCES USERS(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, blocked_id)
);
CREATE TABLE IF NOT EXISTS ROOM_SHARE_REPORTS (
  report_id   VARCHAR(50) PRIMARY KEY,
  reporter_id VARCHAR(50) REFERENCES USERS(user_id) ON DELETE SET NULL,
  owner_id    VARCHAR(50) REFERENCES USERS(user_id) ON DELETE SET NULL,
  reason      VARCHAR(20) NOT NULL,
  note        TEXT,
  item_names  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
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
  const t = await client.query("SELECT to_regclass('public.room_shares') AS t");
  console.log('room_shares table:', t.rows[0].t);
  if (files.enabled()) console.log('place for files:', await files.createBucket());
  else console.log('Files are off: set SUPABASE_URL and SUPABASE_SECRET_KEY, then run this again.');
  console.log('Room share ready');
  await client.end();
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
