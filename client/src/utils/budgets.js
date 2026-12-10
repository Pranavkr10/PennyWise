import { formatCurrency } from './format';

/** Budget usage tone: green < 80%, amber 80–100%, red > 100%. */
export function usageTone(percent) {
  if (percent > 100) return { bar: 'bg-red-500', text: 'text-red-700', label: 'Over budget' };
  if (percent >= 80) return { bar: 'bg-amber-400', text: 'text-amber-700', label: 'Nearly there' };
  return { bar: 'bg-emerald-500', text: 'text-emerald-700', label: 'On track' };
}

export const budgetWarningText = (w) =>
  `${w.category} budget exceeded by ${formatCurrency(w.overspentBy)} (${formatCurrency(w.spent)} of ${formatCurrency(w.limit)})`;
