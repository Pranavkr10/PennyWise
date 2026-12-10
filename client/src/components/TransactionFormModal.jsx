import { useState } from 'react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import { Input, Select } from './ui/Field';
import toast from 'react-hot-toast';
import { useMeta } from '../context/MetaContext';
import { todayISO } from '../utils/format';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { compactErrors, dateBounds, validateAmount, validateDescription } from '../utils/validation';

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

function validate(form, rules) {
  const bounds = dateBounds(rules);
  return compactErrors({
    amount: validateAmount(form.amount, rules),
    category: form.category ? null : 'Choose a category',
    date: !form.date
      ? 'Pick a date'
      : form.date < bounds.min || form.date > bounds.max
        ? `Pick a date between ${rules.year.min} and ${rules.year.max}`
        : null,
    description: validateDescription(form.description, rules),
  });
}

/**
 * Add/edit transaction form. `onSubmit(body)` must return the API result
 * ({ data, budgetWarning }); the parent decides how to surface the warning.
 * Mount it with a `key` so it re-initialises for each transaction.
 */
export default function TransactionFormModal({ open, onClose, onSubmit, transaction }) {
  const { categories, rules } = useMeta();
  const bounds = dateBounds(rules);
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
    setForm((f) => ({ ...f, type, category: categories[type].includes(f.category) ? f.category : '' }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(form, rules);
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
          <Input
            label="Date"
            type="date"
            min={bounds.min}
            max={bounds.max}
            value={form.date}
            onChange={set('date')}
            error={errors.date}
          />
        </div>

        <Select label="Category" value={form.category} onChange={set('category')} error={errors.category}>
          <option value="">Select a category</option>
          {categories[form.type].map((c) => (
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
          maxLength={rules.description.maxLength}
        />
      </form>
    </Modal>
  );
}
