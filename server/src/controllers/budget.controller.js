const { matchedData } = require('express-validator');
const Budget = require('../models/Budget');
const AppError = require('../utils/AppError');
const { getSpendByCategory } = require('../services/spending.service');
const { currentMonth } = require('../utils/dates');
const { round2 } = require('../utils/money');

/** Adds live spend figures to a budget so the UI can draw progress bars. */
function withProgress(budget, spent = 0) {
  const json = budget.toJSON();
  const percentUsed = json.monthlyLimit ? round2((spent / json.monthlyLimit) * 100) : 0;
  return {
    ...json,
    spent,
    remaining: round2(json.monthlyLimit - spent),
    percentUsed,
    exceeded: spent > json.monthlyLimit,
  };
}

async function list(req, res) {
  const now = currentMonth();
  const { month = now.month, year = now.year } = matchedData(req, { locations: ['query'] });

  const [budgets, spend] = await Promise.all([
    Budget.find({ userId: req.user.id, month, year }).sort({ category: 1 }),
    getSpendByCategory(req.user.id, month, year),
  ]);

  res.json({
    success: true,
    data: budgets.map((b) => withProgress(b, spend[b.category] || 0)),
    meta: { month, year },
  });
}

async function create(req, res) {
  const { category, monthlyLimit, month, year } = matchedData(req, { locations: ['body'] });
  const key = { userId: req.user.id, category, month, year };

  // Friendly 409 up front; the unique index still guards against races.
  if (await Budget.exists(key)) {
    throw new AppError(409, `A ${category} budget already exists for this month`);
  }

  const budget = await Budget.create({ ...key, monthlyLimit });
  const spend = await getSpendByCategory(req.user.id, month, year);
  res.status(201).json({ success: true, data: withProgress(budget, spend[category] || 0) });
}

async function update(req, res) {
  const { monthlyLimit } = matchedData(req, { locations: ['body'] });
  const budget = await Budget.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { monthlyLimit },
    { returnDocument: 'after', runValidators: true },
  );
  if (!budget) throw new AppError(404, 'Budget not found');

  const spend = await getSpendByCategory(req.user.id, budget.month, budget.year);
  res.json({ success: true, data: withProgress(budget, spend[budget.category] || 0) });
}

async function remove(req, res) {
  const budget = await Budget.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
  if (!budget) throw new AppError(404, 'Budget not found');
  res.json({ success: true, data: { id: budget.id } });
}

module.exports = { list, create, update, remove };
