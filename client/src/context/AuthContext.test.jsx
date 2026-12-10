import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from './AuthContext';
import { authApi } from '../api/auth.api';
import { UNAUTHORIZED_EVENT } from '../api/client';
import { USER, apiError } from '../test/fixtures';

vi.mock('../api/auth.api', () => ({
  authApi: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

function Probe() {
  const { user, loading, logout } = useAuth();
  const [error, setError] = useState(null);
  if (loading) return <p>loading</p>;
  return (
    <div>
      <p>{user ? `signed in as ${user.name}` : 'signed out'}</p>
      {error && <p>logout failed: {error}</p>}
      <button onClick={() => logout().catch((err) => setError(err.message))}>log out</button>
    </div>
  );
}

const renderAuth = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );

describe('AuthContext', () => {
  it('restores the session from the cookie via /auth/me', async () => {
    authApi.me.mockResolvedValue(USER);
    renderAuth();
    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(await screen.findByText('signed in as Priya Sharma')).toBeInTheDocument();
  });

  it('treats a failed /auth/me as signed out', async () => {
    authApi.me.mockRejectedValue(apiError(401, 'Authentication required'));
    renderAuth();
    expect(await screen.findByText('signed out')).toBeInTheDocument();
  });

  it('never stores a token in localStorage', async () => {
    authApi.me.mockResolvedValue(USER);
    renderAuth();
    await screen.findByText(/signed in/);
    expect(window.localStorage.length).toBe(0);
  });

  it('signs out when any request reports 401', async () => {
    authApi.me.mockResolvedValue(USER);
    renderAuth();
    await screen.findByText(/signed in/);
    act(() => window.dispatchEvent(new Event(UNAUTHORIZED_EVENT)));
    expect(screen.getByText('signed out')).toBeInTheDocument();
  });

  it('signs out only after the server confirms the logout', async () => {
    authApi.me.mockResolvedValue(USER);
    authApi.logout.mockResolvedValue({});
    renderAuth();
    await screen.findByText(/signed in/);
    await userEvent.click(screen.getByRole('button', { name: 'log out' }));
    await waitFor(() => expect(screen.getByText('signed out')).toBeInTheDocument());
    expect(authApi.logout).toHaveBeenCalledTimes(1);
  });

  it('stays signed in and reports the error when logout fails', async () => {
    // The httpOnly cookie can't be cleared from JS, so a failed logout must not
    // pretend to have worked: a refresh would silently restore the session.
    authApi.me.mockResolvedValue(USER);
    authApi.logout.mockRejectedValue(new Error('timeout of 20000ms exceeded'));
    renderAuth();
    await screen.findByText(/signed in/);
    await userEvent.click(screen.getByRole('button', { name: 'log out' }));
    expect(await screen.findByText('logout failed: timeout of 20000ms exceeded')).toBeInTheDocument();
    expect(screen.getByText('signed in as Priya Sharma')).toBeInTheDocument();
  });
});
