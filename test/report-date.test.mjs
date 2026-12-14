import assert from 'node:assert/strict';
import test from 'node:test';
import { add, parseReportDate } from '../src/math.mjs';

// ---------------------------------------------------------------------------
// Independent UTC-based proleptic Gregorian oracle.
//
// Day numbers are exact BigInt counts of UTC days since 1970-01-01, so large
// numeric expectations never depend on floating point rounding. Years below
// 100 are built with setUTCFullYear, which avoids the legacy two-digit year
// offset entirely. This oracle never calls parseReportDate.
// ---------------------------------------------------------------------------

const MS_PER_DAY = 86400000n;

const floorDiv = (a, b) => {
  const quotient = a / b;
  return a % b !== 0n && (a < 0n) !== (b < 0n) ? quotient - 1n : quotient;
};

const mod = (a, b) => a - b * floorDiv(a, b);

const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const daysInMonth = (year, month) => (month === 2 && isLeapYear(year) ? 29 : MONTH_LENGTHS[month - 1]);

const daysInYear = (year) => (isLeapYear(year) ? 366 : 365);

const utcDayNumber = (year, month, day) => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return floorDiv(BigInt(date.getTime()), MS_PER_DAY);
};

const utcFromDayNumber = (dayNumber) => {
  const date = new Date(Number(dayNumber) * Number(MS_PER_DAY));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};

// 0 = Monday ... 6 = Sunday. Day number 0 (1970-01-01) was a Thursday.
const weekdayIndex = (dayNumber) => Number(mod(dayNumber + 3n, 7n));

const pad = (value, width) => String(value).padStart(width, '0');

const formatDate = ({ year, month, day }) => `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;

const inSupportedRange = (year) => year >= 1 && year <= 9999;

const referenceCalendar = (year, month, day) => {
  if (!inSupportedRange(year)) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  const resolved = utcFromDayNumber(utcDayNumber(year, month, day));
  return inSupportedRange(resolved.year) ? formatDate(resolved) : null;
};

// First day of the year plus (ordinal - 1) days.
const referenceOrdinal = (year, ordinal) => {
  if (!inSupportedRange(year)) return null;
  if (ordinal < 1 || ordinal > daysInYear(year)) return null;
  const resolved = utcFromDayNumber(utcDayNumber(year, 1, 1) + BigInt(ordinal - 1));
  return inSupportedRange(resolved.year) ? formatDate(resolved) : null;
};

const weeksInWeekYear = (year) => {
  const january1 = weekdayIndex(utcDayNumber(year, 1, 1));
  return january1 === 3 || (january1 === 2 && isLeapYear(year)) ? 53 : 52;
};

// Week 1 is the week containing January 4; Monday of that week anchors the year.
const referenceWeek = (year, week, weekday) => {
  if (!inSupportedRange(year)) return null;
  if (week < 1 || week > weeksInWeekYear(year)) return null;
  if (weekday < 1 || weekday > 7) return null;
  const january4 = utcDayNumber(year, 1, 4);
  const week1Monday = january4 - BigInt(weekdayIndex(january4));
  const resolved = utcFromDayNumber(week1Monday + BigInt(7 * (week - 1) + (weekday - 1)));
  return inSupportedRange(resolved.year) ? formatDate(resolved) : null;
};

// Independent inverse of the week mapping, used only to cross-check the oracle.
const isoWeekOf = (year, month, day) => {
  const dayNumber = utcDayNumber(year, month, day);
  const thursday = dayNumber + BigInt(3 - weekdayIndex(dayNumber));
  const weekYear = utcFromDayNumber(thursday).year;
  const week = Number(floorDiv(thursday - utcDayNumber(weekYear, 1, 1), 7n)) + 1;
  return { weekYear, week, weekday: weekdayIndex(dayNumber) + 1 };
};

const calendarText = (year, month, day) => `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
const ordinalText = (year, ordinal) => `${pad(year, 4)}-${pad(ordinal, 3)}`;
const weekText = (year, week, weekday) => `${pad(year, 4)}-W${pad(week, 2)}-${weekday}`;

const describeValue = (value) => {
  try {
    return typeof value === 'string' ? JSON.stringify(value) : `${typeof value} ${String(value)}`;
  } catch {
    return Object.prototype.toString.call(value);
  }
};

