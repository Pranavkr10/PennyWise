const Budget = require('../models/Budget');
const { getCategorySpendPaise } = require('./spending.service');
const { monthOf } = require('../utils/dates');
const { fromPaise } = require('../utils/money');

/**
 * Budget alert service — decides whether a saved expense pushed (or keeps)
 * its category over the monthly budget.
 *
 * It runs AFTER the transaction is persisted, so the aggregated spend already
 * includes the new/edited amount (and, on edit, no longer includes the old
 * amount). That makes create and update share one code path and avoids
 * double-counting. The transaction is never blocked — we only warn.
 * All arithmetic is in integer paise; rupees appear only in the result.
 *
 * @param {string} userId  authenticated user id (from the JWT)
 * @param {{type: string, category: string, date: Date}} transaction  the saved transaction
 * @returns {Promise<null | {
 *   exceeded: true, category: string, month: number, year: number,
 *   limit: number, spent: number, overspentBy: number
 * }>}
 */
async function checkBudgetAlert(userId, transaction) {
  // 1. Only expenses count against a budget.
  if (!transaction || transaction.type !== 'expense') return null;

  // 2. Budgets are monthly: derive the bucket from the transaction date.
  const { month, year } = monthOf(transaction.date);

  // 3. No budget for this category/month → nothing to warn about.
  const budget = await Budget.findOne({
    userId,
    category: transaction.category,
    month,
    year,
  }).lean();
  if (!budget) return null;

  // 4. Aggregate this month's spend in the category (includes this transaction).
  const spentPaise = await getCategorySpendPaise(userId, transaction.category, month, year);

  // 5. Warn only when the limit is strictly exceeded.
  if (spentPaise <= budget.monthlyLimitPaise) return null;

  return {
    exceeded: true,
    category: transaction.category,
    month,
    year,
    limit: fromPaise(budget.monthlyLimitPaise),
    spent: fromPaise(spentPaise),
    overspentBy: fromPaise(spentPaise - budget.monthlyLimitPaise),
  };
}

module.exports = { checkBudgetAlert };
