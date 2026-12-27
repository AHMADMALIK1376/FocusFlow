// Closes a room for good: its files go first, then everything about it. A room whose files could not be deleted keeps
// its row, already closed to everyone, and the next sweep tries again.
const { getConnection } = require('../config/database');
const files = require('./roomFiles');

const MISSING_TABLE = '42P01';

// What is really there, not what the rows say: a file can arrive for an item that was just taken off the sheet.
const emptyRoom = async (roomId) => files.remove(Object.keys(await files.arrived(roomId)).map((id) => `${roomId}/${id}`));

async function removeRoom(connection, roomId) {
  await connection.execute(`UPDATE ROOM_SHARES SET expires_at = NOW() WHERE room_id = :roomId`, { roomId });
  const items = await connection.execute(`SELECT 1 FROM ROOM_SHARE_ITEMS WHERE room_id = :roomId AND kind = 'file' LIMIT 1`, { roomId });
  if (items.rows.length && files.enabled()) await emptyRoom(roomId);
  await connection.execute(`DELETE FROM ROOM_SHARES WHERE room_id = :roomId`, { roomId });
}

async function removeWhere(where, binds) {
  let connection;
  try {
    connection = await getConnection();
    const rooms = await connection.execute(`SELECT room_id FROM ROOM_SHARES WHERE ${where}`, binds);
    for (const r of rooms.rows) {
      try { await removeRoom(connection, r.ROOM_ID); } catch (err) { console.error(`Room ${r.ROOM_ID} not cleaned up yet:`, err.message); }
    }
  } catch (err) {
    if (err.code !== MISSING_TABLE) console.error('Room clean-up failed:', err.message);
  } finally {
    if (connection) await connection.close();
  }
}

// Files whose room is gone: one that was still on its way when the room closed, or an account deleted while the file
// store was down.
const LEFT_BEHIND_MS = 60 * 60 * 1000;
let lastLook = 0;
async function removeLeftBehind(now) {
  if (!files.enabled() || now - lastLook < LEFT_BEHIND_MS) return;
  lastLook = now;
  let connection;
  try {
    const ids = await files.rooms();
    if (!ids.length) return;
    connection = await getConnection();
    const known = await connection.execute('SELECT room_id FROM ROOM_SHARES WHERE room_id = ANY(:ids)', { ids });
    const there = new Set(known.rows.map((r) => r.ROOM_ID));
    for (const id of ids) if (!there.has(id)) await emptyRoom(id);
  } catch (err) {
    if (err.code !== MISSING_TABLE) console.error('Room files left behind not deleted yet:', err.message);
  } finally {
    if (connection) await connection.close();
  }
}

// Rooms whose time is up, sheets that were never opened, and once an hour what was left behind.
async function sweepRooms(now = Date.now()) {
  await removeWhere(`expires_at <= NOW() OR (expires_at IS NULL AND created_at < NOW() - INTERVAL '2 hours')`, {});
  await removeLeftBehind(now);
}
// Before an account is deleted: its files would otherwise stay behind with nobody to delete them.
const removeRoomsOf = (userId) => removeWhere('user_id = :userId', { userId });

module.exports = { removeRoom, sweepRooms, removeRoomsOf };
