// Files in Room share live in a private Supabase Storage bucket until the room closes. The browser sends and fetches
// them there directly with a link that works for a short time, so they never pass through this server.
// Needs SUPABASE_URL and SUPABASE_SECRET_KEY. Without them everything except files still works.
const BUCKET = 'room-share';
const MAX_BYTES = 5 * 1024 * 1024;

const base = () => `${String(process.env.SUPABASE_URL || '').replace(/\/+$/, '')}/storage/v1`;
const enabled = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

async function call(method, path, body) {
  const key = process.env.SUPABASE_SECRET_KEY;
  const res = await fetch(`${base()}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      apikey: key,
      // The older "service_role" key is a login token and goes here too. A newer sb_secret_ key is not.
      ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Storage said ${res.status}: ${data.message || data.error || 'no reason given'}`);
  return data;
}

// Run once by scripts/migrate-room-share.js. The bucket itself refuses anything over 5 MB.
async function createBucket() {
  try {
    await call('POST', '/bucket', { id: BUCKET, name: BUCKET, public: false, file_size_limit: MAX_BYTES });
    return 'created';
  } catch (err) {
    if (/exist/i.test(err.message)) return 'already there';
    throw err;
  }
}

async function uploadLink(path) {
  return base() + (await call('POST', `/object/upload/sign/${BUCKET}/${path}`)).url;
}

// name: save it under this name. Without it the link is for showing a picture on the page.
async function downloadLink(path, name) {
  const { signedURL } = await call('POST', `/object/sign/${BUCKET}/${path}`, { expiresIn: 120 });
  return base() + signedURL + (name ? `&download=${encodeURIComponent(name)}` : '');
}

// What really arrived for a room: { itemId: bytes }
async function arrived(roomId) {
  const list = await call('POST', `/object/list/${BUCKET}`, { prefix: roomId, limit: 100, offset: 0 });
  return Object.fromEntries(list.map((f) => [f.name, Number(f.metadata && f.metadata.size) || 0]));
}

// The rooms that have files, for finding what was left behind.
async function rooms() {
  const list = await call('POST', `/object/list/${BUCKET}`, { prefix: '', limit: 100, offset: 0 });
  return list.map((f) => f.name);
}

async function remove(paths) {
  if (paths.length) await call('DELETE', `/object/${BUCKET}`, { prefixes: paths });
}

module.exports = { MAX_BYTES, enabled, createBucket, uploadLink, downloadLink, arrived, rooms, remove };
