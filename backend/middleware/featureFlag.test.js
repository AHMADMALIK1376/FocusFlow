const test = require('node:test');
const assert = require('node:assert/strict');
const { requireFeature } = require('./featureFlag');
const { DISABLED_FEATURES, isFeatureEnabled } = require('../config/featureFlags');

function fakeReqRes(path) {
    const req = { originalUrl: path };
    let statusCode = null;
    let body = null;
    const res = {
        status(code) { statusCode = code; return this; },
        json(payload) { body = payload; return this; },
    };
    return { req, res, result: () => ({ statusCode, body }) };
}

test('config/featureFlags: v1 keeps notes, goals, timetrack and finance off', () => {
    assert.equal(isFeatureEnabled('notes'), false);
    assert.equal(isFeatureEnabled('goals'), false);
    assert.equal(isFeatureEnabled('timetrack'), false);
    assert.equal(isFeatureEnabled('finance'), false);
});

test('config/featureFlags: habits, kanban and the core v1 features stay on', () => {
    assert.equal(isFeatureEnabled('habits'), true);
    assert.equal(isFeatureEnabled('kanban'), true);
    assert.equal(isFeatureEnabled('attendance'), true);
    assert.equal(isFeatureEnabled('anything-not-in-the-disabled-set'), true);
});

test('requireFeature: a disabled feature 404s before next() runs, with no trace of why', () => {
    const { req, res, result } = fakeReqRes('/api/notes?x=1');
    let nextCalled = false;
    requireFeature('notes')(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    const { statusCode, body } = result();
    assert.equal(statusCode, 404);
    assert.equal(body.error, 'Route not found');
    assert.equal(body.path, '/api/notes'); // query string stripped, same as requireCronSecret
});

test('requireFeature: an enabled feature calls next() and never touches res', () => {
    const { req, res } = fakeReqRes('/api/habits');
    let nextCalled = false;
    let touchedRes = false;
    res.status = () => { touchedRes = true; return res; };
    requireFeature('habits')(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(touchedRes, false);
});

test('DISABLED_FEATURES is exactly the agreed v1 list', () => {
    assert.deepEqual([...DISABLED_FEATURES].sort(), ['finance', 'goals', 'notes', 'timetrack']);
});
