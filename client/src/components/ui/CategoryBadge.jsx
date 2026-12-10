import { categoryColor } from '../../utils/constants';

export default function CategoryBadge({ category }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-ink">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: categoryColor(category) }} />
      {category}
    </span>
  );
}
