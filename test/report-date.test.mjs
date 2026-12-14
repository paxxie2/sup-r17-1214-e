import assert from 'node:assert/strict';
import test from 'node:test';
import * as math from '../src/math.mjs';

const parseReportDate = math.parseReportDate;

/* ------------------------------------------------------------------ *
 * Reference: one UTC-based calendar oracle. Every day number is an
 * exact BigInt epoch day, so no floating point or locale/timezone
 * behaviour is involved. A pure BigInt day count is used only to
 * validate that oracle; the implementation is never consulted to
 * derive an expectation.
 * ------------------------------------------------------------------ */

const DAY_MS = 86_400_000n;
const YEAR_MIN = 1;
const YEAR_MAX = 9999;

const pad = (value, width) => String(value).padStart(width, '0');
const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
const toBig = (value) => BigInt(value);

function utcDate(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day); // no 1900+y two-digit-year pitfall
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function epochDay(year, month, day) {
  const ms = toBig(utcDate(year, month, day).getTime());
  assert.equal(ms % DAY_MS, 0n, 'reference dates must be UTC midnight');
  return ms / DAY_MS;
}

function partsFromEpochDay(dayNumber) {
  const date = new Date(Number(dayNumber * DAY_MS));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function formatDate({ year, month, day }) {
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

function isLeapYear(year) {
  const y = toBig(year);
  return (y % 4n === 0n && y % 100n !== 0n) || y % 400n === 0n;
}

function daysInMonth(year, month) {
  const m = toBig(month);
  if (m === 2n) return isLeapYear(year) ? 29n : 28n;
  return m === 4n || m === 6n || m === 9n || m === 11n ? 30n : 31n;
}

function daysInYear(year) {
  return isLeapYear(year) ? 366n : 365n;
}

function isoWeekday(dayNumber) {
  return mod(dayNumber + 3n, 7n) + 1n; // epoch day 0 is a Thursday
}

function week1Monday(weekYear) {
  const jan4 = epochDay(weekYear, 1, 4);
  return jan4 - (isoWeekday(jan4) - 1n);
}

function weeksInWeekYear(weekYear) {
  return (week1Monday(weekYear + 1) - week1Monday(weekYear)) / 7n;
}

function inYearRange(year) {
  return Number.isInteger(year) && year >= YEAR_MIN && year <= YEAR_MAX;
}

function referenceCalendar(year, month, day) {
  if (!inYearRange(year)) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || toBig(day) > daysInMonth(year, month)) return null;
  const parts = partsFromEpochDay(epochDay(year, month, day));
  if (parts.year !== year || parts.month !== month || parts.day !== day) return null;
  return formatDate(parts);
}

function referenceOrdinal(year, ordinal) {
  if (!inYearRange(year)) return null;
  if (ordinal < 1 || toBig(ordinal) > daysInYear(year)) return null;
  // first day of the year plus ordinal - 1 days
  const dayNumber = epochDay(year, 1, 1) + (toBig(ordinal) - 1n);
  const parts = partsFromEpochDay(dayNumber);
  return inYearRange(parts.year) ? formatDate(parts) : null;
}

function referenceWeek(weekYear, week, weekday) {
  if (!inYearRange(weekYear)) return null;
  if (weekday < 1 || weekday > 7) return null;
  if (week < 1 || toBig(week) > weeksInWeekYear(weekYear)) return null;
  const dayNumber = week1Monday(weekYear) + (toBig(week) - 1n) * 7n + (toBig(weekday) - 1n);
  const parts = partsFromEpochDay(dayNumber);
  return inYearRange(parts.year) ? formatDate(parts) : null;
}

const SHAPES = [
  [/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/, 'calendar'],
  [/^([0-9]{4})-([0-9]{3})$/, 'ordinal'],
  [/^([0-9]{4})-W([0-9]{2})-([0-9])$/, 'week'],
];

function referenceParse(text) {
  if (typeof text !== 'string') return null;
  for (const [pattern, kind] of SHAPES) {
    const match = pattern.exec(text);
    if (match === null) continue;
    const year = Number(match[1]);
    if (kind === 'calendar') return referenceCalendar(year, Number(match[2]), Number(match[3]));
    if (kind === 'ordinal') return referenceOrdinal(year, Number(match[2]));
    return referenceWeek(year, Number(match[2]), Number(match[3]));
  }
  return null;
}

/* Pure BigInt day count from 0001-01-01: used only to validate the oracle. */

const MONTH_OFFSETS = [0n, 31n, 59n, 90n, 120n, 151n, 181n, 212n, 243n, 273n, 304n, 334n];

function daysBeforeYear(year) {
  const y = toBig(year) - 1n;
  return y * 365n + y / 4n - y / 100n + y / 400n;
}

function countedDayNumber(year, month, day) {
  const m = toBig(month);
  let offset = MONTH_OFFSETS[Number(m) - 1];
  if (m > 2n && isLeapYear(year)) offset += 1n;
  return daysBeforeYear(year) + offset + (toBig(day) - 1n);
}

function expectLiteral(table) {
  for (const [text, expected] of Object.entries(table)) {
    assert.equal(parseReportDate(text), expected, text);
    assert.equal(referenceParse(text), expected, `reference disagrees for ${text}`);
  }
}

function expectSameAsReference(text) {
  assert.equal(parseReportDate(text), referenceParse(text), text);
}

test('parseReportDate is an additive named export', () => {
  assert.equal(typeof parseReportDate, 'function');
  assert.equal(math.add(-2, 3), 1);
});

test('reference oracle reproduces independent calendar facts', () => {
  assert.equal(epochDay(1970, 1, 1), 0n);
  assert.equal(epochDay(2000, 1, 1) - epochDay(1970, 1, 1), 10957n); // 30*365 + 7 leap days
  assert.equal(epochDay(1, 1, 1), -719162n); // 1969*365 + 477 leap days

  assert.equal(isoWeekday(epochDay(1, 1, 1)), 1n); // 0001-01-01 is a Monday
  assert.equal(isoWeekday(epochDay(1970, 1, 1)), 4n); // 1970-01-01 is a Thursday

  assert.equal(isLeapYear(1), false);
  assert.equal(isLeapYear(4), true);
  assert.equal(isLeapYear(100), false);
  assert.equal(isLeapYear(400), true);
  assert.equal(isLeapYear(1900), false);
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(9999), false);
  assert.equal(daysInYear(1900), 365n);
  assert.equal(daysInYear(2000), 366n);
  assert.equal(daysInMonth(1900, 2), 28n);
  assert.equal(daysInMonth(2000, 2), 29n);

  // explicit boundary facts required by the issue
  assert.equal(referenceParse('1900-060'), '1900-03-01');
  assert.equal(referenceParse('0004-060'), '0004-02-29');
  assert.equal(referenceParse('0001-W01-1'), '0001-01-01');
  assert.equal(referenceParse('2000-060'), '2000-02-29');
  assert.equal(referenceParse('1900-366'), null);
  assert.equal(referenceParse('0004-365'), '0004-12-30');
  assert.equal(referenceParse('0004-366'), '0004-12-31');
  assert.equal(referenceParse('1900-365'), '1900-12-31');
  assert.equal(referenceParse('0100-W01-1'), '0100-01-04');
  assert.equal(referenceParse('0400-W01-1'), '0400-01-03');
  assert.equal(referenceParse('0001-W09-3'), '0001-02-28');

  // ordinal dates are the first day of the year plus ordinal - 1 days
  assert.equal(epochDay(1900, 1, 1) + 59n, epochDay(1900, 3, 1));
  assert.equal(epochDay(2000, 1, 1) + 59n, epochDay(2000, 2, 29));
  assert.equal(epochDay(4, 1, 1) + 59n, epochDay(4, 2, 29));
  assert.equal(epochDay(1900, 1, 1) + 364n, epochDay(1900, 12, 31));
  assert.equal(epochDay(4, 1, 1) + 364n, epochDay(4, 12, 30));
  assert.equal(epochDay(4, 1, 1) + 365n, epochDay(4, 12, 31));

  // week 1 is the week containing Jan 4
  assert.equal(week1Monday(1), epochDay(1, 1, 1));
  assert.equal(week1Monday(100), epochDay(100, 1, 4));
  assert.equal(week1Monday(400), epochDay(400, 1, 3));
  assert.equal(isoWeekday(week1Monday(2015)), 1n);
  assert.equal(weeksInWeekYear(1), 52n);
  assert.equal(weeksInWeekYear(4), 53n);
  assert.equal(weeksInWeekYear(2015), 53n);
  assert.equal(weeksInWeekYear(2021), 52n);
});

