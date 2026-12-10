import { useState } from 'react';
import toast from 'react-hot-toast';
import { transactionsApi } from '../api/transactions.api';
import { useAsync } from '../hooks/useAsync';
import { useDebounce } from '../hooks/useDebounce';
import { useSaveTransaction } from '../hooks/useSaveTransaction';
import PageHeader from '../components/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import CategoryBadge from '../components/ui/CategoryBadge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { Input, Select } from '../components/ui/Field';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import TransactionFormModal from '../components/TransactionFormModal';
import BudgetWarningBanner from '../components/BudgetWarningBanner';
import { useMeta } from '../context/MetaContext';
import { formatCurrency, formatDate } from '../utils/format';
import { getErrorMessage } from '../utils/errors';

const PAGE_SIZE = 10;
const NO_FILTERS = { type: '', category: '', from: '', to: '', q: '' };

function Amount({ t }) {
  return (
    <span className={`tabular font-semibold ${t.type === 'income' ? 'text-emerald-700' : 'text-ink'}`}>
      {t.type === 'income' ? '+' : '−'}
      {formatCurrency(t.amount)}
    </span>
  );
}

function RowActions({ onEdit, onDelete, label }) {
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label={`Edit ${label}`}>
        <Icon name="edit" className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={onDelete} aria-label={`Delete ${label}`}>
        <Icon name="trash" className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function Transactions() {
  const { categories, allCategories } = useMeta();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | 'new' | transaction
  const [deleting, setDeleting] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [warning, setWarning] = useState(null);
  const save = useSaveTransaction();

  // The date range sent to the API: only updated when the inputs form a valid
  // range, so a half-edited reversed range doesn't replace the results with an error.
  const [range, setRange] = useState({ from: '', to: '' });
  const rangeError =
    filters.from && filters.to && filters.from > filters.to ? 'Must be on or after the From date' : null;

  const q = useDebounce(filters.q);
  const { type, category } = filters;
  const { from, to } = range;
  const { data, loading, error, reload } = useAsync(
    () => transactionsApi.list({ type, category, from, to, q, page, limit: PAGE_SIZE }),
    [type, category, from, to, q, page],
  );

  const setFilter = (field) => (e) => {
    const value = e.target.value;
    const next = { ...filters, [field]: value };
    // Drop a category that doesn't belong to the newly chosen type.
    if (field === 'type' && value && next.category && !categories[value].includes(next.category)) {
      next.category = '';
    }
    setFilters(next);
    if ((field === 'from' || field === 'to') && !(next.from && next.to && next.from > next.to)) {
      setRange({ from: next.from, to: next.to });
    }
    setPage(1);
  };
  const clearFilters = () => {
    setFilters(NO_FILTERS);
    setRange({ from: '', to: '' });
    setPage(1);
  };
  const hasFilters = Object.values(filters).some(Boolean);
  const categoryOptions = filters.type ? categories[filters.type] : allCategories;

  async function handleSave(body) {
    const budgetWarning = await save(body, editing === 'new' ? undefined : editing.id);
    setWarning(budgetWarning);
    reload();
  }

  async function handleDelete() {
    setDeletingBusy(true);
    try {
      await transactionsApi.remove(deleting.id);
      toast.success('Transaction deleted');
      setDeleting(null);
      // Step back a page if we just removed the last row on this one.
      if (data?.data.length === 1 && page > 1) setPage((p) => p - 1);
      else reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the transaction'));
    } finally {
      setDeletingBusy(false);
    }
  }

  const items = data?.data || [];
  const meta = data?.meta;

  let body;
  if (error && !data) {
    body = <ErrorState error={error} onRetry={reload} title="Couldn't load transactions" />;
  } else if (!data) {
    body = (
      <div className="space-y-3 p-5" aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    );
  } else if (!items.length) {
    body = hasFilters ? (
      <EmptyState
        icon="search"
        title="No matching transactions"
        message="Try widening the date range or clearing some filters."
        action={
          <Button variant="secondary" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState
        title="No transactions yet"
        message="Record your first income or expense to start tracking."
        action={
          <Button onClick={() => setEditing('new')}>
            <Icon name="plus" className="h-4 w-4" /> Add transaction
          </Button>
        }
      />
    );
  } else {
    body = (
      <div className={loading ? 'opacity-60 transition-opacity' : ''}>
        {/* Desktop table */}
        <table className="hidden w-full text-sm md:table">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-muted">
              <th className="px-5 py-3 font-medium">Date</th>
              <th className="px-5 py-3 font-medium">Description</th>
              <th className="px-5 py-3 font-medium">Category</th>
              <th className="px-5 py-3 font-medium">Type</th>
              <th className="px-5 py-3 text-right font-medium">Amount</th>
              <th className="px-5 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50/60">
                <td className="tabular whitespace-nowrap px-5 py-3 text-muted">{formatDate(t.date)}</td>
                <td className="max-w-xs truncate px-5 py-3">{t.description || <span className="text-muted">—</span>}</td>
                <td className="px-5 py-3">
                  <CategoryBadge category={t.category} />
                </td>
                <td className="px-5 py-3 capitalize text-muted">{t.type}</td>
                <td className="whitespace-nowrap px-5 py-3 text-right">
                  <Amount t={t} />
                </td>
                <td className="px-3 py-1.5">
                  <RowActions
                    label={t.description || t.category}
                    onEdit={() => setEditing(t)}
                    onDelete={() => setDeleting(t)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Mobile cards */}
        <ul className="divide-y divide-slate-100 md:hidden">
          {items.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium">{t.description || t.category}</p>
                  <Amount t={t} />
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                  <CategoryBadge category={t.category} />
                  {formatDate(t.date)}
                </div>
              </div>
              <RowActions
                label={t.description || t.category}
                onEdit={() => setEditing(t)}
                onDelete={() => setDeleting(t)}
              />
            </li>
          ))}
        </ul>

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm">
            <span className="text-muted">
              Page {meta.page} of {meta.totalPages} · {meta.total} transactions
            </span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle={meta ? `${meta.total} ${hasFilters ? 'matching' : 'total'}` : 'All your income and expenses'}
        actions={
          <Button onClick={() => setEditing('new')}>
            <Icon name="plus" className="h-4 w-4" /> Add transaction
          </Button>
        }
      />

      <BudgetWarningBanner warning={warning} onDismiss={() => setWarning(null)} />

      <Card className="mb-4" bodyClassName="p-4">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
          <Input
            className="col-span-2"
            label="Search"
            placeholder="Search descriptions"
            value={filters.q}
            onChange={setFilter('q')}
          />
          <Select label="Type" value={filters.type} onChange={setFilter('type')}>
            <option value="">All types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </Select>
          <Select label="Category" value={filters.category} onChange={setFilter('category')}>
            <option value="">All categories</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Input label="From" type="date" value={filters.from} max={filters.to || undefined} onChange={setFilter('from')} />
          <Input
            label="To"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={setFilter('to')}
            error={rangeError}
          />
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 text-sm font-medium text-brand-600 hover:underline"
          >
            Clear filters
          </button>
        )}
      </Card>

      <Card bodyClassName="">{body}</Card>

      {editing && (
        <TransactionFormModal
          key={editing === 'new' ? 'new' : editing.id}
          open
          transaction={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSubmit={handleSave}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete transaction?"
        message={
          deleting &&
          `${deleting.description || deleting.category} · ${formatCurrency(deleting.amount)} on ${formatDate(
            deleting.date,
          )} will be permanently removed.`
        }
        loading={deletingBusy}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
