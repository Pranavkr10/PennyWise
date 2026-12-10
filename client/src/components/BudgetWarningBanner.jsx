import Icon from './ui/Icon';
import { formatCurrency, formatPeriod } from '../utils/format';

/** Inline banner for the budget alert returned by POST/PUT /transactions. */
export default function BudgetWarningBanner({ warning, onDismiss }) {
  if (!warning) return null;
  return (
    <div
      className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
      role="alert"
    >
      <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
      <div className="flex-1">
        <p className="font-semibold">
          {warning.category} budget exceeded by {formatCurrency(warning.overspentBy)}
        </p>
        <p className="mt-0.5 text-red-700">
          You&apos;ve spent {formatCurrency(warning.spent)} of your {formatCurrency(warning.limit)}{' '}
          {warning.category} budget for {formatPeriod(warning)}. The transaction was still saved.
        </p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md p-1 text-red-600 hover:bg-red-100"
          aria-label="Dismiss budget warning"
        >
          <Icon name="x" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export const budgetWarningText = (w) =>
  `${w.category} budget exceeded by ${formatCurrency(w.overspentBy)} (${formatCurrency(w.spent)} of ${formatCurrency(w.limit)})`;
