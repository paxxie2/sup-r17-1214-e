import assert from 'node:assert/strict';
import test from 'node:test';
import * as math from '../src/math.mjs';

const pad = (value, size) => String(value).padStart(size, '0');
const weekDate = (year, week, day) => `${pad(year, 4)}-W${pad(week, 2)}-${day}`;

// Expectations were derived by hand from the ISO 8601 definition (week 1 is the
// week containing January 4; Monday = 1 ... Sunday = 7) over the proleptic
// Gregorian calendar. They are not produced by the implementation under test.
const reference = {
  // Week year 0001: January 4 is a Thursday, so week 1 starts on 0001-01-01.
  '0001-W01-1': '0001-01-01',
  '0001-W01-4': '0001-01-04',
  '0001-W01-7': '0001-01-07',
  '0001-W52-5': '0001-12-28',
  '0001-W52-7': '0001-12-30',
  '0001-W53-1': null,
  '0001-W53-7': null,
  // Week year 0002 begins in the previous Gregorian year.
  '0002-W01-1': '0001-12-31',
  '0002-W01-7': '0002-01-06',
  '0002-W53-1': null,
  // Leap year 0004 with a Thursday January 1: 53 weeks.
  '0004-W01-1': '0003-12-29',
  '0004-W01-4': '0004-01-01',
  '0004-W01-7': '0004-01-04',
  '0004-W53-1': '0004-12-27',
  '0004-W53-7': '0005-01-02',
  // Leap year 0020 starting on a Wednesday: 53 weeks, February 29 in week 9.
  '0020-W01-1': '0019-12-30',
  '0020-W01-6': '0020-01-04',
  '0020-W09-1': '0020-02-24',
  '0020-W09-2': '0020-02-25',
  '0020-W09-6': '0020-02-29',
  '0020-W53-1': '0020-12-28',
  '0020-W53-7': '0021-01-03',
  // Leap year 0052 starting on a Monday still has only 52 weeks.
  '0052-W01-1': '0052-01-01',
  '0052-W53-1': null,
  // Century years that are not leap years.
  '0100-W01-1': '0100-01-04',
  '0100-W09-2': '0100-03-02',
  '0100-W53-1': null,
  '0300-W01-1': '0300-01-01',
  '0300-W09-2': '0300-02-27',
  '0300-W53-1': null,
  // Century year 0400 is a leap year; February 29 is 0400-W09-2.
  '0400-W01-1': '0400-01-03',
  '0400-W09-2': '0400-02-29',
  '0400-W09-4': '0400-03-02',
  '0400-W53-1': null,
  '1582-W01-1': '1582-01-04',
  '1582-W52-7': '1583-01-02',
  '1582-W53-1': null,
  '1900-W01-1': '1900-01-01',
  '1900-W09-2': '1900-02-27',
  '1900-W53-1': null,
  '1999-W01-1': '1999-01-04',
  '1999-W52-7': '2000-01-02',
  '1999-W53-1': null,
  // Century year 2000 is a leap year.
  '2000-W01-1': '2000-01-03',
  '2000-W09-2': '2000-02-29',
  '2000-W53-1': null,
  '2004-W53-1': '2004-12-27',
  '2004-W53-7': '2005-01-02',
  '2009-W53-1': '2009-12-28',
  '2009-W53-7': '2010-01-03',
  '2015-W53-1': '2015-12-28',
  '2015-W53-7': '2016-01-03',
  '2020-W01-1': '2019-12-30',
  '2020-W53-1': '2020-12-28',
  '2020-W53-7': '2021-01-03',
  '2021-W01-1': '2021-01-04',
  '2021-W52-7': '2022-01-02',
  '2021-W53-1': null,
  // 2024 starts on a Monday: only 52 weeks.
  '2024-W01-1': '2024-01-01',
  '2024-W01-4': '2024-01-04',
  '2024-W52-7': '2024-12-29',
  '2024-W53-1': null,
  // 2026 starts on a Thursday: 53 weeks.
  '2026-W01-1': '2025-12-29',
  '2026-W01-4': '2026-01-01',
  '2026-W52-7': '2026-12-27',
  '2026-W53-1': '2026-12-28',
  '2026-W53-7': '2027-01-03',
  '2100-W01-1': '2100-01-04',
  '2100-W53-1': null,
  // Upper boundary of the supported range.
  '9998-W53-1': '9998-12-28',
  '9998-W53-7': '9999-01-03',
  '9999-W01-1': '9999-01-04',
  '9999-W52-5': '9999-12-31',
  '9999-W52-6': null,
  '9999-W52-7': null,
  '9999-W53-1': null
};

const toUtc = (year, month, day) => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
};

