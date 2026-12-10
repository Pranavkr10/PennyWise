const { matchedData } = require('express-validator');
const { getSummary } = require('../services/dashboard.service');
const { currentMonth } = require('../utils/dates');

async function summary(req, res) {
  const now = currentMonth();
  const { month = now.month, year = now.year } = matchedData(req, { locations: ['query'] });
  res.json({ success: true, data: await getSummary(req.user.id, month, year) });
}

module.exports = { summary };
