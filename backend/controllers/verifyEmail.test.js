const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'a-test-secret-that-is-at-least-32-characters';

// A fake database connection, put in place of config/database before the controller loads.
let user;
const dbPath = path.join(__dirname, '..', 'config', 'database.js');
require.cache[dbPath] = {
    id: dbPath, filename: dbPath, loaded: true,
    exports: { getConnection: async () => ({ execute: async () => ({ rows: [user] }), close: async () => {} }) },
};
const { verifyEmail } = require('./authController');

async function ask(code) {
    const res = { statusCode: 200, cookie: false };
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.body = b; return res; };
    res.append = res.setHeader = res.cookieSet = () => { res.cookie = true; return res; };
    await verifyEmail({ body: { email: 'sara@uni.edu', code } }, res);
    return res;
}

test('an already verified account is asked to log in', async () => {
    user = { USER_ID: 'u1', IS_VERIFIED: 1, VERIFICATION_CODE: null };
    const res = await ask('123456');
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.code, 'ALREADY_VERIFIED');
    assert.equal(res.cookie, false);
});

test('a new account with the right code is verified and signed in, a wrong code is not', async () => {
    user = { USER_ID: 'u1', IS_VERIFIED: 0, VERIFICATION_CODE: '123456', VERIFICATION_CODE_EXPIRES: new Date(Date.now() + 60000), FULL_NAME: 'Sara' };
    const wrong = await ask('000000');
    assert.equal(wrong.statusCode, 400);
    assert.equal(wrong.cookie, false);
    const right = await ask('123456');
    assert.equal(right.body.success, true);
    assert.equal(right.cookie, true);
});
