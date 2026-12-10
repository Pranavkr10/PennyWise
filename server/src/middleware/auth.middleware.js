const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');

/**
 * Verifies the Bearer token and attaches req.user = { id }.
 * The user id ALWAYS comes from the verified token — never from body/query —
 * so every downstream query is scoped to the authenticated user.
 */
async function protect(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'Authentication required');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }

  // Reject tokens belonging to accounts that no longer exist.
  const exists = await User.exists({ _id: payload.sub });
  if (!exists) throw new AppError(401, 'Invalid or expired token');

  req.user = { id: String(payload.sub) };
  next();
}

module.exports = { protect };
