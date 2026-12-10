const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken, verifyToken } = require('../utils/tokens');
const { COOKIE_NAME, setAuthCookie } = require('../utils/authCookie');

/**
 * Reads the session token: the httpOnly cookie (browsers) or a Bearer header
 * (scripts/Postman). Bearer requests can't be forged cross-site, so they skip
 * the CSRF header check; cookie requests don't.
 */
function readToken(req) {
  const [scheme, value] = (req.headers.authorization || '').split(' ');
  if (scheme === 'Bearer' && value) return { token: value, source: 'header' };
  const cookie = req.cookies?.[COOKIE_NAME];
  if (cookie) return { token: cookie, source: 'cookie' };
  return null;
}

/** Verifies the token and returns { user, payload, source } or throws 401. */
async function authenticate(req) {
  const found = readToken(req);
  if (!found) throw new AppError(401, 'Authentication required');

  let payload;
  try {
    payload = verifyToken(found.token);
  } catch {
    throw new AppError(401, 'Invalid or expired session');
  }

  // Deleted accounts and tokens issued before the last logout are rejected.
  const user = await User.findById(payload.sub).select('+tokenVersion');
  if (!user || (user.tokenVersion || 0) !== payload.ver) {
    throw new AppError(401, 'Invalid or expired session');
  }
  return { user, payload, source: found.source };
}

/**
 * Attaches req.user = { id }. The user id ALWAYS comes from the verified
 * token — never from body/query — so every query is scoped to that user.
 * Cookie sessions past half their lifetime are renewed (sliding expiry), so
 * tokens stay short-lived without logging out active users.
 */
async function protect(req, res, next) {
  const { user, payload, source } = await authenticate(req);
  req.user = { id: String(user._id) };

  const lifetime = payload.exp - payload.iat;
  const remaining = payload.exp - Math.floor(Date.now() / 1000);
  if (source === 'cookie' && remaining < lifetime / 2) {
    setAuthCookie(res, signToken(user));
  }
  next();
}

module.exports = { protect, authenticate };
