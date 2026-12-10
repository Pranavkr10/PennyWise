import axios from 'axios';

export const UNAUTHORIZED_EVENT = 'pennywise:unauthorized';

/*
 * The session lives in an httpOnly cookie set by the API, so no token is ever
 * readable from JavaScript (or from an XSS payload). In production the API is
 * reached on the app's own origin through a rewrite (see vercel.json), which
 * keeps the cookie first-party.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    // CSRF guard: the API rejects state-changing cookie requests without it.
    'X-Requested-With': 'XMLHttpRequest',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    // A 401 from a data request means the session expired or was revoked.
    // 401s from /auth/* (wrong password, no session yet) are handled by the caller.
    if (error.response?.status === 401 && !url.startsWith('/auth/')) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  },
);

/** Unwraps the { success, data } envelope. */
export const unwrap = (promise) => promise.then((res) => res.data);

export default api;
