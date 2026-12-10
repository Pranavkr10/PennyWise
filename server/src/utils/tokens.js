const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

const ALGORITHM = 'HS256';

/** Signs a session token. `ver` lets the server revoke every token on logout. */
function signToken(user) {
  return jwt.sign({ ver: user.tokenVersion || 0 }, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: String(user._id || user.id),
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

/** Verifies signature, algorithm, issuer, audience and expiry. Throws on failure. */
function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: [ALGORITHM],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

module.exports = { signToken, verifyToken };
