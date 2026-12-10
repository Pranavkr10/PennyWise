/**
 * Seeds a demo account with three months of sample data.
 *   npm run seed            (uses MONGO_URI from server/.env)
 * Re-running resets the demo user's data; other users are untouched.
 */
const mongoose = require('mongoose');
const { env, assertEnv } = require('../src/config/env');
const User = require('../src/models/User');
const Transaction = require('../src/models/Transaction');
const Budget = require('../src/models/Budget');
const { toPaise } = require('../src/utils/money');

const DEMO = { name: 'Demo User', email: 'demo@pennywise.test', password: 'Demo1234' };

async function seed() {
  assertEnv();
  if (env.MONGO_URI === 'memory') {
    throw new Error('Seeding an in-memory database is pointless; point MONGO_URI at a real MongoDB');
  }
  await mongoose.connect(env.MONGO_URI);

  let user = await User.findOne({ email: DEMO.email });
  if (!user) user = await User.create(DEMO);
  await Promise.all([Transaction.deleteMany({ userId: user._id }), Budget.deleteMany({ userId: user._id })]);

  const now = new Date();
  const monthStart = (offset) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
  };
  const day = ({ year, month }, d) => new Date(Date.UTC(year, month - 1, d));

  const transactions = [];
  for (const offset of [2, 1, 0]) {
    const m = monthStart(offset);
    transactions.push(
      { type: 'income', amount: 65000, category: 'Salary', date: day(m, 1), description: 'Salary' },
      { type: 'expense', amount: 18000, category: 'Rent', date: day(m, 2), description: 'Flat rent' },
      { type: 'expense', amount: 2350 + offset * 200, category: 'Bills', date: day(m, 5), description: 'Electricity & internet' },
      { type: 'expense', amount: 3100, category: 'Food', date: day(m, 3), description: 'Groceries' },
      { type: 'expense', amount: 1450, category: 'Food', date: day(m, 9), description: 'Dinner out' },
      { type: 'expense', amount: 1200, category: 'Travel', date: day(m, 6), description: 'Metro & cabs' },
      { type: 'expense', amount: 899, category: 'Entertainment', date: day(m, 8), description: 'Streaming + movie' },
    );
  }
  const prev = monthStart(1);
  transactions.push(
    { type: 'income', amount: 15000, category: 'Freelance', date: day(prev, 18), description: 'Website project' },
    { type: 'expense', amount: 7400, category: 'Shopping', date: day(prev, 20), description: 'Winter clothes' },
  );
  await Transaction.insertMany(
    transactions.map(({ amount, ...t }) => ({ ...t, amountPaise: toPaise(amount), userId: user._id })),
  );

  const current = monthStart(0);
  await Budget.insertMany(
    [
      { category: 'Food', monthlyLimit: 5000 },
      { category: 'Travel', monthlyLimit: 1500 },
      { category: 'Entertainment', monthlyLimit: 2000 },
    ].map(({ monthlyLimit, ...b }) => ({ ...b, monthlyLimitPaise: toPaise(monthlyLimit), ...current, userId: user._id })),
  );

  console.log(`Seeded ${transactions.length} transactions and 3 budgets for ${DEMO.email}`);
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});
