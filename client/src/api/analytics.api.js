import api, { unwrap } from './client';

export const analyticsApi = {
  monthly: (year) =>
    unwrap(api.get('/analytics/monthly', { params: { year } })).then((r) => r.data),
  categories: (year, month) =>
    unwrap(api.get('/analytics/categories', { params: { year, month: month || undefined } })).then(
      (r) => r.data,
    ),
};
