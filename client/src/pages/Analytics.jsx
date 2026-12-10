import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { analyticsApi } from '../api/analytics.api';
import { useAsync } from '../hooks/useAsync';
import PageHeader from '../components/PageHeader';
import Card from '../components/ui/Card';
import { Select } from '../components/ui/Field';
import CategoryBars from '../components/CategoryBars';
import StatCard from '../components/ui/StatCard';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { SERIES } from '../utils/constants';
import { MONTHS, MONTHS_SHORT, formatCompact, formatCurrency } from '../utils/format';
import { useMeta } from '../context/MetaContext';

const THIS_YEAR = new Date().getFullYear();
const YEARS_SHOWN = 6;

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-black/10">
      <p className="mb-1 font-semibold text-ink">{MONTHS[label - 1]}</p>
      {['income', 'expense'].map((key) => (
        <p key={key} className="flex items-center justify-between gap-4 text-ink">
          <span className="flex items-center gap-1.5 capitalize text-muted">
            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: SERIES[key] }} />
            {key}
          </span>
          <span className="tabular">{formatCurrency(row[key])}</span>
        </p>
      ))}
      <p className="mt-1 flex justify-between gap-4 border-t border-slate-100 pt-1 text-ink">
        <span className="text-muted">Net</span>
        <span className={`tabular font-medium ${row.net < 0 ? 'text-red-600' : ''}`}>{formatCurrency(row.net)}</span>
      </p>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex gap-4 text-xs text-muted">
      {['income', 'expense'].map((key) => (
        <span key={key} className="flex items-center gap-1.5 capitalize">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: SERIES[key] }} />
          {key}
        </span>
      ))}
    </div>
  );
}

export default function Analytics() {
  const { rules } = useMeta();
  // The last few years, kept inside the range the API accepts.
  const latest = Math.min(Math.max(THIS_YEAR, rules.year.min), rules.year.max);
  const years = Array.from({ length: YEARS_SHOWN }, (_, i) => latest - i).filter((y) => y >= rules.year.min);
  const [year, setYear] = useState(latest);
  const [month, setMonth] = useState('');
  const [showTable, setShowTable] = useState(false);

  const trend = useAsync(() => analyticsApi.monthly(year), [year]);
  const split = useAsync(() => analyticsApi.categories(year, month), [year, month]);

  const hasData = trend.data && (trend.data.totals.income > 0 || trend.data.totals.expense > 0);

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Income and spending over the year."
        actions={
          <Select aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        }
      />

      {trend.error && !trend.data ? (
        <Card>
          <ErrorState error={trend.error} onRetry={trend.reload} title="Couldn't load analytics" />
        </Card>
      ) : !trend.data ? (
        <div className="space-y-6" aria-busy="true">
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-80" />
        </div>
      ) : !hasData ? (
        <Card>
          <EmptyState icon="chart" title={`No transactions in ${year}`} message="Pick another year, or add transactions to see trends." />
        </Card>
      ) : (
        <div className={`space-y-6 ${trend.loading ? 'opacity-60 transition-opacity' : ''}`}>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label={`Income in ${year}`} value={formatCurrency(trend.data.totals.income)} />
            <StatCard label={`Expenses in ${year}`} value={formatCurrency(trend.data.totals.expense)} />
            <StatCard
              label="Net savings"
              value={formatCurrency(trend.data.totals.net)}
              tone={trend.data.totals.net < 0 ? 'negative' : 'default'}
            />
          </div>

          <Card
            title={`Income and expenses by month, ${year}`}
            action={
              <button
                type="button"
                onClick={() => setShowTable((s) => !s)}
                className="text-sm font-medium text-brand-600 hover:underline"
              >
                {showTable ? 'Show chart' : 'Show table'}
              </button>
            }
          >
            {showTable ? (
              <div className="overflow-x-auto">
                <table className="tabular w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-muted">
                      <th className="py-2 pr-4 font-medium">Month</th>
                      <th className="py-2 pr-4 text-right font-medium">Income</th>
                      <th className="py-2 pr-4 text-right font-medium">Expenses</th>
                      <th className="py-2 text-right font-medium">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {trend.data.months.map((m) => (
                      <tr key={m.month}>
                        <td className="py-2 pr-4">{MONTHS[m.month - 1]}</td>
                        <td className="py-2 pr-4 text-right">{formatCurrency(m.income)}</td>
                        <td className="py-2 pr-4 text-right">{formatCurrency(m.expense)}</td>
                        <td className={`py-2 text-right ${m.net < 0 ? 'text-red-600' : ''}`}>{formatCurrency(m.net)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <>
                <Legend />
                <div className="mt-3 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trend.data.months} barGap={2} barCategoryGap="22%" margin={{ left: 0, right: 4 }}>
                      <CartesianGrid vertical={false} stroke="#e7e7e7" />
                      <XAxis
                        dataKey="month"
                        tickFormatter={(m) => MONTHS_SHORT[m - 1]}
                        tickLine={false}
                        axisLine={{ stroke: '#c2c2c2' }}
                        tick={{ fill: '#666666', fontSize: 12 }}
                        interval={0}
                        minTickGap={0}
                      />
                      <YAxis
                        tickFormatter={formatCompact}
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: '#666666', fontSize: 12 }}
                        width={64}
                      />
                      <Tooltip content={<TrendTooltip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
                      <Bar dataKey="income" name="Income" fill={SERIES.income} radius={[4, 4, 0, 0]} maxBarSize={18} />
                      <Bar dataKey="expense" name="Expenses" fill={SERIES.expense} radius={[4, 4, 0, 0]} maxBarSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </Card>

          <Card
            title="Spending by category"
            subtitle={month ? `${MONTHS[month - 1]} ${year}` : `All of ${year}`}
            action={
              <Select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value ? Number(e.target.value) : '')}>
                <option value="">Whole year</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </Select>
            }
          >
            {split.error && !split.data ? (
              <ErrorState error={split.error} onRetry={split.reload} />
            ) : !split.data ? (
              <Skeleton className="h-48" />
            ) : split.data.categories.length ? (
              <div className={split.loading ? 'opacity-60' : ''}>
                <CategoryBars items={split.data.categories} />
                <p className="mt-4 border-t border-slate-100 pt-3 text-right text-sm text-muted">
                  Total <span className="tabular font-semibold text-ink">{formatCurrency(split.data.total)}</span>
                </p>
              </div>
            ) : (
              <EmptyState title="No expenses in this period" />
            )}
          </Card>
        </div>
      )}
    </>
  );
}
