/** Budget usage bar: green < 80%, amber 80–100%, red > 100%. */
export function usageTone(percent) {
  if (percent > 100) return { bar: 'bg-red-500', text: 'text-red-700', label: 'Over budget' };
  if (percent >= 80) return { bar: 'bg-amber-400', text: 'text-amber-700', label: 'Nearly there' };
  return { bar: 'bg-emerald-500', text: 'text-emerald-700', label: 'On track' };
}

export default function ProgressBar({ percent, label }) {
  const tone = usageTone(percent);
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.round(percent))}
      aria-label={label}
    >
      <div
        className={`h-full rounded-full transition-[width] ${tone.bar}`}
        style={{ width: `${Math.min(100, Math.max(percent, percent > 0 ? 2 : 0))}%` }}
      />
    </div>
  );
}
