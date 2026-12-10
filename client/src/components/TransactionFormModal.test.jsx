import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TransactionFormModal from './TransactionFormModal';
import { renderWithProviders } from '../test/render';
import { META, apiError } from '../test/fixtures';

vi.mock('../api/meta.api', async () => {
  const { META: meta } = await import('../test/fixtures');
  return { metaApi: { get: vi.fn().mockResolvedValue(meta) } };
});
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

async function openForm(props = {}) {
  const onSubmit = props.onSubmit || vi.fn().mockResolvedValue(null);
  const onClose = vi.fn();
  renderWithProviders(<TransactionFormModal open onClose={onClose} onSubmit={onSubmit} {...props} />);
  const dialog = await screen.findByRole('dialog');
  return { dialog, onSubmit, onClose, user: userEvent.setup() };
}

describe('TransactionFormModal', () => {
  it('shows inline errors and does not submit invalid input', async () => {
    const { dialog, onSubmit, user } = await openForm();
    await user.type(within(dialog).getByLabelText('Amount (₹)'), '12.345');
    await user.click(within(dialog).getByRole('button', { name: 'Add transaction' }));

    expect(within(dialog).getByText('Use at most 2 decimal places')).toBeInTheDocument();
    expect(within(dialog).getByText('Choose a category')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a numeric amount and closes', async () => {
    const { dialog, onSubmit, onClose, user } = await openForm();
    await user.type(within(dialog).getByLabelText('Amount (₹)'), '2500');
    await user.selectOptions(within(dialog).getByLabelText('Category'), 'Food');
    await user.type(within(dialog).getByLabelText('Description'), '  Dinner  ');
    await user.click(within(dialog).getByRole('button', { name: 'Add transaction' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'expense', amount: 2500, category: 'Food', description: 'Dinner' }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('offers categories from the API contract and drops one that no longer fits the type', async () => {
    const { dialog, user } = await openForm();
    const category = within(dialog).getByLabelText('Category');
    expect(within(category).getAllByRole('option')).toHaveLength(META.categories.expense.length + 1);

    await user.selectOptions(category, 'Food');
    await user.click(within(dialog).getByRole('radio', { name: 'income' }));
    expect(category).toHaveValue('');
    expect(within(category).getByRole('option', { name: 'Salary' })).toBeInTheDocument();
  });

  it('shows field errors returned by the server and stays open', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      apiError(400, 'Amount is too large', [{ field: 'amount', message: 'Amount is too large' }]),
    );
    const { dialog, onClose, user } = await openForm({ onSubmit });
    await user.type(within(dialog).getByLabelText('Amount (₹)'), '50');
    await user.selectOptions(within(dialog).getByLabelText('Category'), 'Food');
    await user.click(within(dialog).getByRole('button', { name: 'Add transaction' }));

    expect(await within(dialog).findByText('Amount is too large')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('pre-fills the form when editing', async () => {
    const transaction = {
      id: 't1',
      type: 'income',
      amount: 60000,
      category: 'Salary',
      date: '2026-12-01T00:00:00.000Z',
      description: 'December salary',
    };
    const { dialog } = await openForm({ transaction });
    expect(within(dialog).getByRole('heading')).toHaveTextContent('Edit transaction');
    expect(within(dialog).getByLabelText('Amount (₹)')).toHaveValue('60000');
    expect(within(dialog).getByLabelText('Date')).toHaveValue('2026-12-01');
    expect(within(dialog).getByLabelText('Category')).toHaveValue('Salary');
  });
});
