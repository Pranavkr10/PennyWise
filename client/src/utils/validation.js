/**
 * Client-side form checks, driven by the rules from GET /api/meta so they
 * can't drift from the server. They exist for instant feedback only; the API
 * re-validates every request and its field errors are shown as well.
 */
const EMAIL = /^\S+@\S+\.\S+$/;

export function validateEmail(value) {
  return EMAIL.test(value.trim()) ? null : 'Enter a valid email address';
}

export function validatePassword(value, rules) {
  const { minLength, maxLength, letter, digit } = rules.password;
  if (value.length < minLength) return `Use at least ${minLength} characters`;
  if (value.length > maxLength) return `Use at most ${maxLength} characters`;
  if ((letter && !/[A-Za-z]/.test(value)) || (digit && !/\d/.test(value))) {
    return 'Include at least one letter and one number';
  }
  return null;
}

export function passwordHint(rules) {
  return `At least ${rules.password.minLength} characters, with a letter and a number.`;
}

export function validateName(value, rules) {
  if (!value.trim()) return 'Enter your name';
  if (value.trim().length > rules.name.maxLength) return `Keep it under ${rules.name.maxLength} characters`;
  return null;
}

/** Amount in rupees as typed by the user. */
export function validateAmount(text, rules) {
  const { min, max, decimals } = rules.amount;
  const trimmed = String(text).trim();
  if (trimmed === '') return 'Enter an amount';
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return 'Enter a number, like 1250 or 99.50';
  if ((trimmed.split('.')[1] || '').length > decimals) return `Use at most ${decimals} decimal places`;
  const value = Number(trimmed);
  if (value < min) return 'Amount must be greater than 0';
  if (value > max) return `Amount can't exceed ₹${max.toLocaleString('en-IN')}`;
  return null;
}

export function validateDescription(value, rules) {
  return value.length > rules.description.maxLength
    ? `Keep it under ${rules.description.maxLength} characters`
    : null;
}

/** YYYY-MM-DD bounds for <input type="date"> from the supported years. */
export function dateBounds(rules) {
  return { min: `${rules.year.min}-01-01`, max: `${rules.year.max}-12-31` };
}

/** Drops empty entries: { a: null, b: 'x' } → { b: 'x' }. */
export function compactErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
}
