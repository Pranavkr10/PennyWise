process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-0123456789-abcdefghijklmnop';
process.env.JWT_EXPIRES_IN = '1h';

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };
const METHODS = new Set(['get', 'post', 'put', 'delete', 'patch']);

/** Adds the CSRF header the browser client always sends. */
function withCsrf(target) {
  return new Proxy(target, {
    get(obj, prop) {
      const value = obj[prop];
      if (METHODS.has(prop)) return (...args) => value.apply(obj, args).set(CSRF_HEADER);
      return typeof value === 'function' ? value.bind(obj) : value;
    },
  });
}

const api = () => withCsrf(request(app));
/** A cookie-keeping client, like a browser. */
const browser = () => withCsrf(request.agent(app));

/** Extracts the session token from a Set-Cookie header. */
function sessionCookie(res) {
  const cookie = (res.headers['set-cookie'] || []).find((c) => c.startsWith('pw_session='));
  return cookie && { raw: cookie, token: cookie.split(';')[0].slice('pw_session='.length) };
}

async function setup() {
  await connectDB('memory');
}

async function teardown() {
  await disconnectDB();
}

async function resetDB() {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})),
  );
}

let counter = 0;
async function registerUser(overrides = {}) {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}@example.com`,
    password: 'Passw0rd!',
    ...overrides,
  };
  const res = await api().post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  // Scripts/tests use the session token as a Bearer header; browsers use the cookie.
  return { token: sessionCookie(res).token, user: res.body.data.user, credentials: body };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

/** Current-month calendar date, e.g. "2026-12-05". */
function dayThisMonth(day = 5) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day)).toISOString().slice(0, 10);
}

function thisMonth() {
  const now = new Date();
  return { month: now.getUTCMonth() + 1, year: now.getUTCFullYear() };
}

module.exports = { api, browser, sessionCookie, CSRF_HEADER, setup, teardown, resetDB, registerUser, auth, dayThisMonth, thisMonth };
