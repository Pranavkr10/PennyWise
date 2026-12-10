/*
 * Presentation only. The category lists themselves come from GET /api/meta.
 * Each expense category owns one categorical slot, in the validated slot
 * order, so a category keeps its colour on every chart and badge (colour
 * follows the entity, never its rank). Anything else takes neutral grey.
 */
export const CATEGORY_COLORS = {
  Food: '#257de0',
  Travel: '#f47230',
  Shopping: '#00b894',
  Rent: '#f2a600',
  Bills: '#ee7fac',
  Health: '#008a17',
  Education: '#6a4ce2',
  Entertainment: '#ec4647',
  Other: '#8c8c8c',
};
export const categoryColor = (category) => CATEGORY_COLORS[category] || '#8c8c8c';

// Series colours for the income-vs-expense chart (slots 1 and 2).
export const SERIES = { income: '#257de0', expense: '#f47230' };
