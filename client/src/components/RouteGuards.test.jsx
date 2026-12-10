import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './RouteGuards';
import { useAuth } from '../context/AuthContext';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));

function renderAt(route) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<p>login page</p>} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/budgets" element={<p>budgets page</p>} />
        </Route>
        <Route path="/dashboard" element={<p>dashboard page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('route guards', () => {
  it('shows a spinner while the session is being restored', () => {
    useAuth.mockReturnValue({ isAuthenticated: false, loading: true });
    renderAt('/budgets');
    expect(screen.getByRole('status')).toHaveTextContent(/restoring your session/i);
    expect(screen.queryByText('budgets page')).not.toBeInTheDocument();
  });

  it('redirects logged-out users to /login', () => {
    useAuth.mockReturnValue({ isAuthenticated: false, loading: false });
    renderAt('/budgets');
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('lets logged-in users through, and bounces them away from /login', () => {
    useAuth.mockReturnValue({ isAuthenticated: true, loading: false });
    renderAt('/budgets');
    expect(screen.getByText('budgets page')).toBeInTheDocument();
    renderAt('/login');
    expect(screen.getByText('dashboard page')).toBeInTheDocument();
  });
});
