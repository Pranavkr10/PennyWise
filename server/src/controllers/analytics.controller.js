const { matchedData } = require('express-validator');
const { getMonthlyTrend, getCategorySplit } = require('../services/analytics.service');
const { currentMonth } = require('../utils/dates');

async function monthly(req, res) {
  const { year = currentMonth().year } = matchedData(req, { locations: ['query'] });
  res.json({ success: true, data: await getMonthlyTrend(req.user.id, year) });
}

async function categories(req, res) {
  const { year = currentMonth().year, month } = matchedData(req, { locations: ['query'] });
  res.json({ success: true, data: await getCategorySplit(req.user.id, year, month) });
}

module.exports = { monthly, categories };