const expectAll = (label, cases) => {
  const failures = [];
  for (const [text, expected] of cases) {
    let actual;
    try {
      actual = parseReportDate(text);
    } catch (error) {
      failures.push(`${label}: ${describeValue(text)} threw ${error && error.message}`);
      if (failures.length >= 10) break;
      continue;
    }
    if (actual !== expected) {
      failures.push(`${label}: ${describeValue(text)} expected ${describeValue(expected)} but got ${describeValue(actual)}`);
      if (failures.length >= 10) break;
    }
  }
  assert.deepEqual(failures, []);
};

const SELECTED_YEARS = [1, 2, 4, 99, 100, 400, 1582, 1900, 1999, 2000, 2015, 2016, 2020, 2021, 2100, 2400, 9998, 9999];
const BOUNDARY_YEARS = [1, 4, 1900, 2000, 9999];

function* calendarCasesForYear(year) {
  const valid = [[1, 1], [2, 28], [2, 29], [3, 1], [12, 31]];
  for (const [month, day] of valid) {
    yield [calendarText(year, month, day), referenceCalendar(year, month, day)];
  }
  const invalid = [[0, 1], [13, 1], [1, 0], [1, 32], [2, 30], [4, 31]];
  for (const [month, day] of invalid) {
    yield [calendarText(year, month, day), referenceCalendar(year, month, day)];
  }
}

function* calendarGridForYear(year) {
  for (let month = 1; month <= 12; month += 1) {
    for (let day = 1; day <= 31; day += 1) {
      yield [calendarText(year, month, day), referenceCalendar(year, month, day)];
    }
  }
}

function* ordinalCasesForYear(year) {
  for (const ordinal of [0, 1, 2, 31, 59, 60, 61, 364, 365, 366, 367]) {
    yield [ordinalText(year, ordinal), referenceOrdinal(year, ordinal)];
  }
}

function* ordinalSweepForYear(year) {
  for (let ordinal = 0; ordinal <= 367; ordinal += 1) {
    yield [ordinalText(year, ordinal), referenceOrdinal(year, ordinal)];
  }
}

function* weekSweepForYear(year) {
  for (let week = 0; week <= 54; week += 1) {
    for (let weekday = 0; weekday <= 8; weekday += 1) {
      yield [weekText(year, week, weekday), referenceWeek(year, week, weekday)];
    }
  }
}

const checkWeekCase = (year, week, weekday, failures) => {
  const text = weekText(year, week, weekday);
  const expected = referenceWeek(year, week, weekday);
  let actual;
  try {
    actual = parseReportDate(text);
  } catch (error) {
    failures.push(`${text} threw ${error && error.message}`);
    return;
  }
  if (actual !== expected) {
    failures.push(`${text} expected ${describeValue(expected)} but got ${describeValue(actual)}`);
    return;
  }
  if (expected === null) return;
  const [resolvedYear, resolvedMonth, resolvedDay] = expected.split('-').map(Number);
  const iso = isoWeekOf(resolvedYear, resolvedMonth, resolvedDay);
  if (iso.weekYear !== year || iso.week !== week || iso.weekday !== weekday) {
    failures.push(`${text} resolved to ${expected} whose ISO week is ${JSON.stringify(iso)}`);
  }
};

