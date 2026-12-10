import Icon from './Icon';
import { formatPeriod } from '../../utils/format';

export default function PeriodPicker({ period, onPrev, onNext, onReset, isCurrent, canPrev = true, canNext = true }) {
  return (
    <div className="flex items-center gap-1 rounded-lg bg-white p-1 ring-1 ring-black/10">
      <button
        type="button"
        onClick={onPrev}
        disabled={!canPrev}
        className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        aria-label="Previous month"
      >
        <Icon name="chevronLeft" className="h-4 w-4" />
      </button>
      <span className="min-w-32 text-center text-sm font-medium" aria-live="polite">
        {formatPeriod(period)}
      </span>
      <button
        type="button"
        onClick={onNext}
        disabled={!canNext}
        className="rounded-md p-1.5 text-muted hover:bg-slate-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        aria-label="Next month"
      >
        <Icon name="chevronRight" className="h-4 w-4" />
      </button>
      {!isCurrent && onReset && (
        <button
          type="button"
          onClick={onReset}
          className="rounded-md px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
        >
          Today
        </button>
      )}
    </div>
  );
}
