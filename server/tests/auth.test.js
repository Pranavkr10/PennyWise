const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { api, setup, teardown, registerUser, auth } = require('./helpers');

describe('Auth', () => {
  before(setup);
  after(teardown);

  it('registers a user and never returns the password', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'secret123' });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.email, 'asha@example.com');
    assert.equal(res.body.data.user.password, undefined);
    assert.ok(!JSON.stringify(res.body).includes('secret123'));
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Asha 2', email: 'asha@example.com', password: 'secret123' });
    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  it('validates register input', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    const fields = res.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });

  it('logs in with correct credentials, without leaking the hash', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'secret123' });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.password, undefined);
    assert.ok(!JSON.stringify(res.body).includes('$2'));
  });

  it('rejects a wrong password with a generic 401', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'wrongpass1' });
    assert.equal(res.status, 401);
    assert.equal(res.body.message, 'Invalid email or password');
    assert.equal(res.body.data, undefined);
  });

  it('protects routes: no token, tampered token, foreign secret, valid token', async () => {
    const { token, user } = await registerUser();

    const none = await api().get('/api/auth/me');
    assert.equal(none.status, 401);

    const tampered = await api().get('/api/auth/me').set(auth(`${token.slice(0, -2)}xx`));
    assert.equal(tampered.status, 401);

    const forged = jwt.sign({ sub: user.id }, 'some-other-secret');
    const forgedRes = await api().get('/api/transactions').set(auth(forged));
    assert.equal(forgedRes.status, 401);

    const ok = await api().get('/api/auth/me').set(auth(token));
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.user.id, user.id);
  });

  it('returns JSON 404 for unknown routes and 400 for malformed JSON', async () => {
    const missing = await api().get('/api/nope');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.success, false);

    const bad = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    assert.equal(bad.status, 400);
    assert.equal(bad.body.message, 'Malformed JSON in request body');
  });
});
