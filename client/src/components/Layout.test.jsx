import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from './Layout';
import { useAuth } from '../context/AuthContext';
import { USER } from '../test/fixtures';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() } }));

function renderLayout(logout) {
  useAuth.mockReturnValue({ user: USER, logout });
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<p>dashboard content</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  // Desktop sidebar and mobile top bar both render a logout button in jsdom.
  return screen.getAllByRole('button', { name: /log out/i })[0];
}

describe('Layout logout', () => {
  it('disables the button while logging out', async () => {
    let finish;
    const logout = vi.fn(() => new Promise((resolve) => (finish = resolve)));
    const button = renderLayout(logout);

    await userEvent.click(button);
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(logout).toHaveBeenCalledTimes(1);
    finish();
  });

  it('reports a failed logout, keeps the page, and lets the user retry', async () => {
    const logout = vi.fn().mockRejectedValueOnce(Object.assign(new Error('Network Error'), { request: {} }));
    const button = renderLayout(logout);

    await userEvent.click(button);
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringMatching(/Couldn't log out.*Cannot reach the server/),
      expect.objectContaining({ id: 'logout-error' }),
    );
    expect(screen.getByText('dashboard content')).toBeInTheDocument();
    expect(button).toBeEnabled();

    logout.mockResolvedValueOnce();
    await userEvent.click(button);
    expect(logout).toHaveBeenCalledTimes(2);
  });
});
