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

module.exports = { TRANSACTION_TYPES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, CATEGORIES };
