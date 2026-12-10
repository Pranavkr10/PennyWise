const TRANSACTION_TYPES = ['income', 'expense'];

const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Rent',
  'Bills',
  'Health',
  'Education',
  'Entertainment',
  'Other',
];

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Gifts', 'Other'];

const CATEGORIES = {
  income: INCOME_CATEGORIES,
  expense: EXPENSE_CATEGORIES,
};

const ALL_CATEGORIES = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

// Supported calendar range for transactions and budgets (inclusive).
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;
const DATE_MIN = new Date(Date.UTC(YEAR_MIN, 0, 1));
const DATE_MAX = new Date(Date.UTC(YEAR_MAX, 11, 31));

const DESCRIPTION_MAX = 200;
const NAME_MAX = 60;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

module.exports = {
  TRANSACTION_TYPES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  CATEGORIES,
  ALL_CATEGORIES,
  YEAR_MIN,
  YEAR_MAX,
  DATE_MIN,
  DATE_MAX,
  DESCRIPTION_MAX,
  NAME_MAX,
  PASSWORD_MIN,
  PASSWORD_MAX,
};
