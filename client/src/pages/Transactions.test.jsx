import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Transactions from './Transactions';
import { renderWithProviders } from '../test/render';
import { transactionsApi } from '../api/transactions.api';

vi.mock('../api/meta.api', async () => {
  const { META } = await import('../test/fixtures');
  return { metaApi: { get: vi.fn().mockResolvedValue(META) } };
});
vi.mock('../api/transactions.api', () => ({
  transactionsApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

const page = (items, total = items.length) => ({
  data: items,
  meta: { page: 1, limit: 10, total, totalPages: 1 },
});
const food = {
  id: 't1',
  type: 'expense',
  amount: 3000,
  category: 'Food',
  date: '2026-12-10T00:00:00.000Z',
  description: 'Monthly groceries',
};

describe('Transactions page', () => {
  it('shows an error state with a working retry', async () => {
    transactionsApi.list
      .mockRejectedValueOnce(Object.assign(new Error('Network Error'), { request: {} }))
      .mockResolvedValueOnce(page([food]));
    renderWithProviders(<Transactions />);

    expect(await screen.findByText("Couldn't load transactions")).toBeInTheDocument();
    expect(screen.getByText(/Cannot reach the server/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect((await screen.findAllByText('Monthly groceries')).length).toBeGreaterThan(0);
  });

  it('shows the empty state with a call to action', async () => {
    transactionsApi.list.mockResolvedValue(page([]));
    renderWithProviders(<Transactions />);
    expect(await screen.findByText('No transactions yet')).toBeInTheDocument();
  });

  it('shows the budget warning banner after a save that goes over budget', async () => {
    transactionsApi.list.mockResolvedValue(page([food]));
    transactionsApi.create.mockResolvedValue({
      data: { ...food, id: 't2', amount: 2500 },
      budgetWarning: { exceeded: true, category: 'Food', month: 12, year: 2026, limit: 5000, spent: 5500, overspentBy: 500 },
    });
    const user = userEvent.setup();
    renderWithProviders(<Transactions />);
    await screen.findAllByText('Monthly groceries');

    await user.click(screen.getAllByRole('button', { name: /add transaction/i })[0]);
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Amount (₹)'), '2500');
    await user.selectOptions(within(dialog).getByLabelText('Category'), 'Food');
    await user.click(within(dialog).getByRole('button', { name: 'Add transaction' }));

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent('Food budget exceeded by ₹500');
    expect(banner).toHaveTextContent('The transaction was still saved');
    expect(transactionsApi.list).toHaveBeenCalledTimes(2); // reloaded after saving
  });

  it('passes filters to the API and resets to page 1', async () => {
    transactionsApi.list.mockResolvedValue(page([food]));
    const user = userEvent.setup();
    renderWithProviders(<Transactions />);
    await screen.findAllByText('Monthly groceries');

    await user.selectOptions(screen.getByLabelText('Type'), 'income');
    const last = transactionsApi.list.mock.calls.at(-1)[0];
    expect(last).toMatchObject({ type: 'income', page: 1 });
  });
});

describe('Transactions date range', () => {
  it('flags a reversed range inline and keeps querying with the last valid range', async () => {
    transactionsApi.list.mockResolvedValue(page([food]));
    renderWithProviders(<Transactions />);
    await screen.findAllByText('Monthly groceries');
    const { fireEvent } = await import('@testing-library/react');

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-31' } });
    expect(transactionsApi.list.mock.calls.at(-1)[0]).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
    const callsBefore = transactionsApi.list.mock.calls.length;

    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-01' } });
    expect(await screen.findByText('Must be on or after the From date')).toBeInTheDocument();
    expect(transactionsApi.list.mock.calls.length).toBe(callsBefore); // no request for the bad range
    expect(screen.getAllByText('Monthly groceries').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-15' } });
    expect(screen.queryByText('Must be on or after the From date')).not.toBeInTheDocument();
    expect(transactionsApi.list.mock.calls.at(-1)[0]).toMatchObject({ from: '2026-12-01', to: '2026-12-15' });
  });
});
