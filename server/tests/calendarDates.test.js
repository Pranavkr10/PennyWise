const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { api, setup, teardown, resetDB, registerUser, auth } = require('./helpers');

// Transaction dates are calendar days. Only "YYYY-MM-DD" is accepted, and it is
// stored as UTC midnight so it always counts toward the month the user picked.
describe('Calendar dates', () => {
  let token;
  before(setup);
  after(teardown);
  beforeEach(async () => {
    await resetDB();
    ({ token } = await registerUser());
  });

  const create = (date, extra = {}) =>
    api()
      .post('/api/transactions')
      .set(auth(token))
      .send({ type: 'expense', amount: 100, category: 'Food', date, ...extra });
  const list = (qs) => api().get(`/api/transactions?${qs}`).set(auth(token));

  it('rejects timestamps and timezone offsets that would shift the month', async () => {
    for (const date of [
      '2026-03-31T23:30:00-05:00', // the reported case: would land in April
      '2026-03-31T00:00:00Z',
      '2026-03-31T10:00',
      '2026-03-31 10:00',
      '20260331',
      '2026-3-31',
      '2026-03-31Z',
      ' 2026-03-31',
    ]) {
      const res = await create(date);
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(date)}`);
      assert.equal(res.body.errors[0].field, 'date');
    }
  });

  it('rejects days that do not exist on the calendar', async () => {
    for (const date of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00']) {
      assert.equal((await create(date)).status, 400, date);
    }
    assert.equal((await create('2028-02-29')).status, 201, 'leap day is valid');
  });

  it('stores a plain date at UTC midnight and counts it in that month', async () => {
    await api()
      .post('/api/budgets')
      .set(auth(token))
      .send({ category: 'Food', monthlyLimit: 50, month: 3, year: 2026 });

    const res = await create('2026-03-31');
    assert.equal(res.status, 201);
    assert.equal(res.body.data.date, '2026-03-31T00:00:00.000Z');
    assert.equal(res.body.budgetWarning.month, 3, 'counted against March');
    assert.equal(res.body.budgetWarning.overspentBy, 50);

    const edited = await api()
      .put(`/api/transactions/${res.body.data.id}`)
      .set(auth(token))
      .send({ type: 'expense', amount: 100, category: 'Food', date: '2026-03-31T23:30:00-05:00' });
    assert.equal(edited.status, 400, 'edits use the same rule');
  });

  it('accepts the supported year range edges only', async () => {
    assert.equal((await create('2000-01-01')).status, 201);
    assert.equal((await create('2100-12-31')).status, 201);
    assert.equal((await create('1999-12-31')).status, 400);
    assert.equal((await create('2101-01-01')).status, 400);
  });

  it('validates list filters: calendar dates only, and from must not be after to', async () => {
    await create('2026-01-15');

    const reversed = await list('from=2026-12-31&to=2026-01-01');
    assert.equal(reversed.status, 400);
    assert.equal(reversed.body.errors[0].field, 'to');
    assert.match(reversed.body.message, /on or after/);

    assert.equal((await list('from=2026-01-15T05:00:00Z')).status, 400);
    assert.equal((await list('to=2026-01-15T23:00:00-05:00')).status, 400);
    assert.equal((await list('from=2026-02-30')).status, 400);
    assert.equal((await list('from=2026-01-01&from=2026-02-01')).status, 400, 'repeated params are rejected');

    const sameDay = await list('from=2026-01-15&to=2026-01-15');
    assert.equal(sameDay.status, 200);
    assert.equal(sameDay.body.meta.total, 1, 'a one-day range includes that day');
    assert.equal((await list('from=2026-01-01')).body.meta.total, 1);
    assert.equal((await list('to=2026-01-14')).body.meta.total, 0);
  });
});
