// Additive migration: CLASS_MOVES — one class moved off its timetable slot for one date
// (a teacher taking Saturday's class on the Sunday instead), or called off for that date.
// Idempotent: safe to run again.
// Usage: node backend/scripts/migrate-class-moves.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const SQL = `
CREATE TABLE IF NOT EXISTS CLASS_MOVES (
  move_id     VARCHAR(50) PRIMARY KEY,
  user_id     VARCHAR(50) NOT NULL REFERENCES USERS(user_id) ON DELETE CASCADE,
  schedule_id VARCHAR(50) NOT NULL REFERENCES SUBJECT_SCHEDULE(schedule_id) ON DELETE CASCADE,
  from_date   DATE NOT NULL,
  to_date     DATE,
  start_time  VARCHAR(10),
  end_time    VARCHAR(10),
  note        VARCHAR(200),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT class_moves_one_per_date UNIQUE (schedule_id, from_date)
);
CREATE INDEX IF NOT EXISTS idx_class_moves_user_dates ON CLASS_MOVES(user_id, from_date, to_date);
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
  const t = await client.query("SELECT to_regclass('public.class_moves') AS t");
  console.log('class_moves table:', t.rows[0].t);
  console.log('✅ class moves ready');
  await client.end();
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
