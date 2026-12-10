const { Router } = require('express');
const mongoose = require('mongoose');
const C = require('../config/constants');
const { MAX_RUPEES } = require('../utils/money');

const router = Router();

router.get('/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ success: dbUp, data: { status: dbUp ? 'ok' : 'degraded' } });
});

/**
 * The validation contract: the client builds its dropdowns and form rules
 * from this, so the server stays the single source of truth. Client-side
 * checks are UX only; the API re-validates everything.
 */
const META = Object.freeze({
  categories: C.CATEGORIES,
  rules: {
    amount: { min: 0.01, max: MAX_RUPEES, decimals: 2 },
    description: { maxLength: C.DESCRIPTION_MAX },
    name: { maxLength: C.NAME_MAX },
    password: { minLength: C.PASSWORD_MIN, maxLength: C.PASSWORD_MAX, letter: true, digit: true },
    year: { min: C.YEAR_MIN, max: C.YEAR_MAX },
  },
});

router.get('/meta', (req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({ success: true, data: META });
});

router.use('/auth', require('./auth.routes'));
router.use('/transactions', require('./transaction.routes'));
router.use('/budgets', require('./budget.routes'));
router.use('/dashboard', require('./dashboard.routes'));
router.use('/analytics', require('./analytics.routes'));

module.exports = router;
