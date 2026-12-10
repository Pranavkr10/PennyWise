const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { api, setup, teardown, resetDB, registerUser, auth } = require('./helpers');

describe('Transactions', () => {
  let token;

  before(setup);
  after(teardown);
  beforeEach(async () => {
    await resetDB();
    ({ token } = await registerUser());
  });

  const create = (body) =>
    api()
      .post('/api/transactions')
      .set(auth(token))
      .send({ type: 'expense', amount: 100, category: 'Food', date: '2026-03-10', ...body });

  it('creates, reads, updates and deletes a transaction', async () => {
    const created = await create({ description: 'Lunch' });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.amount, 100);
    assert.equal(created.body.data.description, 'Lunch');
    assert.equal(created.body.budgetWarning, null);
    const { id } = created.body.data;

    const fetched = await api().get(`/api/transactions/${id}`).set(auth(token));
    assert.equal(fetched.status, 200);

    const updated = await api()
      .put(`/api/transactions/${id}`)
      .set(auth(token))
      .send({ type: 'expense', amount: 250.5, category: 'Travel', date: '2026-03-11' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.amount, 250.5);
    assert.equal(updated.body.data.category, 'Travel');
    assert.equal(updated.body.data.description, '');

    const removed = await api().delete(`/api/transactions/${id}`).set(auth(token));
    assert.equal(removed.status, 200);

    const gone = await api().get(`/api/transactions/${id}`).set(auth(token));
    assert.equal(gone.status, 404);
  });

  it('validates the body', async () => {
    const cases = [
      [{ amount: -5 }, 'amount'],
      [{ amount: 0 }, 'amount'],
      [{ amount: 10.123 }, 'amount'],
      [{ amount: 'abc' }, 'amount'],
      [{ type: 'loan' }, 'type'],
      [{ category: '' }, 'category'],
      [{ category: 'Salary' }, 'category'], // income category on an expense
      [{ date: 'yesterday' }, 'date'],
      [{ date: '2026-02-30' }, 'date'],
      [{ description: 'x'.repeat(201) }, 'description'],
    ];
    for (const [body, field] of cases) {
      const res = await create(body);
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body)}`);
      assert.equal(res.body.errors[0].field, field, `wrong field for ${JSON.stringify(body)}`);
    }
  });

  it('ignores a userId smuggled in the body', async () => {
    const other = await registerUser();
    const res = await create({ userId: other.user.id });
    assert.equal(res.status, 201);
    const otherList = await api().get('/api/transactions').set(auth(other.token));
    assert.equal(otherList.body.meta.total, 0);
  });

  it('rejects an invalid id with 400', async () => {
    const res = await api().get('/api/transactions/not-an-id').set(auth(token));
    assert.equal(res.status, 400);
  });

  it('filters by type, category, date range and text, and paginates', async () => {
    await create({ amount: 100, category: 'Food', date: '2026-01-05', description: 'Groceries' });
    await create({ amount: 200, category: 'Travel', date: '2026-01-20' });
    await create({ amount: 300, category: 'Food', date: '2026-02-01' });
    await create({ type: 'income', amount: 5000, category: 'Salary', date: '2026-01-31' });

    const get = (qs) => api().get(`/api/transactions?${qs}`).set(auth(token));

    assert.equal((await get('')).body.meta.total, 4);
    assert.equal((await get('type=income')).body.meta.total, 1);
    assert.equal((await get('type=expense&category=Food')).body.meta.total, 2);
    // "to" is inclusive of the whole day.
    assert.equal((await get('from=2026-01-01&to=2026-01-31')).body.meta.total, 3);
    assert.equal((await get('q=grocer')).body.meta.total, 1);
    assert.equal((await get('q=.*')).body.meta.total, 0, 'regex characters are escaped');

    const page1 = await get('limit=3&page=1');
    const page2 = await get('limit=3&page=2');
    assert.equal(page1.body.data.length, 3);
    assert.equal(page2.body.data.length, 1);
    assert.equal(page1.body.meta.totalPages, 2);
    // Newest first.
    assert.equal(page1.body.data[0].date.slice(0, 10), '2026-02-01');

    assert.equal((await get('type=loan')).status, 400);
    assert.equal((await get('limit=500')).status, 400);
  });
});
