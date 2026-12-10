import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { authApi } from '../api/auth.api';
import { UNAUTHORIZED_EVENT } from '../api/client';

const AuthContext = createContext(null);

// We can't read the httpOnly cookie, so every page load asks the API who we are.
const initialState = { user: null, loading: true };

function reducer(state, action) {
  switch (action.type) {
    case 'AUTH_SUCCESS':
      return { user: action.user, loading: false };
    case 'LOGOUT':
      return { user: null, loading: false };
    default:
      return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Restore the session on refresh.
  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((user) => active && dispatch({ type: 'AUTH_SUCCESS', user }))
      .catch(() => active && dispatch({ type: 'LOGOUT' }));
    return () => {
      active = false;
    };
  }, []);

  // The axios interceptor fires this when a data request comes back 401.
  useEffect(() => {
    const onUnauthorized = () => dispatch({ type: 'LOGOUT' });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const login = useCallback(async (credentials) => {
    const user = await authApi.login(credentials);
    dispatch({ type: 'AUTH_SUCCESS', user });
    return user;
  }, []);

  const register = useCallback(async (details) => {
    const user = await authApi.register(details);
    dispatch({ type: 'AUTH_SUCCESS', user });
    return user;
  }, []);

  /**
   * Signs out only once the server confirms. The session cookie is httpOnly,
   * so JavaScript can't clear it: if the request fails, the session is still
   * valid and a refresh would restore it. Pretending we logged out would be
   * misleading, so we stay signed in and let the caller report and retry.
   */
  const logout = useCallback(async () => {
    await authApi.logout(); // revokes every token server-side and clears the cookie
    dispatch({ type: 'LOGOUT' });
  }, []);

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
