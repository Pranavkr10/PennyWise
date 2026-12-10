const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { api, setup, teardown, resetDB, registerUser, auth } = require('./helpers');

// Mirrors the verification matrix in the README (rows 5–12).
describe('Budgets and the budget alert service', () => {
  let token;

  before(setup);
  after(teardown);
  beforeEach(async () => {
    await resetDB();
    ({ token } = await registerUser());
  });

  const MARCH = { month: 3, year: 2026 };
  const expense = (amount, extra = {}) =>
    api()
      .post('/api/transactions')
      .set(auth(token))
      .send({ type: 'expense', amount, category: 'Food', date: '2026-03-15', ...extra });
  const setBudget = (monthlyLimit, extra = {}) =>
    api()
      .post('/api/budgets')
      .set(auth(token))
      .send({ category: 'Food', monthlyLimit, ...MARCH, ...extra });
  const listBudgets = () => api().get('/api/budgets?month=3&year=2026').set(auth(token));

  it('no budget set → saves without a warning', async () => {
    const res = await expense(99999);
    assert.equal(res.status, 201);
    assert.equal(res.body.budgetWarning, null);
  });

  it('warns when exceeded, keeps saving, and tracks the overspend', async () => {
    assert.equal((await setBudget(5000)).status, 201);

    const first = await expense(3000);
    assert.equal(first.body.budgetWarning, null, 'under budget → no warning');

    let budgets = await listBudgets();
    assert.equal(budgets.body.data[0].spent, 3000);
    assert.equal(budgets.body.data[0].percentUsed, 60);

    const exactlyAtLimit = await expense(2000, { date: '2026-03-16' });
    assert.equal(exactlyAtLimit.body.budgetWarning, null, 'hitting the limit exactly is not over');
    await api().delete(`/api/transactions/${exactlyAtLimit.body.data.id}`).set(auth(token));

    const second = await expense(2500);
    assert.equal(second.status, 201, 'transaction is saved regardless');
    assert.deepEqual(second.body.budgetWarning, {
      exceeded: true,
      category: 'Food',
      month: 3,
      year: 2026,
      limit: 5000,
      spent: 5500,
      overspentBy: 500,
    });

    const third = await expense(100);
    assert.equal(third.body.budgetWarning.overspentBy, 600);

    budgets = await listBudgets();
    assert.equal(budgets.body.data[0].exceeded, true);
    assert.equal(budgets.body.data[0].remaining, -600);
  });

  it('recalculates on edit (excluding the old amount) and clears after delete', async () => {
    await setBudget(5000);
    await expense(3000);
    const over = await expense(2500);
    assert.equal(over.body.budgetWarning.overspentBy, 500);

    // Editing 2500 → 1000 must not double count: 3000 + 1000 = 4000.
    const edited = await api()
      .put(`/api/transactions/${over.body.data.id}`)
      .set(auth(token))
      .send({ type: 'expense', amount: 1000, category: 'Food', date: '2026-03-15' });
    assert.equal(edited.body.budgetWarning, null);

    // Edit it back over the limit.
    const reEdited = await api()
      .put(`/api/transactions/${over.body.data.id}`)
      .set(auth(token))
      .send({ type: 'expense', amount: 2100, category: 'Food', date: '2026-03-15' });
    assert.equal(reEdited.body.budgetWarning.overspentBy, 100);

    await api().delete(`/api/transactions/${over.body.data.id}`).set(auth(token));
    const budgets = await listBudgets();
    assert.equal(budgets.body.data[0].spent, 3000);
    assert.equal(budgets.body.data[0].exceeded, false);
  });

  it('ignores income, other categories and other months', async () => {
    await setBudget(1000);
    await expense(900);

    const income = await api()
      .post('/api/transactions')
      .set(auth(token))
      .send({ type: 'income', amount: 50000, category: 'Salary', date: '2026-03-01' });
    assert.equal(income.body.budgetWarning, null);

    assert.equal((await expense(500, { category: 'Travel' })).body.budgetWarning, null);
    assert.equal((await expense(500, { date: '2026-04-01' })).body.budgetWarning, null);
    // Month boundaries: last day of March counts toward March.
    assert.equal((await expense(200, { date: '2026-03-31' })).body.budgetWarning.overspentBy, 100);
  });

  it('enforces one budget per category per month, and supports update/delete', async () => {
    const created = await setBudget(5000);
    const dup = await setBudget(6000);
    assert.equal(dup.status, 409);

    // Same category, different month is fine.
    assert.equal((await setBudget(5000, { month: 4 })).status, 201);

    const updated = await api()
      .put(`/api/budgets/${created.body.data.id}`)
      .set(auth(token))
      .send({ monthlyLimit: 7000 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.monthlyLimit, 7000);

    const removed = await api().delete(`/api/budgets/${created.body.data.id}`).set(auth(token));
    assert.equal(removed.status, 200);
    assert.equal((await listBudgets()).body.data.length, 0);
  });

  it('validates budget input', async () => {
    assert.equal((await setBudget(-1)).status, 400);
    assert.equal((await setBudget(100, { category: 'Salary' })).status, 400);
    assert.equal((await setBudget(100, { month: 13 })).status, 400);
  });
});
