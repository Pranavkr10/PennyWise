const Transaction = require('../models/Transaction');
const { toObjectId } = require('./spending.service');
const { yearRange, periodRange } = require('../utils/dates');
const { fromPaise, round2 } = require('../utils/money');

/** Income vs expense for each of the 12 months of a year. */
async function getMonthlyTrend(userId, year) {
  const { start, end } = yearRange(year);
  const rows = await Transaction.aggregate([
    { $match: { userId: toObjectId(userId), date: { $gte: start, $lt: end } } },
    {
      $group: {
        // Dates are stored at UTC midnight, and $month uses UTC.
        _id: { month: { $month: '$date' }, type: '$type' },
        total: { $sum: '$amountPaise' },
      },
    },
  ]);

  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, income: 0, expense: 0 }));
  for (const row of rows) months[row._id.month - 1][row._id.type] = row.total;

  const totals = months.reduce(
    (acc, m) => ({ income: acc.income + m.income, expense: acc.expense + m.expense }),
    { income: 0, expense: 0 },
  );

  return {
    year,
    months: months.map((m) => ({
      month: m.month,
      income: fromPaise(m.income),
      expense: fromPaise(m.expense),
      net: fromPaise(m.income - m.expense),
    })),
    totals: {
      income: fromPaise(totals.income),
      expense: fromPaise(totals.expense),
      net: fromPaise(totals.income - totals.expense),
    },
  };
}

/** Expense split by category for a whole year, or a single month when given. */
async function getCategorySplit(userId, year, month) {
  const { start, end } = periodRange(year, month);
  const rows = await Transaction.aggregate([
    { $match: { userId: toObjectId(userId), type: 'expense', date: { $gte: start, $lt: end } } },
    { $group: { _id: '$category', total: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
    { $sort: { total: -1, _id: 1 } },
  ]);

  const grandTotal = rows.reduce((sum, row) => sum + row.total, 0);
  return {
    year,
    month: month || null,
    total: fromPaise(grandTotal),
    categories: rows.map((row) => ({
      category: row._id,
      total: fromPaise(row.total),
      count: row.count,
      percentage: grandTotal ? round2((row.total / grandTotal) * 100) : 0,
    })),
  };
}

module.exports = { getMonthlyTrend, getCategorySplit };