test('UTC oracle matches an independent BigInt day count over the full range', () => {
  const anchor = epochDay(1, 1, 1);
  assert.equal(anchor, -719162n);
  assert.equal(countedDayNumber(1970, 1, 1), 719162n);
  assert.equal(epochDay(1970, 1, 1) - anchor, countedDayNumber(1970, 1, 1));
  for (let year = 1; year <= 9999; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      const label = `${pad(year, 4)}-${pad(month, 2)}-01`;
      assert.equal(epochDay(year, month, 1) - anchor, countedDayNumber(year, month, 1), label);
    }
  }
});

test('week reference below year 100 agrees with the 0001-01-01 Monday anchor', () => {
  for (let year = 1; year < 100; year += 1) {
    const jan4 = epochDay(year, 1, 4);
    const countedWeekday = mod(countedDayNumber(year, 1, 4), 7n) + 1n; // anchor day 0 is Monday
    assert.equal(isoWeekday(jan4), countedWeekday, `weekday of ${pad(year, 4)}-01-04`);
    const monday = week1Monday(year);
    assert.equal(isoWeekday(monday), 1n);
    assert.equal(monday - jan4, -(countedWeekday - 1n));
    assert.ok(monday <= jan4 && jan4 <= monday + 6n);
  }
  assert.equal(referenceParse('0001-W01-1'), '0001-01-01');
  assert.equal(referenceParse('0001-W01-7'), '0001-01-07');
  assert.equal(referenceParse('0001-W52-1'), '0001-12-24');
  assert.equal(referenceParse('0099-W53-7'), '0100-01-03');
});

