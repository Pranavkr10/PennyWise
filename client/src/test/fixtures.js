/** Mirrors GET /api/meta. */
export const META = {
  categories: {
    income: ['Salary', 'Freelance', 'Investments', 'Gifts', 'Other'],
    expense: ['Food', 'Travel', 'Shopping', 'Rent', 'Bills', 'Health', 'Education', 'Entertainment', 'Other'],
  },
  rules: {
    amount: { min: 0.01, max: 1_000_000_000, decimals: 2 },
    description: { maxLength: 200 },
    name: { maxLength: 60 },
    password: { minLength: 8, maxLength: 128, letter: true, digit: true },
    year: { min: 2000, max: 2100 },
  },
};

export const USER = { id: 'u1', name: 'Priya Sharma', email: 'priya@example.com' };

/** An axios-style error carrying an API error body. */
export function apiError(status, message, errors = []) {
  const err = new Error(message);
  err.response = { status, data: { success: false, message, errors } };
  return err;
}
