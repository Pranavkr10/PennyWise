/**
 * All dates are stored and bucketed in UTC. The client sends calendar dates
 * as "YYYY-MM-DD", which JavaScript parses as UTC midnight, so a transaction
 * always lands in the month the user picked regardless of server timezone.
 */
function monthRange(month, year) {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)), // exclusive
  };
}

function monthOf(date) {
  const d = new Date(date);
  return { month: d.getUTCMonth() + 1, year: d.getUTCFullYear() };
}

function currentMonth() {
  return monthOf(new Date());
}

module.exports = { monthRange, monthOf, currentMonth };
