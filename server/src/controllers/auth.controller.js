const { matchedData } = require('express-validator');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../utils/tokens');
const { setAuthCookie, clearAuthCookie } = require('../utils/authCookie');
const { authenticate } = require('../middleware/auth.middleware');

/** Starts a session. The token travels only in the httpOnly cookie, never in the body. */
function startSession(res, user, status = 200) {
  setAuthCookie(res, signToken(user));
  res.status(status).json({ success: true, data: { user } });
}

async function register(req, res) {
  const { name, email, password } = matchedData(req, { locations: ['body'] });

  if (await User.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists', [
      { field: 'email', message: 'An account with this email already exists' },
    ]);
  }

  const user = await User.create({ name, email, password });
  startSession(res, user, 201);
}

async function login(req, res) {
  const { email, password } = matchedData(req, { locations: ['body'] });

  const user = await User.findOne({ email }).select('+password +tokenVersion');
  // Same message for unknown email and wrong password: don't reveal which accounts exist.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, 'Invalid email or password');
  }

  startSession(res, user);
}

/**
 * Ends the session everywhere: bumping tokenVersion invalidates every token
 * issued so far (including a copy taken off this device). Always clears the
 * cookie, even if the session had already expired.
 */
async function logout(req, res) {
  try {
    const { user } = await authenticate(req);
    await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
  } catch {
    // Already logged out or expired — nothing to revoke.
  }
  clearAuthCookie(res);
  res.json({ success: true, data: null });
}

async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new AppError(401, 'Invalid or expired session');
  res.json({ success: true, data: { user } });
}

module.exports = { register, login, logout, me };
