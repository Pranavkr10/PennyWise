const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

const COOKIE_NAME = 'pw_session';

const baseOptions = () => ({
  httpOnly: true, // not readable from JavaScript, so XSS can't exfiltrate it
  secure: env.isProduction || env.COOKIE_SAME_SITE === 'none',
  sameSite: env.COOKIE_SAME_SITE,
  path: '/api',
});

/** Sets the session cookie to expire with the token itself. */
function setAuthCookie(res, token) {
  const { exp } = jwt.decode(token);
  res.cookie(COOKIE_NAME, token, { ...baseOptions(), expires: new Date(exp * 1000) });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, baseOptions());
}

module.exports = { COOKIE_NAME, setAuthCookie, clearAuthCookie };
