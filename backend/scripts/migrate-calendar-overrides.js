// Additive migration: CALENDAR_OVERRIDES — a user-marked (or auto-imported) date range
// that changes how reminders behave that day (holiday/no_class/exam_period) — plus the
// two settings columns for the evening "is tomorrow a normal day?" question that writes
// them. Idempotent: safe to run again.
// Usage: node backend/scripts/migrate-calendar-overrides.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const SQL = `
CREATE TABLE IF NOT EXISTS CALENDAR_OVERRIDES (
  override_id VARCHAR(50) PRIMARY KEY,
  user_id     VARCHAR(50) NOT NULL REFERENCES USERS(user_id) ON DELETE CASCADE,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  kind        VARCHAR(20) NOT NULL,
  label       VARCHAR(200),
  source      VARCHAR(20) DEFAULT 'manual',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT calendar_overrides_range_chk CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS idx_calendar_overrides_user_dates ON CALENDAR_OVERRIDES(user_id, start_date, end_date);
ALTER TABLE CALENDAR_OVERRIDES ADD COLUMN IF NOT EXISTS follows_weekday VARCHAR(10);
ALTER TABLE NOTIFICATION_SETTINGS ADD COLUMN IF NOT EXISTS checkin_enabled SMALLINT DEFAULT 1;
ALTER TABLE NOTIFICATION_SETTINGS ADD COLUMN IF NOT EXISTS checkin_time    VARCHAR(5) DEFAULT '21:00';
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
  const t = await client.query("SELECT to_regclass('public.calendar_overrides') AS t");
  const c = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'notification_settings' AND column_name IN ('checkin_enabled','checkin_time')");
  const f = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'calendar_overrides' AND column_name = 'follows_weekday'");
  console.log('calendar_overrides table:', t.rows[0].t, '| check-in settings columns:', c.rows.length === 2 ? 'present' : 'MISSING', '| follows_weekday:', f.rows.length ? 'present' : 'MISSING');
  console.log('✅ calendar overrides ready');
  await client.end();
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
