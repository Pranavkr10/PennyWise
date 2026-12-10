require('dotenv').config({ quiet: true });

const SAME_SITE_VALUES = ['strict', 'lax', 'none'];
const MIN_SECRET_LENGTH = 32;
const PLACEHOLDER_SECRETS = ['change-me', 'secret', 'changeme', 'your-secret'];

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  // Short-lived: active sessions are renewed automatically (see auth middleware).
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '2h',
  JWT_ISSUER: process.env.JWT_ISSUER || 'pennywise-api',
  JWT_AUDIENCE: process.env.JWT_AUDIENCE || 'pennywise-web',
  // "strict" works when the browser reaches the API on the app's own origin (dev proxy,
  // Vercel rewrite). Use "none" only for a cross-site API, which some browsers block.
  COOKIE_SAME_SITE: (process.env.COOKIE_SAME_SITE || 'strict').toLowerCase(),
  // Number of proxy hops in front of the API (Render = 1). Used for client IPs.
  TRUST_PROXY: Number(process.env.TRUST_PROXY ?? 1),
  CLIENT_URL: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean),
};

env.isProduction = env.NODE_ENV === 'production';
env.isTest = env.NODE_ENV === 'test';

/** Fails fast on configuration that would make the deployment insecure or broken. */
function assertEnv() {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((key) => !env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  const weakSecret =
    env.JWT_SECRET.length < MIN_SECRET_LENGTH ||
    PLACEHOLDER_SECRETS.includes(env.JWT_SECRET.toLowerCase()) ||
    new Set(env.JWT_SECRET).size < 10;
  if (weakSecret) {
    const message = `JWT_SECRET must be at least ${MIN_SECRET_LENGTH} random characters`;
    if (env.isProduction) throw new Error(message);
    if (!env.isTest) console.warn(`Warning: ${message} (allowed outside production)`);
  }

  if (!SAME_SITE_VALUES.includes(env.COOKIE_SAME_SITE)) {
    throw new Error(`COOKIE_SAME_SITE must be one of: ${SAME_SITE_VALUES.join(', ')}`);
  }
  if (!Number.isInteger(env.TRUST_PROXY) || env.TRUST_PROXY < 0) {
    throw new Error('TRUST_PROXY must be a non-negative integer');
  }
  if (env.isProduction && env.MONGO_URI === 'memory') {
    throw new Error('MONGO_URI=memory is not allowed in production');
  }
}

module.exports = { env, assertEnv, MIN_SECRET_LENGTH };