test('oracle is validated against calendar facts before expectations are derived', () => {
  assert.equal(typeof parseReportDate, 'function');
  assert.equal(add(-2, 3), 1);

  // Epoch and weekday facts.
  assert.equal(utcDayNumber(1970, 1, 1), 0n);
  assert.equal(weekdayIndex(utcDayNumber(1, 1, 1)), 0, '0001-01-01 is a Monday');
  assert.equal(weekdayIndex(utcDayNumber(1900, 1, 1)), 0, '1900-01-01 is a Monday');
  assert.equal(weekdayIndex(utcDayNumber(2000, 1, 1)), 5, '2000-01-01 is a Saturday');
  assert.equal(weekdayIndex(utcDayNumber(2020, 1, 1)), 2, '2020-01-01 is a Wednesday');

  // Day-count facts.
  assert.equal(utcDayNumber(2000, 1, 1) - utcDayNumber(1999, 1, 1), 365n);
  assert.equal(utcDayNumber(2000, 2, 29) - utcDayNumber(2000, 2, 28), 1n);
  assert.equal(utcDayNumber(2000, 3, 1) - utcDayNumber(2000, 2, 29), 1n);
  assert.equal(utcDayNumber(1900, 3, 1) - utcDayNumber(1900, 2, 28), 1n);
  assert.equal(utcDayNumber(4, 1, 1) - utcDayNumber(1, 1, 1), 1095n);

  // Reference outputs, including the required explicit boundary facts.
  assert.equal(referenceCalendar(1, 1, 1), '0001-01-01');
  assert.equal(referenceWeek(1, 1, 1), '0001-01-01');
  assert.equal(referenceWeek(1, 52, 1), '0001-12-24');
  assert.equal(referenceWeek(2, 1, 1), '0001-12-31');
  assert.equal(referenceOrdinal(4, 60), '0004-02-29');
  assert.equal(referenceOrdinal(1900, 60), '1900-03-01');
  assert.equal(referenceOrdinal(2000, 60), '2000-02-29');
  assert.equal(referenceOrdinal(4, 365), '0004-12-30');
  assert.equal(referenceOrdinal(4, 366), '0004-12-31');
  assert.equal(referenceOrdinal(1900, 365), '1900-12-31');
  assert.equal(referenceOrdinal(1900, 366), null);
  assert.equal(referenceCalendar(1900, 2, 29), null);
  assert.equal(referenceWeek(9999, 52, 1), '9999-12-27');
  assert.equal(referenceWeek(9999, 52, 7), null);
  assert.equal(referenceWeek(9999, 53, 1), null);
  assert.equal(weeksInWeekYear(2015), 53);
  assert.equal(weeksInWeekYear(2016), 52);
  assert.equal(weeksInWeekYear(2020), 53);
  assert.equal(weeksInWeekYear(9999), 52);
  assert.deepEqual(isoWeekOf(1, 1, 1), { weekYear: 1, week: 1, weekday: 1 });
});

test('literal regression anchors hold', () => {
  assert.equal(parseReportDate('0001-W01-1'), '0001-01-01');
  assert.equal(parseReportDate('0001-01-01'), '0001-01-01');
  assert.equal(parseReportDate('0001-001'), '0001-01-01');
  assert.equal(parseReportDate('0004-060'), '0004-02-29');
  assert.equal(parseReportDate('1900-060'), '1900-03-01');
  assert.equal(parseReportDate('2000-060'), '2000-02-29');
  assert.equal(parseReportDate('0004-365'), '0004-12-30');
  assert.equal(parseReportDate('0004-366'), '0004-12-31');
  assert.equal(parseReportDate('1900-365'), '1900-12-31');
  assert.equal(parseReportDate('1900-366'), null);
  assert.equal(parseReportDate('1900-02-29'), null);
  assert.equal(parseReportDate('2000-02-29'), '2000-02-29');
});

test('week reference below year 100 round-trips against the 0001-01-01 Monday anchor', () => {
  const failures = [];
  outer: for (let year = 1; year <= 120; year += 1) {
    for (let week = 1; week <= weeksInWeekYear(year); week += 1) {
      for (let weekday = 1; weekday <= 7; weekday += 1) {
        checkWeekCase(year, week, weekday, failures);
        if (failures.length >= 10) break outer;
      }
    }
  }
  assert.deepEqual(failures, []);
  assert.equal(weekdayIndex(utcDayNumber(1, 1, 1)), 0);
  assert.equal(parseReportDate('0001-W01-1'), '0001-01-01');
});

test('calendar dates resolve for every supported year', () => {
  expectAll('calendar', (function* () {
    for (let year = 1; year <= 9999; year += 1) yield* calendarCasesForYear(year);
  })());
});

test('calendar day grid resolves for boundary and transition years', () => {
  for (const year of SELECTED_YEARS) {
    expectAll(`calendar grid ${pad(year, 4)}`, calendarGridForYear(year));
  }
});

test('ordinal dates resolve for every supported year', () => {
  expectAll('ordinal', (function* () {
    for (let year = 1; year <= 9999; year += 1) yield* ordinalCasesForYear(year);
  })());
});

test('ordinal sweep resolves for boundary and transition years', () => {
  for (const year of SELECTED_YEARS) {
    expectAll(`ordinal sweep ${pad(year, 4)}`, ordinalSweepForYear(year));
  }
});

