import axios from 'axios';

export const TOKEN_KEY = 'pennywise_token';
export const UNAUTHORIZED_EVENT = 'pennywise:unauthorized';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const hadToken = Boolean(error.config?.headers?.Authorization);
    // A 401 on an authenticated request means the session is gone (expired or tampered
    // token). A 401 from the login form itself is just a wrong password.
    if (error.response?.status === 401 && hadToken) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  },
);

/** Unwraps the { success, data } envelope. */
export const unwrap = (promise) => promise.then((res) => res.data);

export default api;
