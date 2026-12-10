const AppError = require('../utils/AppError');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie sessions (OWASP "custom request header" pattern).
 * A cross-site form or <img> can't add custom headers, and a cross-site fetch
 * that does triggers a CORS preflight our allow-list rejects. Together with
 * SameSite=strict cookies this blocks forged state-changing requests,
 * including login CSRF. Bearer-token requests aren't CSRF-able and are exempt.
 */
function requireCsrfHeader(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if ((req.headers.authorization || '').startsWith('Bearer ')) return next();
  if (req.get('X-Requested-With') === 'XMLHttpRequest') return next();
  next(new AppError(403, 'Missing X-Requested-With header'));
}

module.exports = { requireCsrfHeader };
