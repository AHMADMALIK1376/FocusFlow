const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const fake = (file, exports) => { const id = path.join(__dirname, file); require.cache[id] = { id, filename: id, loaded: true, exports }; };
let looks = 0;
let known;
let calls;
let rooms;
let storeFails;
let dbError;
fake('../config/database.js', {
  getConnection: async () => ({
    execute: async (sql, params) => {
      if (dbError) throw dbError;
      calls.push({ sql, params });
      if (/ANY\(:ids\)/.test(sql)) return { rows: known.map((ROOM_ID) => ({ ROOM_ID })) };
      if (/^SELECT room_id/.test(sql)) return { rows: rooms.map((ROOM_ID) => ({ ROOM_ID })) };
      if (/^SELECT 1 FROM ROOM_SHARE_ITEMS/.test(sql)) return { rows: [{}] };
      return { rows: [] };
    },
    close: async () => { calls.push({ closed: true }); },
  }),
});
fake('roomFiles.js', {
  enabled: () => true,
  arrived: async () => ({ i1: 1, late: 2 }),
  rooms: async () => { looks += 1; return ['r1', 'gone']; },
  remove: async (paths) => { if (storeFails && paths[0].startsWith(storeFails)) throw new Error('store down'); calls.push({ removed: paths }); },
});
const { sweepRooms, removeRoomsOf } = require('./roomSweep');
const deleted = () => calls.filter((c) => /^DELETE FROM ROOM_SHARES/.test(c.sql)).map((c) => c.params.roomId);

beforeEach(() => { calls = []; rooms = ['r1', 'r2']; storeFails = null; dbError = null; });

test('files go before the room, and the connection is given back', async () => {
  await sweepRooms();
  assert.deepEqual(deleted(), ['r1', 'r2']);
  assert.ok(calls.findIndex((c) => c.removed) < calls.findIndex((c) => /^DELETE/.test(c.sql)));
  assert.ok(calls[calls.length - 1].closed);
});

test('a room whose files could not be deleted is closed but kept for the next sweep, the others still go', async () => {
  storeFails = 'r1';
  await sweepRooms();
  assert.ok(calls.some((c) => /SET expires_at = NOW\(\)/.test(c.sql) && c.params.roomId === 'r1'));
  assert.deepEqual(deleted(), ['r2']);
});

test('everything that arrived is deleted, also what is no longer on the sheet', async () => {
  await sweepRooms();
  assert.deepEqual(calls.find((c) => c.removed).removed, ['r1/i1', 'r1/late']);
});

test('once an hour, files whose room is gone are deleted and those of a known room are left', async () => {
  const later = Date.now() + 2 * 3600000;
  rooms = [];
  known = ['r1'];
  looks = 0;
  await sweepRooms(later);
  assert.deepEqual(calls.filter((c) => c.removed).map((c) => c.removed[0]), ['gone/i1']);
  await sweepRooms(later + 60000);
  assert.equal(looks, 1);
});

test("deleting an account looks only for that student's rooms", async () => {
  await removeRoomsOf('u1');
  assert.deepEqual(calls[0].params, { userId: 'u1' });
  assert.match(calls[0].sql, /user_id = :userId/);
});

test('before the migration has run the sweep is quiet and never throws', async () => {
  dbError = Object.assign(new Error('relation "room_shares" does not exist'), { code: '42P01' });
  await sweepRooms();
});
