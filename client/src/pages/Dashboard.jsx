import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/dashboard.api';
import { useAsync } from '../hooks/useAsync';
import { useSaveTransaction } from '../hooks/useSaveTransaction';
import { usePeriod } from '../context/PeriodContext';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import PeriodPicker from '../components/ui/PeriodPicker';
import StatCard from '../components/ui/StatCard';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import CategoryBadge from '../components/ui/CategoryBadge';
import CategoryBars from '../components/CategoryBars';
import TransactionFormModal from '../components/TransactionFormModal';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { currentPeriod, formatCurrency, formatDate, formatPeriod } from '../utils/format';

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Skeleton className="h-72 lg:col-span-3" />
        <Skeleton className="h-72 lg:col-span-2" />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { period, prev, next, reset, canPrev, canNext } = usePeriod();
  const [adding, setAdding] = useState(false);
  const save = useSaveTransaction();
  const { data, loading, error, reload } = useAsync(() => dashboardApi.summary(period), [
    period.month,
    period.year,
  ]);

  const now = currentPeriod();
  const isCurrent = now.month === period.month && now.year === period.year;

  let content;
  if (error && !data) {
    content = <ErrorState error={error} onRetry={reload} title="Couldn't load your dashboard" />;
  } else if (!data) {
    content = <DashboardSkeleton />;
  } else {
    const empty = data.transactionCount === 0;
    content = (
      <div className={`space-y-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
        {data.budgets.exceeded.length > 0 && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div className="flex-1">
              <p className="font-semibold">
                {data.budgets.exceeded.length === 1
                  ? '1 budget exceeded'
                  : `${data.budgets.exceeded.length} budgets exceeded`}{' '}
                in {formatPeriod(period)}
              </p>
              <p className="mt-0.5 text-red-700">
                {data.budgets.exceeded
                  .map((b) => `${b.category} over by ${formatCurrency(b.overspentBy)}`)
                  .join(' · ')}
              </p>
            </div>
            <Link to="/budgets" className="shrink-0 font-medium text-red-700 hover:underline">
              View budgets
            </Link>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Balance this month"
            value={formatCurrency(data.balance)}
            tone={data.balance < 0 ? 'negative' : 'default'}
            hint={
              data.savingsRate == null
                ? `Overall balance ${formatCurrency(data.overallBalance)}`
                : `Saved ${Math.round(data.savingsRate)}% of income`
            }
          />
          <StatCard label="Income" value={formatCurrency(data.totalIncome)} hint={formatPeriod(period)} />
          <StatCard
            label="Expenses"
            value={formatCurrency(data.totalExpenses)}
            hint={`${data.transactionCount} transaction${data.transactionCount === 1 ? '' : 's'}`}
          />
        </div>

        {empty ? (
          <Card>
            <EmptyState
              title={`No transactions in ${formatPeriod(period)}`}
              message="Add your income and expenses to see where your money goes."
              action={
                <Button onClick={() => setAdding(true)}>
                  <Icon name="plus" className="h-4 w-4" /> Add transaction
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-5">
            <Card title="Spending by category" subtitle={formatPeriod(period)} className="lg:col-span-3">
              {data.categoryBreakdown.length ? (
                <CategoryBars items={data.categoryBreakdown} />
              ) : (
                <EmptyState title="No expenses yet" message="Only income was recorded this month." />
              )}
            </Card>

            <Card
              title="Recent transactions"
              className="lg:col-span-2"
              bodyClassName="px-2 pb-3 pt-2"
              action={
                <Link to="/transactions" className="text-sm font-medium text-brand-600 hover:underline">
                  View all
                </Link>
              }
            >
              <ul className="divide-y divide-slate-100">
                {data.recentTransactions.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{t.description || t.category}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                        <CategoryBadge category={t.category} />
                        {formatDate(t.date)}
                      </div>
                    </div>
                    <span
                      className={`tabular shrink-0 text-sm font-semibold ${
                        t.type === 'income' ? 'text-emerald-700' : 'text-ink'
                      }`}
                    >
                      {t.type === 'income' ? '+' : '−'}
                      {formatCurrency(t.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={`Hi, ${user?.name?.split(' ')[0] || 'there'}`}
        subtitle="Here's how your month is going."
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
            <Button onClick={() => setAdding(true)}>
              <Icon name="plus" className="h-4 w-4" /> Add
            </Button>
          </>
        }
      />
      {content}
      {adding && (
        <TransactionFormModal
          open
          onClose={() => setAdding(false)}
          onSubmit={async (body) => {
            await save(body);
            reload();
          }}
        />
      )}
    </>
  );
}
