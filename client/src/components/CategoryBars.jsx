import { categoryColor } from '../utils/constants';
import { formatCurrency } from '../utils/format';

/**
 * Horizontal bar list for "where did the money go": magnitude is read off bar
 * length against a shared zero, which is easier to compare than donut slices.
 * Values are direct-labelled, so colour is never the only way to identify a row.
 */
export default function CategoryBars({ items }) {
  const max = Math.max(...items.map((i) => i.total), 0);
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.category} title={`${item.category}: ${formatCurrency(item.total)} (${item.percentage}%)`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: categoryColor(item.category) }} />
              {item.category}
            </span>
            <span className="tabular text-ink">
              {formatCurrency(item.total)}{' '}
              <span className="text-xs text-muted">· {Math.round(item.percentage)}%</span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div
              className="h-2 rounded-full"
              style={{
                width: `${max ? Math.max((item.total / max) * 100, 1.5) : 0}%`,
                backgroundColor: categoryColor(item.category),
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
