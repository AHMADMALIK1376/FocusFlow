// Closes a room for good: its files go first, then everything about it. A room whose files could not be deleted keeps
// its row, already closed to everyone, and the next sweep tries again.
const { getConnection } = require('../config/database');
const files = require('./roomFiles');

const MISSING_TABLE = '42P01';

async function removeRoom(connection, roomId) {
  await connection.execute(`UPDATE ROOM_SHARES SET expires_at = NOW() WHERE room_id = :roomId`, { roomId });
  const items = await connection.execute(`SELECT item_id FROM ROOM_SHARE_ITEMS WHERE room_id = :roomId AND kind = 'file'`, { roomId });
  if (items.rows.length && files.enabled()) await files.remove(items.rows.map((i) => `${roomId}/${i.ITEM_ID}`));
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

// Rooms whose time is up, and sheets that were never opened.
const sweepRooms = () => removeWhere(`expires_at <= NOW() OR (expires_at IS NULL AND created_at < NOW() - INTERVAL '2 hours')`, {});
// Before an account is deleted: its files would otherwise stay behind with nobody to delete them.
const removeRoomsOf = (userId) => removeWhere('user_id = :userId', { userId });

module.exports = { removeRoom, sweepRooms, removeRoomsOf };
