const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const { monthRange } = require('../utils/dates');

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

/** Expense spend per category (in paise) for one user in one month: { Food: 120000, ... } */
async function getSpendByCategoryPaise(userId, month, year) {
  const { start, end } = monthRange(month, year);
  const rows = await Transaction.aggregate([
    { $match: { userId: toObjectId(userId), type: 'expense', date: { $gte: start, $lt: end } } },
    { $group: { _id: '$category', total: { $sum: '$amountPaise' } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.total]));
}

/** Expense spend (in paise) for one category in one month. */
async function getCategorySpendPaise(userId, category, month, year) {
  const { start, end } = monthRange(month, year);
  const [row] = await Transaction.aggregate([
    {
      $match: {
        userId: toObjectId(userId),
        type: 'expense',
        category,
        date: { $gte: start, $lt: end },
      },
    },
    { $group: { _id: null, total: { $sum: '$amountPaise' } } },
  ]);
  return row?.total || 0;
}

module.exports = { toObjectId, getSpendByCategoryPaise, getCategorySpendPaise };
