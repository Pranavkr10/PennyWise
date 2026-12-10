const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { setup, teardown, resetDB } = require('./helpers');
const express = require('express');
const request = require('supertest');
const { createAuthLimiters } = require('../src/middleware/rateLimit.middleware');
const MongoRateLimitStore = require('../src/middleware/mongoRateLimitStore');

/**
 * A stand-in API instance with the real limiters enabled. Login succeeds only
 * for password "right", so we can tell failed and successful attempts apart.
 */
function instance() {
  const app = express();
  app.use(express.json());
  const limit = createAuthLimiters({ enabled: true });
  app.post('/login', limit.login, (req, res) =>
    res.status(req.body.password === 'right' ? 200 : 401).json({}),
  );
  app.post('/register', limit.register, (req, res) => res.status(201).json({}));
  return app;
}

const login = (app, email, password = 'wrong') =>
  request(app).post('/login').send({ email, password });

describe('Auth rate limiting (MongoDB-backed store)', () => {
  before(setup);
  after(teardown);
  beforeEach(resetDB);

  it('locks an account after 10 failed logins, without affecting other accounts', async () => {
    const app = instance();
    for (let i = 0; i < 10; i += 1) assert.equal((await login(app, 'victim@x.com')).status, 401);

    const blocked = await login(app, 'victim@x.com');
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /Too many failed login attempts/);
    assert.ok(blocked.headers['ratelimit'], 'standard RateLimit header is sent');

    assert.equal((await login(app, 'someone-else@x.com')).status, 401, 'other emails unaffected');
  });

  it('does not count successful logins', async () => {
    const app = instance();
    for (let i = 0; i < 15; i += 1) {
      assert.equal((await login(app, 'user@x.com', 'right')).status, 200);
    }
  });

  it('shares counts across API instances', async () => {
    const a = instance();
    const b = instance();
    for (let i = 0; i < 5; i += 1) await login(a, 'shared@x.com');
    for (let i = 0; i < 5; i += 1) await login(b, 'shared@x.com');
    assert.equal((await login(a, 'shared@x.com')).status, 429, '10 failures split over 2 instances');

    for (let i = 0; i < 5; i += 1) await request(a).post('/register').send({});
    assert.equal((await request(b).post('/register').send({})).status, 429, 'register: 5 per hour');
  });

  it('starts a new window once the old one expires', async () => {
    const store = new MongoRateLimitStore({ prefix: 'unit:' });
    store.init({ windowMs: 150 });
    assert.equal((await store.increment('k')).totalHits, 1);
    assert.equal((await store.increment('k')).totalHits, 2);
    assert.equal((await store.get('k')).totalHits, 2);

    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(await store.get('k'), undefined, 'expired window reads as empty');
    const fresh = await store.increment('k');
    assert.equal(fresh.totalHits, 1);
    assert.ok(fresh.resetTime > new Date());

    await store.decrement('k');
    assert.equal((await store.get('k')).totalHits, 0);
    await store.resetKey('k');
    assert.equal(await store.get('k'), undefined);
  });

  it('counts concurrent hits atomically', async () => {
    const store = new MongoRateLimitStore({ prefix: 'race:' });
    store.init({ windowMs: 60_000 });
    const results = await Promise.all(Array.from({ length: 20 }, () => store.increment('k')));
    const hits = results.map((r) => r.totalHits).sort((x, y) => x - y);
    assert.deepEqual(hits, Array.from({ length: 20 }, (_, i) => i + 1));
  });
});
