const { rateLimit } = require('express-rate-limit');
const { env } = require('../config/env');

/** Slows down credential stuffing on login/register. */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  message: { success: false, message: 'Too many attempts, please try again later', errors: [] },
});

module.exports = { authLimiter };
