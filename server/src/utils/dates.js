/**
 * All dates are calendar dates stored at UTC midnight. The client sends
 * "YYYY-MM-DD", which parses as UTC midnight, so a transaction always lands in
 * the month the user picked regardless of the server's timezone. Every range
 * below is half-open: start inclusive, end exclusive.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

/** [start, end) of one calendar month. Date.UTC rolls month 13 into January. */
function monthRange(month, year) {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

/** [start, end) of a calendar year. */
function yearRange(year) {
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

/** A month when given, otherwise the whole year. */
function periodRange(year, month) {
  return month ? monthRange(month, year) : yearRange(year);
}

/** Inclusive calendar-day filter → half-open range ("to" covers the whole day). */
function dayRange(from, to) {
  const range = {};
  if (from) range.$gte = from;
  if (to) range.$lt = new Date(to.getTime() + DAY_MS);
  return range;
}

function monthOf(date) {
  const d = new Date(date);
  return { month: d.getUTCMonth() + 1, year: d.getUTCFullYear() };
}

const currentMonth = () => monthOf(new Date());

module.exports = { monthRange, yearRange, periodRange, dayRange, monthOf, currentMonth };
