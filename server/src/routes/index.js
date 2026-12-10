const { Router } = require('express');
const mongoose = require('mongoose');
const { CATEGORIES } = require('../config/constants');

const router = Router();

router.get('/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ success: dbUp, data: { status: dbUp ? 'ok' : 'degraded' } });
});

router.get('/meta/categories', (req, res) => {
  res.json({ success: true, data: CATEGORIES });
});

router.use('/auth', require('./auth.routes'));
router.use('/transactions', require('./transaction.routes'));
router.use('/budgets', require('./budget.routes'));
router.use('/dashboard', require('./dashboard.routes'));
router.use('/analytics', require('./analytics.routes'));

module.exports = router;
