const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, setup, teardown, registerUser, auth } = require('./helpers');
const mongoose = require('mongoose');
const Transaction = require('../src/models/Transaction');
const Budget = require('../src/models/Budget');

describe('Schema-level rules (writes that bypass the HTTP validators)', () => {
  let userId;
  before(async () => {
    await setup();
    userId = new mongoose.Types.ObjectId();
  });
  after(teardown);

  const tx = (overrides) =>
    new Transaction({
      userId,
      type: 'expense',
      amountPaise: 1000,
      category: 'Food',
      date: new Date('2026-03-01'),
      ...overrides,
    }).validate();

  it('rejects unknown or mismatched categories, bad amounts and out-of-range dates', async () => {
    await assert.doesNotReject(tx({}));
    const cases = [
      [{ category: 'Crypto' }, 'category'],
      [{ category: 'Salary' }, 'category'], // income category on an expense
      [{ type: 'income', category: 'Food' }, 'category'],
      [{ amountPaise: 10.5 }, 'amountPaise'], // fractional paisa
      [{ amountPaise: 0 }, 'amountPaise'],
      [{ amountPaise: -100 }, 'amountPaise'],
      [{ amountPaise: 100_000_000_001 }, 'amountPaise'],
      [{ date: new Date('1999-12-31') }, 'date'],
      [{ date: new Date('2101-01-01') }, 'date'],
      [{ description: 'x'.repeat(201) }, 'description'],
    ];
    for (const [overrides, path] of cases) {
      await assert.rejects(tx(overrides), (err) => Boolean(err.errors?.[path]), JSON.stringify(overrides));
    }
    await assert.doesNotReject(tx({ date: new Date('2100-12-31') }));
    await assert.doesNotReject(tx({ date: new Date('2000-01-01') }));
  });

  it('rejects invalid budgets and keeps the budget key immutable', async () => {
    const budget = (overrides) =>
      new Budget({ userId, category: 'Food', monthlyLimitPaise: 500000, month: 3, year: 2026, ...overrides }).validate();
    await assert.doesNotReject(budget({}));
    await assert.rejects(budget({ category: 'Salary' }));
    await assert.rejects(budget({ monthlyLimitPaise: 99.5 }));
    await assert.rejects(budget({ month: 2.5 }));
    await assert.rejects(budget({ year: 2101 }));

    const saved = await Budget.create({ userId, category: 'Travel', monthlyLimitPaise: 100, month: 1, year: 2026 });
    saved.category = 'Food';
    saved.month = 5;
    await saved.save();
    const reloaded = await Budget.findById(saved._id).lean();
    assert.equal(reloaded.category, 'Travel');
    assert.equal(reloaded.month, 1);
  });

  it('stores paise but speaks rupees over the API', async () => {
    const { token } = await registerUser();
    const res = await api()
      .post('/api/transactions')
      .set(auth(token))
      .send({ type: 'expense', amount: 0.29, category: 'Food', date: '2026-03-01' });
    assert.equal(res.body.data.amount, 0.29);
    assert.equal(res.body.data.amountPaise, undefined);
    const stored = await Transaction.findById(res.body.data.id).lean();
    assert.equal(stored.amountPaise, 29);
    assert.equal(stored.amount, undefined);
  });

  it('serves the validation contract', async () => {
    const res = await api().get('/api/meta');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.categories.expense.includes('Food'));
    assert.deepEqual(res.body.data.rules.year, { min: 2000, max: 2100 });
    assert.equal(res.body.data.rules.amount.decimals, 2);
  });
});

describe('Index usage (explain)', () => {
  let uid;
  before(async () => {
    await setup();
    const { user, token } = await registerUser();
    uid = new mongoose.Types.ObjectId(user.id);
    await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        api()
          .post('/api/transactions')
          .set(auth(token))
          .send({
            type: i % 3 ? 'expense' : 'income',
            amount: 100 + i,
            category: i % 3 ? 'Food' : 'Salary',
            date: `2026-0${(i % 9) + 1}-10`,
          }),
      ),
    );
  });
  after(teardown);

  /** Collects every stage name and index name in a winning plan. */
  function planOf(explained) {
    const plan =
      explained.queryPlanner?.winningPlan ||
      explained.stages?.[0]?.$cursor?.queryPlanner?.winningPlan;
    const stages = [];
    const indexes = [];
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.stage) stages.push(node.stage);
      if (node.indexName) indexes.push(node.indexName);
      Object.values(node).forEach(walk);
    };
    walk(plan);
    return { stages, indexes };
  }

  const start = new Date('2026-01-01');
  const end = new Date('2027-01-01');
  const shapes = {
    'transaction list / dashboard month': [{ userId: uid, date: { $gte: start, $lt: end } }, 'userId_1_date_-1'],
    'category split (expense, date range)': [
      { userId: uid, type: 'expense', date: { $gte: start, $lt: end } },
      'userId_1_type_1_date_-1',
    ],
    'budget alert (expense, category, month)': [
      { userId: uid, type: 'expense', category: 'Food', date: { $gte: start, $lt: end } },
      'userId_1_type_1_category_1_date_-1',
    ],
  };

  for (const [name, [match, expected]] of Object.entries(shapes)) {
    it(`uses an index for: ${name}`, async () => {
      const explained = await Transaction.aggregate([
        { $match: match },
        { $group: { _id: null, total: { $sum: '$amountPaise' } } },
      ]).explain('queryPlanner');
      const { stages, indexes } = planOf(explained);
      assert.ok(!stages.includes('COLLSCAN'), `${name}: no collection scan (${stages.join(' > ')})`);
      assert.ok(indexes.includes(expected), `${name}: expected ${expected}, got ${indexes.join(', ')}`);
    });
  }
});