const splitDate = (text) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  assert.ok(match, `expected YYYY-MM-DD, received ${String(text)}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
};

test('module keeps add and exposes parseWeekDate', () => {
  assert.equal(typeof math.add, 'function');
  assert.equal(math.add(1, 2), 3);
  assert.equal(math.add(-3, 2), -1);
  assert.equal(typeof math.parseWeekDate, 'function');
});

test('resolves ISO week dates to proleptic Gregorian dates', () => {
  for (const [key, want] of Object.entries(reference)) {
    assert.equal(math.parseWeekDate(key), want, key);
  }
});

test('rejects week 53 in 52-week years', () => {
  const years = [1, 2, 52, 100, 300, 400, 1582, 1900, 1999, 2000, 2021, 2024, 2100, 9999];
  for (const year of years) {
    for (let day = 1; day <= 7; day += 1) {
      const key = weekDate(year, 53, day);
      assert.equal(math.parseWeekDate(key), null, key);
    }
  }
});

test('accepts all seven days of week 53 in 53-week years', () => {
  const years = [4, 20, 2004, 2009, 2015, 2020, 2026, 9998];
  for (const year of years) {
    for (let day = 1; day <= 7; day += 1) {
      const key = weekDate(year, 53, day);
      const got = math.parseWeekDate(key);
      assert.match(got, /^\d{4}-\d{2}-\d{2}$/, key);
    }
  }
});

test('returns null for Gregorian results outside 0001..9999', () => {
  for (const key of ['9999-W52-6', '9999-W52-7', '9999-W53-1', '9999-W53-7']) {
    assert.equal(math.parseWeekDate(key), null, key);
  }
  assert.equal(math.parseWeekDate('9999-W52-5'), '9999-12-31');
  assert.equal(math.parseWeekDate('9998-W53-7'), '9999-01-03');
  assert.equal(math.parseWeekDate('0001-W01-1'), '0001-01-01');
});

test('returns null for malformed and non-string input', () => {
  const invalidStrings = [
    '',
    ' ',
    '2024-W01',
    '2024-W01-1 ',
    ' 2024-W01-1',
    '2024-W01-1\n',
    '2024-w01-1',
    '2024-W1-1',
    '2024-W001-1',
    '2024-W01-11',
    '2024/W01/1',
    '2024W01-1',
    '24-W01-1',
    '12024-W01-1',
    '2024-W01-0',
    '2024-W01-8',
    '2024-W01-+1',
    '2024-W00-1',
    '2024-W53-1',
    '2024-W54-1',
    '0000-W01-1',
    '0000-W52-1',
    '0000-W53-1',
    'abcd-W01-1',
    '2024-Wxx-1',
    '2024-W01-x',
    '\uFF12\uFF10\uFF12\uFF14-W01-1',
    '2024-W01-\uFF11'
  ];
  for (const value of invalidStrings) {
    assert.equal(math.parseWeekDate(value), null, JSON.stringify(value));
  }

  const nonStrings = [
    null,
    undefined,
    0,
    42,
    20240101,
    true,
    false,
    {},
    [],
    ['2024-W01-1'],
    new String('2024-W01-1'),
    Symbol('2024-W01-1'),
    () => '2024-W01-1',
    20240101n
  ];
  for (const value of nonStrings) {
    assert.equal(math.parseWeekDate(value), null, `non-string (${typeof value})`);
  }
});

test('results do not depend on the ambient time zone', () => {
  const previous = process.env.TZ;
  const zones = [
    'UTC',
    'Pacific/Apia',
    'Pacific/Kiritimati',
    'America/New_York',
    'Asia/Kathmandu',
    'Australia/Lord_Howe'
  ];
  try {
    for (const tz of zones) {
      process.env.TZ = tz;
      for (const [key, want] of Object.entries(reference)) {
        assert.equal(math.parseWeekDate(key), want, `${key} in ${tz}`);
      }
      assert.equal(math.parseWeekDate('2024-W01-1'), '2024-01-01', `monday in ${tz}`);
      assert.equal(math.parseWeekDate('2024-W53-1'), null, `week 53 in ${tz}`);
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('week dates form contiguous Monday-to-Sunday weeks containing January 4', () => {
  const years = [
    1, 2, 4, 20, 52, 100, 300, 400, 1582, 1900, 1999, 2000, 2004, 2009, 2015,
    2020, 2021, 2024, 2026, 2100, 9998
  ];
  for (const year of years) {
    let previous = null;
    let week53Missing = null;
    const weekOne = new Set();
    for (let week = 1; week <= 53; week += 1) {
      for (let day = 1; day <= 7; day += 1) {
        const key = weekDate(year, week, day);
        const got = math.parseWeekDate(key);
        if (week === 53) {
          if (week53Missing === null) week53Missing = got === null;
          assert.equal(got === null, week53Missing, `${key} must match the rest of week 53`);
          if (got === null) continue;
        } else {
          assert.equal(typeof got, 'string', key);
        }

        const [gy, gm, gd] = splitDate(got);
        const utc = toUtc(gy, gm, gd);
        if (previous !== null) {
          assert.equal(utc.getTime(), previous + 86400000, `${key} must follow the previous week date`);
        }
        previous = utc.getTime();
        if (day === 1) assert.equal(utc.getUTCDay(), 1, `${key} must be a Monday`);
        if (day === 7) assert.equal(utc.getUTCDay(), 0, `${key} must be a Sunday`);
        if (week === 1) weekOne.add(got);
      }
    }
    const january4 = `${pad(year, 4)}-01-04`;
    assert.ok(weekOne.has(january4), `week 1 of ${pad(year, 4)} must contain ${january4}`);
  }
});
