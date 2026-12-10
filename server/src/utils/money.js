/** Round to 2 decimals to keep floating-point sums (0.1 + 0.2) presentable. */
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

module.exports = { round2 };
