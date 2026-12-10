/**
 * All dates are calendar dates stored at UTC midnight. The client sends
 * "YYYY-MM-DD", which parses as UTC midnight, so a transaction always lands in
 * the month the user picked regardless of the server's timezone. Every range
 * below is half-open: start inclusive, end exclusive.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses exactly "YYYY-MM-DD" into that day's UTC midnight, or returns null.
 * Timestamps and offsets ("2026-03-31T23:30:00-05:00") are rejected rather
 * than converted: converting would move the day, and with it the month the
 * expense counts toward. Impossible days (2026-02-29, 2026-04-31) are rejected
 * too, because Date.UTC would silently roll them into the next month.
 */
function parseCalendarDate(value) {
  if (typeof value !== 'string') return null;
  const match = CALENDAR_DATE.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date : null;
}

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

module.exports = {
  parseCalendarDate,
  monthRange,
  yearRange,
  periodRange,
  dayRange,
  monthOf,
  currentMonth,
};
