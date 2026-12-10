const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { monthRange, yearRange, periodRange, dayRange, monthOf } = require('../src/utils/dates');
const { isValidRupees, toPaise, fromPaise, MAX_RUPEES } = require('../src/utils/money');

const iso = (d) => d.toISOString().slice(0, 10);

describe('Date helpers', () => {
  it('builds half-open month ranges, including December and leap February', () => {
    assert.deepEqual(Object.values(monthRange(12, 2026)).map(iso), ['2026-12-01', '2027-01-01']);
    assert.deepEqual(Object.values(monthRange(2, 2028)).map(iso), ['2028-02-01', '2028-03-01']);
    assert.deepEqual(Object.values(monthRange(1, 2000)).map(iso), ['2000-01-01', '2000-02-01']);
    assert.deepEqual(Object.values(monthRange(12, 2100)).map(iso), ['2100-12-01', '2101-01-01']);
  });

  it('builds year ranges and picks month vs year in periodRange', () => {
    assert.deepEqual(Object.values(yearRange(2100)).map(iso), ['2100-01-01', '2101-01-01']);
    assert.deepEqual(periodRange(2026, 3), monthRange(3, 2026));
    assert.deepEqual(periodRange(2026), yearRange(2026));
  });

  it('makes the "to" day inclusive', () => {
    const r = dayRange(new Date('2026-01-01'), new Date('2026-01-31'));
    assert.equal(iso(r.$gte), '2026-01-01');
    assert.equal(iso(r.$lt), '2026-02-01');
    assert.deepEqual(Object.keys(dayRange(null, new Date('2026-01-31'))), ['$lt']);
  });

  it('buckets dates by UTC calendar month', () => {
    assert.deepEqual(monthOf(new Date('2028-02-29')), { month: 2, year: 2028 });
    assert.deepEqual(monthOf(new Date('2026-12-31')), { month: 12, year: 2026 });
    assert.deepEqual(monthOf(new Date('2027-01-01')), { month: 1, year: 2027 });
  });
});

describe('Money helpers', () => {
  it('accepts positive amounts with at most 2 decimals up to the cap', () => {
    for (const ok of [0.01, 1, '1.5', '199.99', MAX_RUPEES]) assert.equal(isValidRupees(ok), true, ok);
    for (const bad of [0, -1, '1.234', 'abc', '', null, true, '1e3', MAX_RUPEES + 1, ' ', '0.00']) {
      assert.equal(isValidRupees(bad), false, String(bad));
    }
  });

  it('converts to integer paise exactly', () => {
    assert.equal(toPaise(0.29), 29); // 0.29 * 100 = 28.999…
    assert.equal(toPaise(19.99), 1999);
    assert.equal(toPaise(MAX_RUPEES), 100_000_000_000);
    assert.equal(fromPaise(toPaise(0.1) + toPaise(0.2)), 0.3);
  });
});
