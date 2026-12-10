const { matchedData } = require('express-validator');
const Transaction = require('../models/Transaction');
const AppError = require('../utils/AppError');
const { checkBudgetAlert } = require('../services/budgetAlert.service');
const { dayRange } = require('../utils/dates');
const { toPaise } = require('../utils/money');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Validated request body (rupees) → persisted fields (paise). */
function toFields({ type, amount, category, date, description }) {
  return { type, amountPaise: toPaise(amount), category, date, description: description ?? '' };
}

async function list(req, res) {
  const { type, category, from, to, q, page = 1, limit = 20 } = matchedData(req, {
    locations: ['query'],
  });

  const filter = { userId: req.user.id };
  if (type) filter.type = type;
  if (category) filter.category = category;
  if (from || to) filter.date = dayRange(from, to);
  if (q) filter.description = { $regex: escapeRegex(q), $options: 'i' };

  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Transaction.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

async function getOne(req, res) {
  const transaction = await Transaction.findOne({ _id: req.params.id, userId: req.user.id });
  if (!transaction) throw new AppError(404, 'Transaction not found');
  res.json({ success: true, data: transaction });
}

async function create(req, res) {
  const fields = toFields(matchedData(req, { locations: ['body'] }));
  const transaction = await Transaction.create({ ...fields, userId: req.user.id });
  const budgetWarning = await checkBudgetAlert(req.user.id, transaction);

  res.status(201).json({ success: true, data: transaction, budgetWarning });
}

async function update(req, res) {
  // Ownership is part of the query itself: another user's id simply isn't found.
  const transaction = await Transaction.findOne({ _id: req.params.id, userId: req.user.id });
  if (!transaction) throw new AppError(404, 'Transaction not found');

  // save() runs full document validation, including the type ↔ category check.
  transaction.set(toFields(matchedData(req, { locations: ['body'] })));
  await transaction.save();

  const budgetWarning = await checkBudgetAlert(req.user.id, transaction);
  res.json({ success: true, data: transaction, budgetWarning });
}

async function remove(req, res) {
  const transaction = await Transaction.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.id,
  });
  if (!transaction) throw new AppError(404, 'Transaction not found');
  res.json({ success: true, data: { id: transaction.id } });
}

module.exports = { list, getOne, create, update, remove };
