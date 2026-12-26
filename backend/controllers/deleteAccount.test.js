const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');

// A fake database connection, put in place of config/database before the controller loads.
let user;
let calls;
const dbPath = path.join(__dirname, '..', 'config', 'database.js');
require.cache[dbPath] = {
    id: dbPath, filename: dbPath, loaded: true,
    exports: {
        getConnection: async () => ({
            execute: async (sql, params) => { calls.push({ sql, params }); return { rows: /^\s*SELECT/i.test(sql) && user ? [user] : [] }; },
            close: async () => { calls.push({ closed: true }); },
        }),
    },
};
const { deleteAccount } = require('./authController');

async function ask(body) {
    const res = { statusCode: 200, cleared: false };
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.body = b; return res; };
    res.append = (name, v) => { res.cleared = name === 'Set-Cookie' && /Max-Age=0/.test(v); return res; };
    await deleteAccount({ user: { userId: 'u1' }, body }, res);
    return res;
}
const deleted = () => calls.filter((c) => /DELETE FROM USERS/.test(c.sql || ''));

beforeEach(() => { calls = []; user = { EMAIL: 'Sara@uni.edu', PASSWORD_HASH: bcrypt.hashSync('right password', 4) }; });

test('the right password deletes only the signed-in account and ends the session', async () => {
    const res = await ask({ password: 'right password' });
    assert.deepEqual(res.body, { success: true });
    assert.equal(res.cleared, true);
    assert.equal(deleted().length, 1);
    assert.deepEqual(deleted()[0].params, ['u1']);
    assert.ok(calls.some((c) => c.closed));
});

test('a wrong, missing or odd password deletes nothing and does not look like a sign-out', async () => {
    for (const body of [{ password: 'nope' }, {}, undefined, { password: { a: 1 } }, { confirmEmail: 'sara@uni.edu' }]) {
        const res = await ask(body);
        assert.equal(res.statusCode, 403);
        assert.equal(res.body.code, 'WRONG_PASSWORD');
        assert.equal(res.cleared, false);
    }
    assert.equal(deleted().length, 0);
});

test('an account made with Google confirms with its email address', async () => {
    user.PASSWORD_HASH = 'google_auth';
    for (const body of [{ password: 'google_auth' }, { confirmEmail: 'other@uni.edu' }]) {
        const res = await ask(body);
        assert.equal(res.statusCode, 403);
        assert.equal(res.body.code, 'CONFIRM_EMAIL');
    }
    assert.equal(deleted().length, 0);
    assert.equal((await ask({ confirmEmail: ' sara@UNI.edu ' })).statusCode, 200);
    assert.equal(deleted().length, 1);
});

test('an account that is already gone answers 404', async () => {
    user = null;
    assert.equal((await ask({ password: 'x' })).statusCode, 404);
});

// Deleting the USERS row is only enough while every table that names a user cascades.
test('every user_id column in the database file is removed with its user', () => {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'config', 'postgres-init.sql'), 'utf8');
    const columns = sql.split('\n').filter((l) => /^\s*user_id\s+VARCHAR/i.test(l) && !/^\s*user_id\s+VARCHAR\(50\) PRIMARY KEY,/i.test(l));
    assert.ok(columns.length > 20);
    for (const l of columns) assert.match(l, /REFERENCES USERS\(user_id\) ON DELETE CASCADE/i);
});

test('an already verified email cannot be used to sign in without its code', async () => {
    const { verifyEmail } = require('./authController');
    user = { USER_ID: 'u1', IS_VERIFIED: 1, VERIFICATION_CODE: null };
    const res = { statusCode: 200, cookie: false, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; }, append() { this.cookie = true; return this; }, setHeader() { this.cookie = true; } };
    await verifyEmail({ body: { email: 'sara@uni.edu', code: 'x' } }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.code, 'ALREADY_VERIFIED');
    assert.equal(res.cookie, false);
});
