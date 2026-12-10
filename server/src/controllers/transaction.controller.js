const { matchedData } = require('express-validator');
const Transaction = require('../models/Transaction');
const AppError = require('../utils/AppError');
const { checkBudgetAlert } = require('../services/budgetAlert.service');

const DAY_MS = 24 * 60 * 60 * 1000;
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function list(req, res) {
  const { type, category, from, to, q, page = 1, limit = 20 } = matchedData(req, {
    locations: ['query'],
  });

  const filter = { userId: req.user.id };
  if (type) filter.type = type;
  if (category) filter.category = category;
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lt = new Date(to.getTime() + DAY_MS); // "to" is inclusive
  }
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
  const fields = matchedData(req, { locations: ['body'] });
  const transaction = await Transaction.create({
    ...fields,
    description: fields.description ?? '',
    userId: req.user.id,
  });
  const budgetWarning = await checkBudgetAlert(req.user.id, transaction);

  res.status(201).json({ success: true, data: transaction, budgetWarning });
}

async function update(req, res) {
  const fields = matchedData(req, { locations: ['body'] });
  // Ownership is part of the query itself: another user's id simply isn't found.
  const transaction = await Transaction.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { ...fields, description: fields.description ?? '' },
    { returnDocument: 'after', runValidators: true },
  );
  if (!transaction) throw new AppError(404, 'Transaction not found');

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
