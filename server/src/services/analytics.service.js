const Transaction = require('../models/Transaction');
const { toObjectId } = require('./spending.service');
const { monthRange } = require('../utils/dates');
const { round2 } = require('../utils/money');

/** Income vs expense for each of the 12 months of a year. */
async function getMonthlyTrend(userId, year) {
  const rows = await Transaction.aggregate([
    {
      $match: {
        userId: toObjectId(userId),
        date: { $gte: new Date(Date.UTC(year, 0, 1)), $lt: new Date(Date.UTC(year + 1, 0, 1)) },
      },
    },
    {
      $group: {
        _id: { month: { $month: '$date' }, type: '$type' },
        total: { $sum: '$amount' },
      },
    },
  ]);

  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, income: 0, expense: 0 }));
  for (const row of rows) {
    months[row._id.month - 1][row._id.type] = round2(row.total);
  }

  const totals = months.reduce(
    (acc, m) => ({ income: acc.income + m.income, expense: acc.expense + m.expense }),
    { income: 0, expense: 0 },
  );

  return {
    year,
    months: months.map((m) => ({ ...m, net: round2(m.income - m.expense) })),
    totals: {
      income: round2(totals.income),
      expense: round2(totals.expense),
      net: round2(totals.income - totals.expense),
    },
  };
}

/** Expense split by category for a whole year, or a single month when given. */
async function getCategorySplit(userId, year, month) {
  const range = month
    ? monthRange(month, year)
    : { start: new Date(Date.UTC(year, 0, 1)), end: new Date(Date.UTC(year + 1, 0, 1)) };

  const rows = await Transaction.aggregate([
    {
      $match: {
        userId: toObjectId(userId),
        type: 'expense',
        date: { $gte: range.start, $lt: range.end },
      },
    },
    { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);

  const grandTotal = rows.reduce((sum, row) => sum + row.total, 0);
  return {
    year,
    month: month || null,
    total: round2(grandTotal),
    categories: rows.map((row) => ({
      category: row._id,
      total: round2(row.total),
      count: row.count,
      percentage: grandTotal ? round2((row.total / grandTotal) * 100) : 0,
    })),
  };
}

module.exports = { getMonthlyTrend, getCategorySplit };
