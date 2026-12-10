/**
 * Money is stored as integer paise (₹1 = 100 paise) so sums are exact.
 * The API speaks rupees; conversion happens only at the boundary:
 * validators accept rupees with ≤ 2 decimals → toPaise() before writing,
 * fromPaise() when serialising or returning aggregates.
 */
const MAX_RUPEES = 1_000_000_000; // ₹100 crore per transaction/budget
const MAX_PAISE = MAX_RUPEES * 100; // 1e11, far below Number.MAX_SAFE_INTEGER

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

/** True for a positive amount with at most 2 decimals, within MAX_RUPEES. */
function isValidRupees(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return false;
  const text = String(value).trim();
  if (!MONEY_PATTERN.test(text)) return false;
  const number = Number(text);
  return number > 0 && number <= MAX_RUPEES;
}

/** Rupees (already validated) → integer paise. Rounding absorbs 0.29 * 100 = 28.999… */
const toPaise = (rupees) => Math.round(Number(rupees) * 100);

/** Integer paise → rupees for API responses. */
const fromPaise = (paise) => (Number(paise) || 0) / 100;

/** Round a ratio/percentage (not money) to 2 decimals. */
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

module.exports = { MAX_RUPEES, MAX_PAISE, isValidRupees, toPaise, fromPaise, round2 };
