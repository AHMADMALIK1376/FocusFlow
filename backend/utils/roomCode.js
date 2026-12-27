// The six digits of an open room. They are worked out from the room's own secret and the time, so nothing has to be
// written down every 15 seconds. The secret never leaves the server.
const crypto = require('crypto');

const CODE_SECONDS = 15;
const STEP = CODE_SECONDS * 1000;

function codeAt(secret, step) {
  const hash = crypto.createHmac('sha256', secret).update(String(step)).digest();
  return String(hash.readUInt32BE(0) % 1000000).padStart(6, '0');
}

// The code to show now, and how long it stays on the screen.
function codeNow(secret, now = Date.now()) {
  return { code: codeAt(secret, Math.floor(now / STEP)), changesInMs: STEP - (now % STEP) };
}

// The code before this one still works: people need a moment to type it.
function codeFits(secret, code, now = Date.now()) {
  const step = Math.floor(now / STEP);
  return code === codeAt(secret, step) || code === codeAt(secret, step - 1);
}

const newSecret = () => crypto.randomBytes(24).toString('hex');

module.exports = { CODE_SECONDS, codeNow, codeFits, newSecret };
