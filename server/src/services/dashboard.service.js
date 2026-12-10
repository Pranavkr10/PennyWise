const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { toObjectId, getSpendByCategoryPaise } = require('./spending.service');
const { monthRange } = require('../utils/dates');
const { fromPaise, round2 } = require('../utils/money');

async function getSummary(userId, month, year) {
  const uid = toObjectId(userId);
  const { start, end } = monthRange(month, year);

  const [monthRows, allTimeRows, recentTransactions, budgets, spendByCategory] = await Promise.all([
    // Month totals grouped by type + category in a single pass.
    Transaction.aggregate([
      { $match: { userId: uid, date: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: { type: '$type', category: '$category' },
          total: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
    ]),
    // All-time balance (what the user actually has left overall).
    Transaction.aggregate([
      { $match: { userId: uid } },
      { $group: { _id: '$type', total: { $sum: '$amountPaise' } } },
    ]),
    Transaction.find({ userId: uid, date: { $gte: start, $lt: end } })
      .sort({ date: -1, createdAt: -1 })
      .limit(5),
    Budget.find({ userId: uid, month, year }).lean(),
    getSpendByCategoryPaise(userId, month, year),
  ]);

  // Everything below is integer paise until the response is built.
  let incomePaise = 0;
  let expensePaise = 0;
  let transactionCount = 0;
  const breakdown = [];

  for (const row of monthRows) {
    transactionCount += row.count;
    if (row._id.type === 'income') {
      incomePaise += row.total;
    } else {
      expensePaise += row.total;
      breakdown.push({ category: row._id.category, totalPaise: row.total });
    }
  }

  const allTime = Object.fromEntries(allTimeRows.map((row) => [row._id, row.total]));
  const exceeded = budgets.filter((b) => (spendByCategory[b.category] || 0) > b.monthlyLimitPaise);

  return {
    month,
    year,
    totalIncome: fromPaise(incomePaise),
    totalExpenses: fromPaise(expensePaise),
    balance: fromPaise(incomePaise - expensePaise),
    savingsRate: incomePaise ? round2(((incomePaise - expensePaise) / incomePaise) * 100) : null,
    overallBalance: fromPaise((allTime.income || 0) - (allTime.expense || 0)),
    transactionCount,
    categoryBreakdown: breakdown
      .sort((a, b) => b.totalPaise - a.totalPaise)
      .map(({ category, totalPaise }) => ({
        category,
        total: fromPaise(totalPaise),
        percentage: expensePaise ? round2((totalPaise / expensePaise) * 100) : 0,
      })),
    recentTransactions,
    budgets: {
      total: budgets.length,
      exceeded: exceeded.map((b) => ({
        category: b.category,
        limit: fromPaise(b.monthlyLimitPaise),
        spent: fromPaise(spendByCategory[b.category]),
        overspentBy: fromPaise(spendByCategory[b.category] - b.monthlyLimitPaise),
      })),
    },
  };
}

module.exports = { getSummary };
