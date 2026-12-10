const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { toObjectId, getSpendByCategory } = require('./spending.service');
const { monthRange } = require('../utils/dates');
const { round2 } = require('../utils/money');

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
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    // All-time balance (what the user actually has left overall).
    Transaction.aggregate([
      { $match: { userId: uid } },
      { $group: { _id: '$type', total: { $sum: '$amount' } } },
    ]),
    Transaction.find({ userId: uid, date: { $gte: start, $lt: end } })
      .sort({ date: -1, createdAt: -1 })
      .limit(5),
    Budget.find({ userId: uid, month, year }).lean(),
    getSpendByCategory(userId, month, year),
  ]);

  let totalIncome = 0;
  let totalExpenses = 0;
  let transactionCount = 0;
  const breakdown = [];

  for (const row of monthRows) {
    transactionCount += row.count;
    if (row._id.type === 'income') {
      totalIncome += row.total;
    } else {
      totalExpenses += row.total;
      breakdown.push({ category: row._id.category, total: round2(row.total) });
    }
  }

  const categoryBreakdown = breakdown
    .sort((a, b) => b.total - a.total)
    .map((item) => ({
      ...item,
      percentage: totalExpenses ? round2((item.total / totalExpenses) * 100) : 0,
    }));

  const allTime = Object.fromEntries(allTimeRows.map((row) => [row._id, row.total]));
  const exceededBudgets = budgets.filter((b) => (spendByCategory[b.category] || 0) > b.monthlyLimit);

  return {
    month,
    year,
    totalIncome: round2(totalIncome),
    totalExpenses: round2(totalExpenses),
    balance: round2(totalIncome - totalExpenses),
    savingsRate: totalIncome ? round2(((totalIncome - totalExpenses) / totalIncome) * 100) : null,
    overallBalance: round2((allTime.income || 0) - (allTime.expense || 0)),
    transactionCount,
    categoryBreakdown,
    recentTransactions,
    budgets: {
      total: budgets.length,
      exceeded: exceededBudgets.map((b) => ({
        category: b.category,
        limit: round2(b.monthlyLimit),
        spent: spendByCategory[b.category],
        overspentBy: round2(spendByCategory[b.category] - b.monthlyLimit),
      })),
    },
  };
}

module.exports = { getSummary };
