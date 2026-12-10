import api, { unwrap } from './client';

/** Drops empty filter values so they don't become `?type=&category=`. */
const clean = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));

export const transactionsApi = {
  // Returns { data, meta } for pagination.
  list: (params = {}) => unwrap(api.get('/transactions', { params: clean(params) })),
  // Returns { data, budgetWarning }.
  create: (body) => unwrap(api.post('/transactions', body)),
  update: (id, body) => unwrap(api.put(`/transactions/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/transactions/${id}`)),
};
