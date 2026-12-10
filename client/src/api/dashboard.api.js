import api, { unwrap } from './client';

export const dashboardApi = {
  summary: ({ month, year }) =>
    unwrap(api.get('/dashboard/summary', { params: { month, year } })).then((r) => r.data),
};
