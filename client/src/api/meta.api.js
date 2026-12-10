import api, { unwrap } from './client';

export const metaApi = {
  get: () => unwrap(api.get('/meta')).then((r) => r.data),
};
