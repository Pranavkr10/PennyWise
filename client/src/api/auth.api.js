import api, { unwrap } from './client';

export const authApi = {
  register: (body) => unwrap(api.post('/auth/register', body)).then((r) => r.data),
  login: (body) => unwrap(api.post('/auth/login', body)).then((r) => r.data),
  me: () => unwrap(api.get('/auth/me')).then((r) => r.data.user),
};
