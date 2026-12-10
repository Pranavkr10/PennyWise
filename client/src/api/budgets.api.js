import api, { unwrap } from './client';

export const budgetsApi = {
  list: ({ month, year }) =>
    unwrap(api.get('/budgets', { params: { month, year } })).then((r) => r.data),
  create: (body) => unwrap(api.post('/budgets', body)).then((r) => r.data),
  update: (id, body) => unwrap(api.put(`/budgets/${id}`, body)).then((r) => r.data),
  remove: (id) => unwrap(api.delete(`/budgets/${id}`)),
};
