const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const MongoRateLimitStore = require('./mongoRateLimitStore');
const { env } = require('../config/env');

const MINUTE = 60 * 1000;
const tooMany = (message) => ({ success: false, message, errors: [] });

/**
 * Builds the auth limiters. Counts live in MongoDB (shared by all instances).
 * Exported as a factory so tests can build enabled limiters on a tiny app.
 */
function createAuthLimiters({ enabled = !env.isTest, store = () => new MongoRateLimitStore() } = {}) {
  const common = {
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => !enabled,
    // If the database is briefly unreachable, let the request through rather than lock everyone out.
    passOnStoreError: true,
  };

  return {
    // Brute force on one account: 10 attempts per 15 min per IP + email.
    // Only failed logins count, so a user who gets in isn't penalised.
    login: rateLimit({
      ...common,
      windowMs: 15 * MINUTE,
      limit: 10,
      skipSuccessfulRequests: true,
      store: store(),
      keyGenerator: (req) => `login:${ipKeyGenerator(req.ip)}:${String(req.body?.email || '').toLowerCase().trim()}`,
      message: tooMany('Too many failed login attempts. Try again in 15 minutes.'),
    }),
    // Account spam: 5 sign-ups per hour per IP.
    register: rateLimit({
      ...common,
      windowMs: 60 * MINUTE,
      limit: 5,
      store: store(),
      keyGenerator: (req) => `register:${ipKeyGenerator(req.ip)}`,
      message: tooMany('Too many accounts created from this network. Try again later.'),
    }),
  };
}

module.exports = { createAuthLimiters };
