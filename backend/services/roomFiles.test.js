const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const files = require('./roomFiles');

const realFetch = global.fetch;
let calls;
let answer;
beforeEach(() => {
  calls = [];
  answer = { ok: true, status: 200, body: {} };
  process.env.SUPABASE_URL = 'https://store.test/';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  global.fetch = async (url, options) => {
    calls.push({ url, ...options, body: JSON.parse(options.body) });
    return { ok: answer.ok, status: answer.status, json: async () => answer.body };
  };
});
afterEach(() => {
  global.fetch = realFetch;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SECRET_KEY;
});

test('files are off until both settings are there', () => {
  assert.equal(files.enabled(), true);
  delete process.env.SUPABASE_SECRET_KEY;
  assert.equal(files.enabled(), false);
});

test('a new key goes only in apikey, an old service_role key also as the login token', async () => {
  answer.body = { url: '/object/upload/sign/room-share/r/i?token=t' };
  assert.equal(await files.uploadLink('r/i'), 'https://store.test/storage/v1/object/upload/sign/room-share/r/i?token=t');
  assert.equal(calls[0].headers.apikey, 'sb_secret_test');
  assert.equal(calls[0].headers.Authorization, undefined);
  process.env.SUPABASE_SECRET_KEY = 'eyJold';
  await files.uploadLink('r/i');
  assert.equal(calls[1].headers.Authorization, 'Bearer eyJold');
});

test('a download link is short-lived and carries the file name safely', async () => {
  answer.body = { signedURL: '/object/sign/room-share/r/i?token=t' };
  assert.equal(await files.downloadLink('r/i', 'a & b.pdf'), 'https://store.test/storage/v1/object/sign/room-share/r/i?token=t&download=a%20%26%20b.pdf');
  assert.equal(calls[0].body.expiresIn, 120);
  assert.ok(!(await files.downloadLink('r/i')).includes('download='));
});

test('arrived gives the real sizes', async () => {
  answer.body = [{ name: 'i1', metadata: { size: 12 } }, { name: 'i2', metadata: null }];
  assert.deepEqual(await files.arrived('r'), { i1: 12, i2: 0 });
});

test('the bucket is private with a 5 MB limit, and making it twice is fine', async () => {
  assert.equal(await files.createBucket(), 'created');
  assert.equal(calls[0].body.public, false);
  assert.equal(calls[0].body.file_size_limit, 5 * 1024 * 1024);
  answer = { ok: false, status: 409, body: { message: 'The resource already exists' } };
  assert.equal(await files.createBucket(), 'already there');
});

test('a refusal is an error that does not show the key', async () => {
  answer = { ok: false, status: 403, body: { message: 'no' } };
  await assert.rejects(files.remove(['r/i']), (e) => /403/.test(e.message) && !e.message.includes('sb_secret'));
});

test('removing nothing asks nothing', async () => {
  await files.remove([]);
  assert.equal(calls.length, 0);
});
