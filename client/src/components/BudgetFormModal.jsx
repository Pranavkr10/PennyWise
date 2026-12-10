import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from './ui/Modal';
import Button from './ui/Button';
import { Input, Select } from './ui/Field';
import { formatPeriod } from '../utils/format';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { compactErrors, validateAmount } from '../utils/validation';
import { useMeta } from '../context/MetaContext';

/**
 * Create a budget (category + limit) for `period`, or edit an existing
 * budget's limit. Mount with a `key` so state resets between uses.
 */
export default function BudgetFormModal({ open, onClose, onSubmit, budget, period, availableCategories }) {
  const { rules } = useMeta();
  const isEdit = Boolean(budget);
  const [category, setCategory] = useState(budget?.category || '');
  const [limit, setLimit] = useState(budget ? String(budget.monthlyLimit) : '');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = compactErrors({
      category: !isEdit && !category ? 'Choose a category' : null,
      monthlyLimit: validateAmount(limit, rules),
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      await onSubmit({ category, monthlyLimit: Number(limit) });
      onClose();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err, 'Could not save the budget'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={isEdit ? `Edit ${budget.category} budget` : 'Set a budget'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="budget-form" loading={submitting}>
            {isEdit ? 'Save' : 'Set budget'}
          </Button>
        </>
      }
    >
      <form id="budget-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-sm text-muted">
          For <span className="font-medium text-ink">{formatPeriod(budget || period)}</span>
        </p>
        {!isEdit && (
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            error={errors.category}
          >
            <option value="">Select a category</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        )}
        <Input
          label="Monthly limit (₹)"
          inputMode="decimal"
          placeholder="5000"
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          error={errors.monthlyLimit}
        />
      </form>
    </Modal>
  );
}