test('calendar dates: leap centuries and impossible dates', () => {
  expectLiteral({
    '0001-01-01': '0001-01-01',
    '0004-02-29': '0004-02-29',
    '0100-02-29': null,
    '0400-02-29': '0400-02-29',
    '1900-02-29': null,
    '2000-02-29': '2000-02-29',
    '2020-02-29': '2020-02-29',
    '2019-02-29': null,
    '2000-04-31': null,
    '2020-12-32': null,
    '2024-13-01': null,
    '2024-00-10': null,
    '2024-01-00': null,
    '9999-12-31': '9999-12-31',
    '0000-01-01': null,
    '2024-2-29': null,
  });
});

test('ordinal dates distinguish day 365 from day 366', () => {
  expectLiteral({
    '0001-001': '0001-01-01',
    '0001-365': '0001-12-31',
    '0001-366': null,
    '0004-060': '0004-02-29',
    '0004-365': '0004-12-30',
    '0004-366': '0004-12-31',
    '0004-367': null,
    '0100-060': '0100-03-01',
    '0400-060': '0400-02-29',
    '1900-060': '1900-03-01',
    '1900-365': '1900-12-31',
    '1900-366': null,
    '2000-060': '2000-02-29',
    '2000-365': '2000-12-30',
    '2000-366': '2000-12-31',
    '2020-060': '2020-02-29',
    '9999-365': '9999-12-31',
    '9999-366': null,
    '2001-000': null,
  });
});

