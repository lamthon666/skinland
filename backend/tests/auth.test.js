const test = require('node:test');
const assert = require('node:assert/strict');
const { createRequireAdmin } = require('../middlewares/auth');

const response = () => ({
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
});

test('admin middleware rejects anonymous users', async () => {
    const middleware = createRequireAdmin({ query: async () => [[]] });
    const res = response();
    await middleware({ isAuthenticated: () => false }, res, () => assert.fail('next called'));
    assert.equal(res.statusCode, 401);
});

test('admin middleware rejects regular users', async () => {
    const middleware = createRequireAdmin({ query: async () => [[{ role: 'user' }]] });
    const res = response();
    await middleware({ isAuthenticated: () => true, user: { id: 2 } }, res, () => assert.fail('next called'));
    assert.equal(res.statusCode, 403);
});

test('admin middleware allows admins', async () => {
    const middleware = createRequireAdmin({ query: async () => [[{ role: 'admin' }]] });
    let called = false;
    await middleware({ isAuthenticated: () => true, user: { id: 1 } }, response(), () => { called = true; });
    assert.equal(called, true);
});
