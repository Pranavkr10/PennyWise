export const EXPENSE_CATEGORIES = [
  'Food', 'Travel', 'Shopping', 'Rent', 'Bills', 'Health', 'Education', 'Entertainment', 'Other',
];
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Gifts', 'Other'];
export const CATEGORIES = { expense: EXPENSE_CATEGORIES, income: INCOME_CATEGORIES };
export const ALL_CATEGORIES = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

/*
 * Each expense category owns one categorical slot, in the validated slot order,
 * so a category keeps its colour on every chart and badge (colour follows the
 * entity, never its rank). "Other" and income categories take neutral grey.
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