test('week boundaries resolve and round-trip for every supported year', () => {
  const failures = [];
  outer: for (let year = 1; year <= 9999; year += 1) {
    for (const week of [0, 1, 52, 53]) {
      for (const weekday of [0, 1, 7, 8]) {
        checkWeekCase(year, week, weekday, failures);
        if (failures.length >= 10) break outer;
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('week sweep resolves and round-trips for boundary and transition years', () => {
  const failures = [];
  outer: for (const year of SELECTED_YEARS) {
    for (let week = 0; week <= 54; week += 1) {
      for (let weekday = 0; weekday <= 8; weekday += 1) {
        checkWeekCase(year, week, weekday, failures);
        if (failures.length >= 10) break outer;
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('boundary years 0001, 0004, 1900, 2000 and 9999 resolve as expected', () => {
  for (const year of BOUNDARY_YEARS) {
    expectAll(`boundary ${pad(year, 4)}`, (function* () {
      yield* calendarGridForYear(year);
      yield* ordinalSweepForYear(year);
      yield* weekSweepForYear(year);
    })());
  }

  // Independently derived boundary expectations, cross-checked against the oracle.
  assert.equal(referenceOrdinal(1, 365), '0001-12-31');
  assert.equal(referenceOrdinal(1, 366), null);
  assert.equal(referenceOrdinal(9999, 365), '9999-12-31');
  assert.equal(referenceOrdinal(9999, 366), null);
  assert.equal(referenceWeek(9999, 52, 1), '9999-12-27');
  assert.equal(referenceWeek(9999, 52, 7), null);

  assert.equal(parseReportDate('0001-365'), '0001-12-31');
  assert.equal(parseReportDate('0001-366'), null);
  assert.equal(parseReportDate('0004-366'), '0004-12-31');
  assert.equal(parseReportDate('1900-366'), null);
  assert.equal(parseReportDate('2000-366'), '2000-12-31');
  assert.equal(parseReportDate('9999-365'), '9999-12-31');
  assert.equal(parseReportDate('9999-366'), null);
  assert.equal(parseReportDate('9999-W52-1'), '9999-12-27');
  assert.equal(parseReportDate('9999-W52-7'), null);
});

test('calendar, ordinal and week forms agree for the same instant', () => {
  const failures = [];
  for (const year of SELECTED_YEARS) {
    for (const [month, day] of [[1, 1], [2, 28], [3, 1], [6, 15], [12, 31]]) {
      const expected = referenceCalendar(year, month, day);
      if (expected === null) continue;
      const dayNumber = utcDayNumber(year, month, day);
      const ordinal = Number(dayNumber - utcDayNumber(year, 1, 1)) + 1;
      const iso = isoWeekOf(year, month, day);

      const texts = [calendarText(year, month, day)];
      if (ordinal >= 1 && ordinal <= daysInYear(year)) texts.push(ordinalText(year, ordinal));
      if (inSupportedRange(iso.weekYear) && iso.week >= 1 && iso.week <= 53 && iso.weekday >= 1 && iso.weekday <= 7) {
        texts.push(weekText(iso.weekYear, iso.week, iso.weekday));
      }

      for (const text of texts) {
        let actual;
        try {
          actual = parseReportDate(text);
        } catch (error) {
          failures.push(`${text} threw ${error && error.message}`);
          continue;
        }
        if (actual !== expected) {
          failures.push(`${text} expected ${expected} but got ${describeValue(actual)}`);
        }
      }
      if (failures.length >= 10) break;
    }
    if (failures.length >= 10) break;
  }
  assert.deepEqual(failures, []);
});

const INVALID_INPUTS = [
  '',
  '0000-W52-1',
  '0000-001',
  '0000-01-01',
  '2001-000',
  '0004-367',
  '2019-02-29',
  '1900-02-29',
  '2020-12-32',
  '2000-04-31',
  '2020-W00-1',
  '2000-W01-0',
  '2020-W01-8',
  '2020-w01-1',
  '2021-W1-1',
  '2024-2-29',
  '2024-6-01',
  '2024-06-1',
  '2024-0600',
  '2024-06-001',
  '2024-06O',
  '2024/06/01',
  '2024_060',
  '2024-060 ',
  ' 2024-060',
  '2024-060\n',
  '2020-W01-1\r',
  '\t2024-060',
  '2024-060\u0000',
  '2000-02-29\u2028',
  '\uff12\uff10\uff12\uff14-060',
  '10000-001',
  'x2024-060',
  '2024-W01-11',
  '2024-W001-1',
  '2024-W01',
  '2024-',
  '-',
  '----',
  '+024-060',
  '2024-+60',
  null,
  undefined,
  true,
  false,
  0,
  2024060,
  NaN,
  2024060n,
  ['2024-060'],
  {},
  { toString: () => '2024-060' },
  new String('2024-060'),
  () => '2024-060',
  Symbol('2024-060'),
];

test('invalid inputs are rejected with null and never throw', () => {
  expectAll('invalid', INVALID_INPUTS.map((value) => [value, null]));
});
