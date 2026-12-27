// Room share: the rules of a room. modules/room carries the messages between phones; this decides who may come in.
export const CODE_SECONDS = 15;
export const TRIES = 5;

// The code on the screen and the one before it: someone who started typing just before it changed still gets in.
export const firstCode = (make) => ({ now: make(), before: null });
export const nextCode = (codes, make) => ({ now: make(), before: codes.now });

// 'in', 'wrong', or 'locked' after too many wrong tries.
export function knock(codes, wrongBefore, typed) {
  if (wrongBefore >= TRIES) return 'locked';
  if (typed && (typed === codes.now || typed === codes.before)) return 'in';
  return wrongBefore + 1 >= TRIES ? 'locked' : 'wrong';
}

export const cleanCode = (text) => String(text || '').replace(/\D/g, '').slice(0, 6);

// A message from another phone can be anything, so it is read with care.
export function readMessage(text) {
  try {
    const m = JSON.parse(text);
    return m && typeof m === 'object' && typeof m.t === 'string' ? m : null;
  } catch { return null; }
}

// What Android wants to be asked for before phones may find each other, by Android version number.
export function permissionsFor(api) {
  const P = 'android.permission.';
  const bluetooth = [`${P}BLUETOOTH_SCAN`, `${P}BLUETOOTH_ADVERTISE`, `${P}BLUETOOTH_CONNECT`];
  if (api >= 33) return [...bluetooth, `${P}NEARBY_WIFI_DEVICES`, `${P}POST_NOTIFICATIONS`];
  const place = [`${P}ACCESS_COARSE_LOCATION`, ...(api >= 29 ? [`${P}ACCESS_FINE_LOCATION`] : [])];
  return api >= 31 ? [...bluetooth, ...place] : place;
}

// Hearing a room with the app closed. Older phones would have to allow location all the time.
export const canReceiveClosed = (api) => api >= 31;

// One list from two sources: the signal (how strong) and the connection (how to join).
export function mergeRoom(rooms, found) {
  if (found.lost) return rooms.map((r) => (r.endpoint === found.lost ? { ...r, endpoint: null } : r));
  // A second phone that uses the same room number gets its own line, never the place of the first: it may be pretending.
  const old = rooms.find((r) => r.id === found.id && (!found.endpoint || !r.endpoint || r.endpoint === found.endpoint));
  if (!old) return [...rooms, { strength: null, endpoint: null, ...found }];
  // The signal only has room for a short name, so the full one from the connection wins.
  const name = found.endpoint ? found.name : old.endpoint ? old.name : found.name;
  return rooms.map((r) => (r === old ? { ...old, ...found, name } : r));
}

// Words from another phone: only text counts, and never more than fits.
export const words = (value, most) => (typeof value === 'string' ? value.slice(0, most) : '');

export const megabytesPerSecond = (bytes, ms) => (ms > 0 ? Math.round((bytes / 1048576 / (ms / 1000)) * 100) / 100 : 0);