test('ISO week dates: week 53 validity and week-year transitions', () => {
  expectLiteral({
    '0001-W01-1': '0001-01-01',
    '0001-W01-7': '0001-01-07',
    '0001-W52-1': '0001-12-24',
    '0001-W52-7': '0001-12-30',
    '0001-W53-1': null,
    '0001-W53-7': null,
    '0004-W01-1': '0003-12-29',
    '0004-W01-4': '0004-01-01',
    '0004-W53-5': '0004-12-31',
    '0004-W53-7': '0005-01-02',
    '0099-W53-7': '0100-01-03',
    '0100-W01-1': '0100-01-04',
    '0400-W01-1': '0400-01-03',
    '1900-W01-1': '1900-01-01',
    '2015-W53-1': '2015-12-28',
    '2015-W53-7': '2016-01-03',
    '2016-W52-7': '2017-01-01',
    '2020-W53-1': '2020-12-28',
    '2020-W53-7': '2021-01-03',
    '2021-W52-7': '2022-01-02',
    '2021-W53-1': null,
    '9999-W52-1': '9999-12-27',
    '9999-W52-7': null,
    '9999-W53-1': null,
    '2020-W00-1': null,
    '2020-W54-1': null,
    '2000-W01-0': null,
    '2020-W01-8': null,
    '2021-W1-1': null,
  });
});

test('invalid inputs are rejected without coercion', () => {
  const values = [
    '0000-W52-1', '0000-001', '0000-01-01', '10000-001', '2001-000',
    '2020-w01-1', ' 2024-060', '2024-060 ', '2024-060\n', '2020-W01-1\r',
    '2024- 060', '2024 -060', '\t2024-060', '2000-02-29\u2028',
    '\uff12\uff10\uff12\uff14-060', '2024-060-', '2024--060', '2024/060',
    '2024-W01', 'W01-1', '2024', '',
    null, undefined, true, false, 2024060, 2024060n, ['2024-060'], {},
    () => '2024-060', Symbol('2024-060'),
  ];
  for (const value of values) {
    assert.equal(parseReportDate(value), null, String(value));
    assert.equal(referenceParse(value), null, `reference disagrees for ${String(value)}`);
  }
});

test('full-range leap and week boundaries agree with the reference', () => {
  const suffixes = ['-001', '-060', '-365', '-366', '-W01-1', '-W52-7', '-W53-1', '-02-29', '-12-31'];
  for (let year = 1; year <= 9999; year += 1) {
    const prefix = pad(year, 4);
    for (const suffix of suffixes) {
      expectSameAsReference(prefix + suffix);
    }
  }
});

test('every ordinal day of sample years matches the reference', () => {
  const years = [1, 4, 99, 100, 400, 1582, 1900, 1999, 2000, 2015, 2016, 2020, 2021, 9998, 9999];
  for (const year of years) {
    const first = epochDay(year, 1, 1);
    const total = Number(daysInYear(year));
    for (let ordinal = 1; ordinal <= total; ordinal += 1) {
      const text = `${pad(year, 4)}-${pad(ordinal, 3)}`;
      const dayNumber = first + toBig(ordinal - 1);
      const expected = formatDate(partsFromEpochDay(dayNumber));
      assert.equal(parseReportDate(text), expected, text);
      assert.equal(referenceParse(text), expected, `reference disagrees for ${text}`);
      const calendarText = expected;
      assert.equal(parseReportDate(calendarText), expected, calendarText);
    }
  }
});

test('every ISO week date of sample years matches the reference', () => {
  const years = [1, 4, 99, 100, 400, 1900, 1999, 2000, 2015, 2016, 2020, 2021, 9998, 9999];
  for (const year of years) {
    const prefix = pad(year, 4);
    for (let week = 1; week <= 53; week += 1) {
      for (let weekday = 1; weekday <= 7; weekday += 1) {
        expectSameAsReference(`${prefix}-W${pad(week, 2)}-${weekday}`);
      }
    }
  }
});
