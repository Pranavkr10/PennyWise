const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, setup, teardown, registerUser, auth } = require('./helpers');

// The #1 thing to get right: user B can never read or modify user A's data.
describe('Per-user data isolation', () => {
  let alice;
  let bob;
  let aliceTx;
  let aliceBudget;

  before(async () => {
    await setup();
    alice = await registerUser();
    bob = await registerUser();

    aliceTx = (
      await api()
        .post('/api/transactions')
        .set(auth(alice.token))
        .send({ type: 'expense', amount: 700, category: 'Food', date: '2026-03-10' })
    ).body.data;
    aliceBudget = (
      await api()
        .post('/api/budgets')
        .set(auth(alice.token))
        .send({ category: 'Food', monthlyLimit: 500, month: 3, year: 2026 })
    ).body.data;
  });
  after(teardown);

  it("bob's lists and aggregates are empty", async () => {
    const tx = await api().get('/api/transactions').set(auth(bob.token));
    assert.equal(tx.body.meta.total, 0);

    const budgets = await api().get('/api/budgets?month=3&year=2026').set(auth(bob.token));
    assert.equal(budgets.body.data.length, 0);

    const summary = await api().get('/api/dashboard/summary?month=3&year=2026').set(auth(bob.token));
    assert.equal(summary.body.data.totalExpenses, 0);

    const analytics = await api().get('/api/analytics/monthly?year=2026').set(auth(bob.token));
    assert.equal(analytics.body.data.totals.expense, 0);
  });

  it("bob cannot read, edit or delete alice's records (404, not 403)", async () => {
    const id = aliceTx.id;
    assert.equal((await api().get(`/api/transactions/${id}`).set(auth(bob.token))).status, 404);
    assert.equal(
      (
        await api()
          .put(`/api/transactions/${id}`)
          .set(auth(bob.token))
          .send({ type: 'expense', amount: 1, category: 'Food', date: '2026-03-10' })
      ).status,
      404,
    );
    assert.equal((await api().delete(`/api/transactions/${id}`).set(auth(bob.token))).status, 404);
    assert.equal(
      (
        await api()
          .put(`/api/budgets/${aliceBudget.id}`)
          .set(auth(bob.token))
          .send({ monthlyLimit: 1 })
      ).status,
      404,
    );
    assert.equal(
      (await api().delete(`/api/budgets/${aliceBudget.id}`).set(auth(bob.token))).status,
      404,
    );

    // Alice's data is untouched.
    const still = await api().get(`/api/transactions/${id}`).set(auth(alice.token));
    assert.equal(still.body.data.amount, 700);
  });

  it("alice's budget does not trigger warnings for bob, and query params can't widen scope", async () => {
    const res = await api()
      .post('/api/transactions')
      .set(auth(bob.token))
      .send({ type: 'expense', amount: 9999, category: 'Food', date: '2026-03-11' });
    assert.equal(res.body.budgetWarning, null);

    const sneaky = await api()
      .get(`/api/transactions?userId=${alice.user.id}`)
      .set(auth(bob.token));
    assert.equal(sneaky.body.meta.total, 1); // only bob's own transaction
    assert.equal(sneaky.body.data[0].amount, 9999);
  });
});
