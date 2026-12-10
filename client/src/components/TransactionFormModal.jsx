import { useState } from 'react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import { Input, Select } from './ui/Field';
import { CATEGORIES } from '../utils/constants';
import { todayISO } from '../utils/format';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import toast from 'react-hot-toast';

const emptyForm = () => ({
  type: 'expense',
  amount: '',
  category: '',
  date: todayISO(),
  description: '',
});

const fromTransaction = (t) => ({
  type: t.type,
  amount: String(t.amount),
  category: t.category,
  date: t.date.slice(0, 10),
  description: t.description || '',
});

function validate(form) {
  const errors = {};
  const amount = Number(form.amount);
  if (form.amount === '' || Number.isNaN(amount)) errors.amount = 'Enter an amount';
  else if (amount <= 0) errors.amount = 'Amount must be greater than 0';
  else if (!/^\d+(\.\d{1,2})?$/.test(form.amount.trim())) errors.amount = 'Use at most 2 decimal places';
  if (!form.category) errors.category = 'Choose a category';
  if (!form.date) errors.date = 'Pick a date';
  if (form.description.length > 200) errors.description = 'Keep it under 200 characters';
  return errors;
}

/**
 * Add/edit transaction form. `onSubmit(body)` must return the API result
 * ({ data, budgetWarning }); the parent decides how to surface the warning.
 * Mount it with a `key` so it re-initialises for each transaction.
 */
export default function TransactionFormModal({ open, onClose, onSubmit, transaction }) {
  const isEdit = Boolean(transaction);
  const [form, setForm] = useState(() => (transaction ? fromTransaction(transaction) : emptyForm()));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const set = (field) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  const setType = (type) => {
    // Categories differ by type; keep the choice only if it's still valid.
    setForm((f) => ({ ...f, type, category: CATEGORIES[type].includes(f.category) ? f.category : '' }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      await onSubmit({
        type: form.type,
        amount: Number(form.amount),
        category: form.category,
        date: form.date,
        description: form.description.trim(),
      });
      onClose();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err, 'Could not save the transaction'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit transaction' : 'Add transaction'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="transaction-form" loading={submitting}>
            {isEdit ? 'Save changes' : 'Add transaction'}
          </Button>
        </>
      }
    >
      <form id="transaction-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          {['expense', 'income'].map((type) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={form.type === type}
              onClick={() => setType(type)}
              className={`rounded-md py-1.5 text-sm font-medium capitalize transition-colors ${
                form.type === type ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Amount (₹)"
            inputMode="decimal"
            placeholder="0.00"
            value={form.amount}
            onChange={set('amount')}
            error={errors.amount}
          />
          <Input label="Date" type="date" value={form.date} onChange={set('date')} error={errors.date} />
        </div>

        <Select label="Category" value={form.category} onChange={set('category')} error={errors.category}>
          <option value="">Select a category</option>
          {CATEGORIES[form.type].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>

        <Input
          label="Description"
          placeholder="Optional — e.g. Dinner with friends"
          value={form.description}
          onChange={set('description')}
          error={errors.description}
          maxLength={200}
        />
      </form>
    </Modal>
  );
}
