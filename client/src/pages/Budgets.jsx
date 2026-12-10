import { useState } from 'react';
import toast from 'react-hot-toast';
import { budgetsApi } from '../api/budgets.api';
import { useAsync } from '../hooks/useAsync';
import { usePeriod } from '../context/PeriodContext';
import PageHeader from '../components/PageHeader';
import PeriodPicker from '../components/ui/PeriodPicker';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import ProgressBar from '../components/ui/ProgressBar';
import { usageTone } from '../utils/budgets';
import { useMeta } from '../context/MetaContext';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import BudgetFormModal from '../components/BudgetFormModal';
import { categoryColor } from '../utils/constants';
import { currentPeriod, formatCurrency, formatPeriod } from '../utils/format';
import { getErrorMessage } from '../utils/errors';

function BudgetCard({ budget, onEdit, onDelete }) {
  const tone = usageTone(budget.percentUsed);
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-black/5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: categoryColor(budget.category) }} />
          <h3 className="text-sm font-semibold">{budget.category}</h3>
        </div>
        <div className="-mr-2 -mt-1.5 flex">
          <Button variant="ghost" size="icon" onClick={onEdit} aria-label={`Edit ${budget.category} budget`}>
            <Icon name="edit" className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={onDelete} aria-label={`Delete ${budget.category} budget`}>
            <Icon name="trash" className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <p className="mt-2 text-sm">
        <span className="tabular text-xl font-semibold">{formatCurrency(budget.spent)}</span>
        <span className="text-muted"> of {formatCurrency(budget.monthlyLimit)}</span>
      </p>

      <div className="mt-3">
        <ProgressBar percent={budget.percentUsed} label={`${budget.category} budget used`} />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span className={`flex items-center gap-1 whitespace-nowrap font-medium ${tone.text}`}>
          <Icon name={budget.percentUsed >= 80 ? 'alert' : 'check'} className="h-3.5 w-3.5" />
          {budget.exceeded ? `${formatCurrency(-budget.remaining)} over` : tone.label}
        </span>
        <span className="tabular whitespace-nowrap text-muted">
          {Math.round(budget.percentUsed)}% used
          {!budget.exceeded && ` · ${formatCurrency(budget.remaining)} left`}
        </span>
      </div>
    </div>
  );
}

export default function Budgets() {
  const { period, prev, next, reset, canPrev, canNext } = usePeriod();
  const { categories } = useMeta();
  const [editing, setEditing] = useState(null); // null | 'new' | budget
  const [deleting, setDeleting] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const { data, loading, error, reload } = useAsync(() => budgetsApi.list(period), [period.month, period.year]);

  const now = currentPeriod();
  const isCurrent = now.month === period.month && now.year === period.year;
  const budgets = data || [];
  const available = categories.expense.filter((c) => !budgets.some((b) => b.category === c));
  const totals = budgets.reduce(
    (acc, b) => ({ limit: acc.limit + b.monthlyLimit, spent: acc.spent + b.spent }),
    { limit: 0, spent: 0 },
  );
  const totalPercent = totals.limit ? (totals.spent / totals.limit) * 100 : 0;

  async function handleSubmit(values) {
    if (editing === 'new') {
      await budgetsApi.create({ ...values, ...period });
      toast.success(`${values.category} budget set`);
    } else {
      await budgetsApi.update(editing.id, { monthlyLimit: values.monthlyLimit });
      toast.success(`${editing.category} budget updated`);
    }
    reload();
  }

  async function handleDelete() {
    setDeletingBusy(true);
    try {
      await budgetsApi.remove(deleting.id);
      toast.success(`${deleting.category} budget removed`);
      setDeleting(null);
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the budget'));
    } finally {
      setDeletingBusy(false);
    }
  }

  let content;
  if (error && !data) {
    content = <ErrorState error={error} onRetry={reload} title="Couldn't load budgets" />;
  } else if (!data) {
    content = (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
    );
  } else if (!budgets.length) {
    content = (
      <Card>
        <EmptyState
          icon="wallet"
          title={`No budgets for ${formatPeriod(period)}`}
          message="Set a monthly limit for a category and PennyWise will warn you the moment you go over."
          action={
            <Button onClick={() => setEditing('new')}>
              <Icon name="plus" className="h-4 w-4" /> Set your first budget
            </Button>
          }
        />
      </Card>
    );
  } else {
    content = (
      <div className={`space-y-6 ${loading ? 'opacity-60 transition-opacity' : ''}`}>
        <Card bodyClassName="p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-muted">Total budgeted for {formatPeriod(period)}</p>
            <p className="text-sm">
              <span className="tabular text-lg font-semibold">{formatCurrency(totals.spent)}</span>
              <span className="text-muted"> of {formatCurrency(totals.limit)}</span>
            </p>
          </div>
          <div className="mt-3">
            <ProgressBar percent={totalPercent} label="Total budget used" />
          </div>
        </Card>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {budgets.map((b) => (
            <BudgetCard key={b.id} budget={b} onEdit={() => setEditing(b)} onDelete={() => setDeleting(b)} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Budgets"
        subtitle="Monthly spending limits per category."
        actions={
          <>
            <PeriodPicker
              period={period}
              onPrev={prev}
              onNext={next}
              onReset={reset}
              isCurrent={isCurrent}
              canPrev={canPrev}
              canNext={canNext}
            />
            <Button onClick={() => setEditing('new')} disabled={!data || !available.length}>
              <Icon name="plus" className="h-4 w-4" /> Set budget
            </Button>
          </>
        }
      />
      {content}

      {editing && (
        <BudgetFormModal
          key={editing === 'new' ? 'new' : editing.id}
          open
          budget={editing === 'new' ? null : editing}
          period={period}
          availableCategories={available}
          onClose={() => setEditing(null)}
          onSubmit={handleSubmit}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remove budget?"
        message={deleting && `The ${deleting.category} budget for ${formatPeriod(deleting)} will be removed. Your transactions are not affected.`}
        confirmLabel="Remove"
        loading={deletingBusy}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
