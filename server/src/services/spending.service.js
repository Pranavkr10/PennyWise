const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const { monthRange } = require('../utils/dates');
const { round2 } = require('../utils/money');

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

/** Total expense spend per category for one user in one month: { Food: 1200, ... } */
async function getSpendByCategory(userId, month, year) {
  const { start, end } = monthRange(month, year);
  const rows = await Transaction.aggregate([
    { $match: { userId: toObjectId(userId), type: 'expense', date: { $gte: start, $lt: end } } },
    { $group: { _id: '$category', total: { $sum: '$amount' } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, round2(row.total)]));
}

/** Total expense spend for one category in one month. */
async function getCategorySpend(userId, category, month, year) {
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
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return round2(row?.total || 0);
}

module.exports = { toObjectId, getSpendByCategory, getCategorySpend };
