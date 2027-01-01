// Additive migration: the table behind the notifications page (every reminder that went out, whether it
// was read, and the answer given). Idempotent. The server also does this by itself when it starts.
// Usage: node backend/scripts/migrate-notification-inbox.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const TABLE = require('../config/notificationsTable');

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
  for (const sql of TABLE) await client.query(sql);
  const t = await client.query("SELECT to_regclass('public.notifications') AS t");
  console.log('notifications table:', t.rows[0].t || 'MISSING');
  console.log('Notifications page ready');
  await client.end();
})().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
