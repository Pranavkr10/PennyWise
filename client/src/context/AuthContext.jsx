import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { authApi } from '../api/auth.api';
import { TOKEN_KEY, UNAUTHORIZED_EVENT } from '../api/client';

const AuthContext = createContext(null);

const initialState = {
  user: null,
  token: localStorage.getItem(TOKEN_KEY),
  // If we have a token we must verify it before rendering protected pages.
  loading: Boolean(localStorage.getItem(TOKEN_KEY)),
};

function reducer(state, action) {
  switch (action.type) {
    case 'AUTH_SUCCESS':
      return { user: action.user, token: action.token, loading: false };
    case 'LOGOUT':
      return { user: null, token: null, loading: false };
    default:
      return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    dispatch({ type: 'LOGOUT' });
  }, []);

  // Restore the session on refresh.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    let active = true;
    authApi
      .me()
      .then((user) => active && dispatch({ type: 'AUTH_SUCCESS', user, token }))
      .catch(() => active && logout());
    return () => {
      active = false;
    };
  }, [logout]);

  // The axios interceptor fires this when any request comes back 401.
  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const handleAuth = useCallback(({ token, user }) => {
    localStorage.setItem(TOKEN_KEY, token);
    dispatch({ type: 'AUTH_SUCCESS', user, token });
    return user;
  }, []);

  const login = useCallback((credentials) => authApi.login(credentials).then(handleAuth), [handleAuth]);
  const register = useCallback((details) => authApi.register(details).then(handleAuth), [handleAuth]);

  const value = useMemo(
    () => ({ ...state, isAuthenticated: Boolean(state.user), login, register, logout }),
    [state, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
