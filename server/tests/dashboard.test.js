const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, setup, teardown, registerUser, auth } = require('./helpers');

describe('Dashboard and analytics aggregations', () => {
  let token;

  before(async () => {
    await setup();
    ({ token } = await registerUser());
    const tx = (type, amount, category, date) =>
      api().post('/api/transactions').set(auth(token)).send({ type, amount, category, date });

    await tx('income', 50000, 'Salary', '2026-03-01');
    await tx('expense', 6500, 'Food', '2026-03-05');
    await tx('expense', 12000, 'Rent', '2026-03-02');
    await tx('expense', 0.1, 'Bills', '2026-03-03');
    await tx('expense', 0.2, 'Bills', '2026-03-04');
    await tx('expense', 1000, 'Food', '2026-04-01'); // different month
    await api()
      .post('/api/budgets')
      .set(auth(token))
      .send({ category: 'Food', monthlyLimit: 6000, month: 3, year: 2026 });
  });
  after(teardown);

  it('summarises a month with an aggregation pipeline', async () => {
    const res = await api().get('/api/dashboard/summary?month=3&year=2026').set(auth(token));
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.equal(d.totalIncome, 50000);
    assert.equal(d.totalExpenses, 18500.3);
    assert.equal(d.balance, 31499.7);
    assert.equal(d.overallBalance, 30499.7);
    assert.equal(d.transactionCount, 5);
    assert.deepEqual(
      d.categoryBreakdown.map((c) => [c.category, c.total]),
      [
        ['Rent', 12000],
        ['Food', 6500],
        ['Bills', 0.3], // not 0.30000000000000004
      ],
    );
    assert.equal(d.recentTransactions.length, 5);
    assert.equal(d.recentTransactions[0].date.slice(0, 10), '2026-03-05');
    assert.equal(d.budgets.total, 1);
    assert.equal(d.budgets.exceeded[0].overspentBy, 500);
  });

  it('returns zeros for an empty month', async () => {
    const res = await api().get('/api/dashboard/summary?month=1&year=2020').set(auth(token));
    assert.equal(res.body.data.totalExpenses, 0);
    assert.equal(res.body.data.savingsRate, null);
    assert.deepEqual(res.body.data.categoryBreakdown, []);
  });

  it('buckets a year into 12 months', async () => {
    const res = await api().get('/api/analytics/monthly?year=2026').set(auth(token));
    const { months, totals } = res.body.data;
    assert.equal(months.length, 12);
    assert.equal(months[2].income, 50000);
    assert.equal(months[2].expense, 18500.3);
    assert.equal(months[3].expense, 1000);
    assert.equal(months[0].expense, 0);
    assert.equal(totals.expense, 19500.3);
  });

  it('splits expenses by category for a year or a month', async () => {
    const year = await api().get('/api/analytics/categories?year=2026').set(auth(token));
    assert.equal(year.body.data.categories[0].category, 'Rent');
    assert.equal(year.body.data.categories.find((c) => c.category === 'Food').total, 7500);

    const month = await api().get('/api/analytics/categories?year=2026&month=4').set(auth(token));
    assert.deepEqual(
      month.body.data.categories.map((c) => [c.category, c.percentage]),
      [['Food', 100]],
    );
  });

  it('rejects bad month/year query params', async () => {
    const res = await api().get('/api/dashboard/summary?month=0').set(auth(token));
    assert.equal(res.status, 400);
  });
});
