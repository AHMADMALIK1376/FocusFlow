const { test } = require('node:test');
const assert = require('node:assert/strict');
const { codeNow, codeFits, newSecret } = require('./roomCode');

const T = 1_800_000_000_000; // the start of a 15 second step

test('a code is six digits and stays the same for its 15 seconds', () => {
  const secret = newSecret();
  const { code, changesInMs } = codeNow(secret, T);
  assert.match(code, /^\d{6}$/);
  assert.equal(changesInMs, 15000);
  assert.deepEqual(codeNow(secret, T + 14999), { code, changesInMs: 1 });
});

test('the code on the screen and the one before it work, older and coming ones do not', () => {
  const secret = 'a-fixed-secret';
  const { code } = codeNow(secret, T);
  assert.equal(codeFits(secret, code, T), true);
  assert.equal(codeFits(secret, code, T + 29999), true);
  assert.equal(codeFits(secret, code, T + 30000), false);
  assert.equal(codeFits(secret, code, T - 1), false);
  assert.equal(codeFits('another-secret', code, T), false);
  assert.equal(codeFits(secret, '', T), false);
});

test('every room has its own secret', () => {
  assert.notEqual(newSecret(), newSecret());
});
