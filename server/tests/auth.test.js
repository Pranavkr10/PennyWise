const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
// helpers first: it sets NODE_ENV=test before the app is loaded.
const { api, browser, sessionCookie, setup, teardown, registerUser, auth } = require('./helpers');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');

const SECRET = process.env.JWT_SECRET;
const claims = { issuer: 'pennywise-api', audience: 'pennywise-web', expiresIn: '1h' };

describe('Auth', () => {
  before(setup);
  after(teardown);

  it('registers a user, sets an httpOnly session cookie, never returns the password or token', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'secret123' });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'asha@example.com');
    assert.equal(res.body.data.token, undefined, 'token is not exposed to JavaScript');
    assert.equal(res.body.data.user.password, undefined);
    assert.equal(res.body.data.user.tokenVersion, undefined);
    assert.ok(!JSON.stringify(res.body).includes('secret123'));

    const cookie = sessionCookie(res).raw;
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    assert.match(cookie, /Path=\/api/i);
    assert.match(cookie, /Expires=/i);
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
    const fields = res.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });

  it('logs in with correct credentials, without leaking the hash', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'secret123' });
    assert.equal(res.status, 200);
    assert.ok(sessionCookie(res));
    assert.ok(!JSON.stringify(res.body).includes('$2'));
  });

  it('rejects a wrong password with a generic 401 and no cookie', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'wrongpass1' });
    assert.equal(res.status, 401);
    assert.equal(res.body.message, 'Invalid email or password');
    assert.equal(sessionCookie(res), undefined);
  });

  it('keeps a browser session via the cookie, and logout revokes every token', async () => {
    const agent = browser();
    await agent.post('/api/auth/login').send({ email: 'asha@example.com', password: 'secret123' });
    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, 'asha@example.com');

    // A copy of the token taken before logout (e.g. from another device).
    const stolen = (
      await api().post('/api/auth/login').send({ email: 'asha@example.com', password: 'secret123' })
    );
    const stolenToken = sessionCookie(stolen).token;

    const out = await agent.post('/api/auth/logout');
    assert.equal(out.status, 200);
    assert.match(sessionCookie(out).raw, /Expires=Thu, 01 Jan 1970/);

    assert.equal((await agent.get('/api/auth/me')).status, 401, 'cookie cleared');
    const reused = await api().get('/api/auth/me').set(auth(stolenToken));
    assert.equal(reused.status, 401, 'old tokens are revoked server-side');

    // Logging out twice is harmless.
    assert.equal((await api().post('/api/auth/logout')).status, 200);
  });

  it('requires the CSRF header on state-changing cookie requests', async () => {
    const credentials = { email: 'asha@example.com', password: 'secret123' };
    const login = await api().post('/api/auth/login').send(credentials);
    const cookies = login.headers['set-cookie'];

    // A forged cross-site request carries the cookie but cannot add custom headers.
    const forged = await request(app)
      .post('/api/transactions')
      .set('Cookie', cookies)
      .send({ type: 'expense', amount: 1, category: 'Food', date: '2026-01-01' });
    assert.equal(forged.status, 403);
    assert.equal(forged.body.success, false);

    const forgedLogin = await request(app).post('/api/auth/login').send(credentials);
    assert.equal(forgedLogin.status, 403, 'login CSRF is blocked too');

    // Reads need no header; Bearer clients are not CSRF-able and are exempt.
    assert.equal((await request(app).get('/api/transactions').set('Cookie', cookies)).status, 200);
    const { token } = await registerUser();
    const bearer = await request(app)
      .post('/api/transactions')
      .set(auth(token))
      .send({ type: 'expense', amount: 1, category: 'Food', date: '2026-01-01' });
    assert.equal(bearer.status, 201);
  });

  it('rejects missing, tampered, foreign-secret, wrong-claim and wrong-algorithm tokens', async () => {
    const { token, user } = await registerUser();
    const reject = async (bad, why) => {
      const res = await api().get('/api/transactions').set(auth(bad));
      assert.equal(res.status, 401, why);
    };

    assert.equal((await api().get('/api/auth/me')).status, 401, 'no token');
    await reject(`${token.slice(0, -2)}xx`, 'tampered signature');
    await reject(jwt.sign({ ver: 0 }, 'some-other-secret-0123456789abcdef', { ...claims, subject: user.id }), 'foreign secret');
    await reject(jwt.sign({ ver: 0 }, SECRET, { ...claims, issuer: 'evil', subject: user.id }), 'wrong issuer');
    await reject(jwt.sign({ ver: 0 }, SECRET, { ...claims, audience: 'other-app', subject: user.id }), 'wrong audience');
    await reject(jwt.sign({ ver: 0 }, SECRET, { ...claims, algorithm: 'HS512', subject: user.id }), 'unexpected algorithm');
    await reject(jwt.sign({ ver: 0 }, SECRET, { ...claims, expiresIn: -10, subject: user.id }), 'expired');
    const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(
      JSON.stringify({ sub: user.id, ver: 0, iss: claims.issuer, aud: claims.audience }),
    ).toString('base64url')}.`;
    await reject(unsigned, 'alg=none');

    assert.equal((await api().get('/api/auth/me').set(auth(token))).status, 200, 'valid token');
  });

  it('renews a cookie session that is past half its lifetime', async () => {
    const { user } = await registerUser();
    // A 2-hour token issued 90 minutes ago: 30 minutes left, below half its lifetime.
    const now = Math.floor(Date.now() / 1000);
    const old = jwt.sign({ ver: 0, iat: now - 90 * 60, exp: now + 30 * 60 }, SECRET, {
      issuer: claims.issuer,
      audience: claims.audience,
      subject: user.id,
    });
    const res = await request(app).get('/api/auth/me').set('Cookie', `pw_session=${old}`);
    assert.equal(res.status, 200);
    const renewed = sessionCookie(res);
    assert.ok(renewed, 'a fresh cookie is issued');
    assert.ok(jwt.decode(renewed.token).exp > jwt.decode(old).exp);

    const fresh = jwt.sign({ ver: 0 }, SECRET, { ...claims, subject: user.id });
    const untouched = await request(app).get('/api/auth/me').set('Cookie', `pw_session=${fresh}`);
    assert.equal(sessionCookie(untouched), undefined, 'young sessions are not reissued');
  });

  it('returns JSON 404 for unknown routes and 400 for malformed JSON', async () => {
    const missing = await api().get('/api/nope');
    assert.equal(missing.status, 404);

    const bad = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    assert.equal(bad.status, 400);
    assert.equal(bad.body.message, 'Malformed JSON in request body');
  });
});
