import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as math from '../src/math.mjs';

const parse = (value) => math.parseReportDate(value);
const pad = (value, width) => String(value).padStart(width, '0');
const label = (value) => {
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'string') return JSON.stringify(value);
  return String(value);
};

/* ------------------------------------------------------------------ *
 * Independent exact reference.
 *
 * Proleptic Gregorian day numbers kept as BigInt (days since
 * 1970-01-01), built with the civil <-> days algorithms. All arithmetic
 * stays BigInt, and the reference never calls the implementation.
 * A second, year-safe UTC reference cross-checks it (including years
 * below 100, which Date.UTC would remap to 19xx).
 * ------------------------------------------------------------------ */

const floorDiv = (a, b) => {
  let q = a / b;
  if (q * b !== a && (a < 0n) !== (b < 0n)) q -= 1n;
  return q;
};

const isLeap = (y) => y % 4n === 0n && (y % 100n !== 0n || y % 400n === 0n);

const MONTH_DAYS = [31n, 28n, 31n, 30n, 31n, 30n, 31n, 31n, 30n, 31n, 30n, 31n];
const daysInMonth = (y, m) => (m === 2n && isLeap(y) ? 29n : MONTH_DAYS[Number(m) - 1]);

const daysFromCivil = (y, m, d) => {
  const year = m <= 2n ? y - 1n : y;
  const era = floorDiv(year, 400n);
  const yoe = year - era * 400n;
  const doy = (153n * (m + (m > 2n ? -3n : 9n)) + 2n) / 5n + d - 1n;
  const doe = yoe * 365n + yoe / 4n - yoe / 100n + doy;
  return era * 146097n + doe - 719468n;
};

const civilFromDays = (z) => {
  const shifted = z + 719468n;
  const era = floorDiv(shifted, 146097n);
  const doe = shifted - era * 146097n;
  const yoe = (doe - doe / 1460n + doe / 36524n - doe / 146096n) / 365n;
  const y = yoe + era * 400n;
  const doy = doe - (365n * yoe + yoe / 4n - yoe / 100n);
  const mp = (5n * doy + 2n) / 153n;
  const d = doy - (153n * mp + 2n) / 5n + 1n;
  const m = mp + (mp < 10n ? 3n : -9n);
  return [m <= 2n ? y + 1n : y, m, d];
};

// ISO weekday, Monday = 1 ... Sunday = 7 (1970-01-01 was a Thursday).
const isoWeekday = (z) => ((z + 3n) % 7n + 7n) % 7n + 1n;

// ISO week 1 is the week that contains January 4.
const week1Monday = (y) => {
  const jan4 = daysFromCivil(y, 1n, 4n);
  return jan4 - (isoWeekday(jan4) - 1n);
};

const weeksInWeekYear = (y) => (week1Monday(y + 1n) - week1Monday(y)) / 7n;

const isoWeekOf = (z) => {
  const weekday = isoWeekday(z);
  const [weekYear] = civilFromDays(z + (4n - weekday));
  return [weekYear, (z - week1Monday(weekYear)) / 7n + 1n, weekday];
};

const formatCivil = ([y, m, d]) => `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`;

const CALENDAR_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const ORDINAL_RE = /^([0-9]{4})-([0-9]{3})$/;
const WEEK_RE = /^([0-9]{4})-W([0-9]{2})-([0-9]{1})$/;

const referenceParse = (text) => {
  if (typeof text !== 'string') return null;

  const calendar = CALENDAR_RE.exec(text);
  const ordinal = calendar ? null : ORDINAL_RE.exec(text);
  const week = calendar || ordinal ? null : WEEK_RE.exec(text);

  let days = null;

  if (calendar) {
    const y = BigInt(calendar[1]);
    const m = BigInt(calendar[2]);
    const d = BigInt(calendar[3]);
    if (y < 1n || y > 9999n) return null;
    if (m < 1n || m > 12n) return null;
    if (d < 1n || d > daysInMonth(y, m)) return null;
    days = daysFromCivil(y, m, d);
  } else if (ordinal) {
    const y = BigInt(ordinal[1]);
    const n = BigInt(ordinal[2]);
    if (y < 1n || y > 9999n) return null;
    const max = isLeap(y) ? 366n : 365n;
    if (n < 1n || n > max) return null;
    days = daysFromCivil(y, 1n, 1n) + (n - 1n);
  } else if (week) {
    const y = BigInt(week[1]);
    const w = BigInt(week[2]);
    const d = BigInt(week[3]);
    if (y < 1n || y > 9999n) return null;
    if (d < 1n || d > 7n) return null;
    if (w < 1n || w > weeksInWeekYear(y)) return null;
    days = week1Monday(y) + (w - 1n) * 7n + (d - 1n);
  } else {
    return null;
  }

  const [ry, rm, rd] = civilFromDays(days);
  if (ry < 1n || ry > 9999n) return null;
  return formatCivil([ry, rm, rd]);
};

/* --- second, UTC-based reference (year-safe, no locale/local time) ----- */

const MS_PER_DAY = 86400000n;

const utcDate = (y, m, d) => {
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  date.setUTCHours(0, 0, 0, 0);
  return date;
};

const utcDayNumber = (y, m, d) => {
  const date = utcDate(y, m, d);
  assert.equal(date.getUTCFullYear(), y);
  assert.equal(date.getUTCMonth() + 1, m);
  assert.equal(date.getUTCDate(), d);
  assert.equal(date.getUTCHours(), 0);
  const ms = BigInt(date.getTime());
  assert.equal(ms % MS_PER_DAY, 0n);
  return ms / MS_PER_DAY;
};

const utcWeekday = (y, m, d) => BigInt((utcDate(y, m, d).getUTCDay() + 6) % 7 + 1);

/* --- fixtures ---------------------------------------------------------- */

const BOUNDARY_YEARS = ['0001', '0004', '1900', '2000', '9999'];

const LITERAL_EXPECTATIONS = [
  ['0001-W01-1', '0001-01-01'],
  ['0001-001', '0001-01-01'],
  ['0001-01-01', '0001-01-01'],
  ['0001-365', '0001-12-31'],
  ['0001-366', null],
  ['0001-02-29', null],
  ['0001-W52-7', '0001-12-30'],
  ['0001-W53-1', null],
  ['0002-W01-1', '0001-12-31'],
  ['0004-001', '0004-01-01'],
  ['0004-02-29', '0004-02-29'],
  ['0004-060', '0004-02-29'],
  ['0004-365', '0004-12-30'],
  ['0004-366', '0004-12-31'],
  ['1900-001', '1900-01-01'],
  ['1900-02-29', null],
  ['1900-059', '1900-02-28'],
  ['1900-060', '1900-03-01'],
  ['1900-365', '1900-12-31'],
  ['1900-366', null],
  ['2000-001', '2000-01-01'],
  ['2000-02-29', '2000-02-29'],
  ['2000-060', '2000-02-29'],
  ['2000-366', '2000-12-31'],
  ['2023-060', '2023-03-01'],
  ['2023-366', null],
  ['2024-060', '2024-02-29'],
  ['2024-366', '2024-12-31'],
  ['2015-W53-1', '2015-12-28'],
  ['2016-W52-7', '2017-01-01'],
  ['2021-W52-7', '2022-01-02'],
  ['9999-001', '9999-01-01'],
  ['9999-365', '9999-12-31'],
  ['9999-366', null],
  ['9999-12-31', '9999-12-31'],
  ['9999-W01-1', '9999-01-04'],
  ['9999-W52-7', null],
  ['9999-W53-1', null],
];

const INVALID_INPUTS = [
  '',
  ' ',
  '  ',
  '\t2024-01-01',
  ' 2024-01-01',
  '2024-01-01 ',
  '2024-01-01\n',
  '2024-01-01\r',
  '2024-01-01\r\n',
  '2024-01-01\n2024-01-01',
  '2024-060\n',
  '2024-060 ',
  '2024-060\u2028',
  '2024-060\u2029',
  '2024-060\u00a0',
  '2024-01-01\u200b',
  '2024-01-01\u0000',
  'x2024-01-01',
  '2024-01-01x',
  '2024-01-01T00:00:00Z',
  '2024/01/01',
  '2024.01.01',
  '2024--01-01',
  '2024-01--1',
  '2024-1-01',
  '2024-01-1',
  '24-01-01',
  '2024-01-011',
  '2024-01-01-',
  '+024-01-01',
  '2024-00',
  '2024-000',
  '2024-0000',
  '2024-367',
  '2024-0601',
  '2024-060-',
  '2024-w01-1',
  '2024-W1-1',
  '2024-W001-1',
  '2024-W01-01',
  '2024-W01-0',
  '2024-W01-8',
  '2024-W00-1',
  '2024-W54-1',
  '2024-W99-1',
  '2024-W01',
  '2024W01-1',
  'W01-1',
  '0000-01-01',
  '0000-001',
  '0000-W01-1',
  '2024-00-01',
  '2024-13-01',
  '2024-01-00',
  '2024-01-32',
  '2024-04-31',
  '2023-02-29',
  '1900-02-29',
  '2100-02-29',
  '0001-02-29',
  '9999-02-30',
  '２０２４-060',
  '2024-０１-01',
  null,
  undefined,
  2024060,
  20240101,
  0,
  true,
  false,
  [],
  ['2024-060'],
  {},
  { toString: () => '2024-060' },
  new String('2024-01-01'),
  Symbol('2024-01-01'),
  20240101n,
  () => '2024-01-01',
];

/* --- tests ------------------------------------------------------------ */

test('parseReportDate is exported and existing exports are preserved', () => {
  assert.equal(typeof math.parseReportDate, 'function');
  assert.equal(typeof math.add, 'function');
  assert.equal(math.add(-3, 2), -1);
});

test('reference self-checks against known calendar facts', () => {
  assert.equal(daysFromCivil(1970n, 1n, 1n), 0n);
  assert.equal(isoWeekday(daysFromCivil(1970n, 1n, 1n)), 4n); // 1970-01-01 was a Thursday
  assert.equal(isoWeekday(daysFromCivil(2000n, 1n, 1n)), 6n); // 2000-01-01 was a Saturday
  assert.equal(isoWeekday(daysFromCivil(1900n, 1n, 1n)), 1n); // 1900-01-01 was a Monday
  assert.equal(isoWeekday(daysFromCivil(1n, 1n, 1n)), 1n); // anchor: 0001-01-01 is a Monday
  assert.equal(civilFromDays(daysFromCivil(1n, 1n, 1n)).join('-'), '1-1-1');

  assert.equal(isLeap(1n), false);
  assert.equal(isLeap(4n), true);
  assert.equal(isLeap(1900n), false);
  assert.equal(isLeap(2000n), true);
  assert.equal(isLeap(9999n), false);
  assert.equal(daysInMonth(1900n, 2n), 28n);
  assert.equal(daysInMonth(2000n, 2n), 29n);

  // ordinal day = first day of the year + (ordinal - 1) days
  assert.equal(formatCivil(civilFromDays(daysFromCivil(1900n, 1n, 1n) + 59n)), '1900-03-01');
  assert.equal(formatCivil(civilFromDays(daysFromCivil(2000n, 1n, 1n) + 59n)), '2000-02-29');
  assert.equal(formatCivil(civilFromDays(daysFromCivil(1900n, 1n, 1n) + 364n)), '1900-12-31');
  assert.equal(formatCivil(civilFromDays(daysFromCivil(4n, 1n, 1n) + 364n)), '0004-12-30');
  assert.equal(formatCivil(civilFromDays(daysFromCivil(4n, 1n, 1n) + 365n)), '0004-12-31');

  for (let y = 1; y <= 9999; y++) {
    const Y = BigInt(y);
    const jan4 = daysFromCivil(Y, 1n, 4n);
    const monday = week1Monday(Y);
    assert.equal(isoWeekday(monday), 1n);
    assert.ok(monday <= jan4 && jan4 - monday <= 6n);
    const jan1 = isoWeekday(daysFromCivil(Y, 1n, 1n));
    const expectedWeeks = jan1 === 4n || (isLeap(Y) && jan1 === 3n) ? 53n : 52n;
    assert.equal(weeksInWeekYear(Y), expectedWeeks);
    for (let m = 1; m <= 12; m++) {
      const z = daysFromCivil(Y, BigInt(m), 1n);
      const [ry, rm, rd] = civilFromDays(z);
      assert.equal(`${ry}-${rm}-${rd}`, `${Y}-${m}-1`);
    }
  }
});

test('reference cross-check: year-safe UTC epoch days agree with the BigInt reference', () => {
  // Date.UTC remaps years below 100, which is exactly what the reference avoids.
  assert.equal(new Date(Date.UTC(1, 0, 1)).getUTCFullYear(), 1901);

  for (let y = 1; y <= 9999; y++) {
    const probes = [[1, 1], [2, 28], [3, 1], [12, 31]];
    if (isLeap(BigInt(y))) probes.push([2, 29]);
    for (const [m, d] of probes) {
      const z = daysFromCivil(BigInt(y), BigInt(m), BigInt(d));
      assert.equal(utcDayNumber(y, m, d), z, `${y}-${m}-${d}`);
      assert.equal(utcWeekday(y, m, d), isoWeekday(z), `weekday ${y}-${m}-${d}`);
    }
  }

  assert.equal(utcDayNumber(1, 1, 1), daysFromCivil(1n, 1n, 1n));
  assert.equal(utcWeekday(1, 1, 1), 1n);
  assert.equal(referenceParse('0001-W01-1'), '0001-01-01');
});

test('literal anchors agree with both the implementation and the reference', () => {
  for (const [input, expected] of LITERAL_EXPECTATIONS) {
    assert.equal(referenceParse(input), expected, `reference disagrees for ${input}`);
    assert.equal(parse(input), expected, input);
  }
});

test('boundary years: every calendar, ordinal and ISO week input matches the reference', () => {
  for (const y4 of BOUNDARY_YEARS) {
    const y = BigInt(y4);
    const maxOrdinal = isLeap(y) ? 366 : 365;
    const weeks = Number(weeksInWeekYear(y));

    for (let m = 1; m <= 12; m++) {
      const dim = Number(daysInMonth(y, BigInt(m)));
      for (let d = 1; d <= dim; d++) {
        const input = `${y4}-${pad(m, 2)}-${pad(d, 2)}`;
        const expected = referenceParse(input);
        assert.equal(expected, formatCivil(civilFromDays(daysFromCivil(y, BigInt(m), BigInt(d)))), input);
        assert.equal(parse(input), expected, input);
      }
      for (const d of [0, dim + 1, 32]) {
        const input = `${y4}-${pad(m, 2)}-${pad(d, 2)}`;
        assert.equal(referenceParse(input), null, input);
        assert.equal(parse(input), null, input);
      }
    }

    for (const input of [`${y4}-00-01`, `${y4}-13-01`, `${y4}-00-00`]) {
      assert.equal(referenceParse(input), null, input);
      assert.equal(parse(input), null, input);
    }

    for (let n = 1; n <= 366; n++) {
      const input = `${y4}-${pad(n, 3)}`;
      const expected = referenceParse(input);
      assert.equal(parse(input), expected, input);
      if (expected === null) {
        assert.ok(n > maxOrdinal, `${input} should only be rejected as ordinal overflow`);
      } else {
        const derived = formatCivil(civilFromDays(daysFromCivil(y, 1n, 1n) + BigInt(n - 1)));
        assert.equal(expected, derived, input);
      }
    }

    for (let w = 1; w <= 53; w++) {
      for (let d = 1; d <= 7; d++) {
        const input = `${y4}-W${pad(w, 2)}-${d}`;
        const expected = referenceParse(input);
        assert.equal(parse(input), expected, input);
        if (expected === null) {
          const z = week1Monday(y) + (BigInt(w) - 1n) * 7n + (BigInt(d) - 1n);
          const [ry] = civilFromDays(z);
          assert.ok(w > weeks || ry < 1n || ry > 9999n, `${input} should be rejected`);
        } else {
          const [oy, om, od] = expected.split('-').map((part) => BigInt(part));
          const [wy, ww, wd] = isoWeekOf(daysFromCivil(oy, om, od));
          assert.equal(`${wy}-${ww}-${wd}`, `${y}-${w}-${d}`, input);
        }
      }
    }

    for (const input of [`${y4}-W00-1`, `${y4}-W01-0`, `${y4}-W01-8`, `${y4}-W54-1`, `${y4}-W99-1`]) {
      assert.equal(referenceParse(input), null, input);
      assert.equal(parse(input), null, input);
    }
  }
});

test('ISO week-year transitions across the full range', () => {
  let week1InPreviousYear = 0;
  let lastWeekInNextYear = 0;

  for (let y = 1; y <= 9999; y++) {
    const Y = BigInt(y);
    const y4 = pad(y, 4);

    const monday = week1Monday(Y);
    const first = parse(`${y4}-W01-1`);
    assert.equal(first, formatCivil(civilFromDays(monday)), `${y4}-W01-1`);
    const [my] = civilFromDays(monday);
    if (my < Y) {
      week1InPreviousYear += 1;
      assert.equal(first.slice(0, 4), pad(y - 1, 4), `${y4}-W01-1`);
    } else {
      assert.equal(first.slice(0, 4), y4, `${y4}-W01-1`);
    }

    const weeks = weeksInWeekYear(Y);
    const lastInput = `${y4}-W${pad(weeks, 2)}-7`;
    const lastExpected = referenceParse(lastInput);
    assert.equal(parse(lastInput), lastExpected, lastInput);
    const [ly] = civilFromDays(week1Monday(Y) + (weeks - 1n) * 7n + 6n);
    if (ly > Y) lastWeekInNextYear += 1;

    if (lastExpected === null) {
      assert.ok(ly > 9999n, `${lastInput} must only be rejected when out of range`);
    } else {
      const [oy, om, od] = lastExpected.split('-').map((part) => BigInt(part));
      const [wy, ww, wd] = isoWeekOf(daysFromCivil(oy, om, od));
      assert.equal(`${wy}-${ww}-${wd}`, `${Y}-${weeks}-7`, lastInput);
    }
  }

  assert.ok(week1InPreviousYear > 0);
  assert.ok(lastWeekInNextYear > 0);
});

test('full range: leap years, ordinal ends and week boundaries for years 0001..9999', () => {
  for (let y = 1; y <= 9999; y++) {
    const Y = BigInt(y);
    const y4 = pad(y, 4);
    const leap = isLeap(Y);
    const weeks = Number(weeksInWeekYear(Y));

    assert.equal(referenceParse(`${y4}-060`), leap ? `${y4}-02-29` : `${y4}-03-01`);
    assert.equal(referenceParse(`${y4}-366`), leap ? `${y4}-12-31` : null);

    assert.equal(parse(`${y4}-02-29`), leap ? `${y4}-02-29` : null, `${y4}-02-29`);
    assert.equal(parse(`${y4}-060`), leap ? `${y4}-02-29` : `${y4}-03-01`, `${y4}-060`);
    assert.equal(parse(`${y4}-365`), leap ? `${y4}-12-30` : `${y4}-12-31`, `${y4}-365`);
    assert.equal(parse(`${y4}-366`), leap ? `${y4}-12-31` : null, `${y4}-366`);

    assert.equal(parse(`${y4}-W53-1`) !== null, weeks === 53, `${y4}-W53-1 presence`);
    assert.equal(parse(`${y4}-W53-1`), weeks === 53 ? referenceParse(`${y4}-W53-1`) : null, `${y4}-W53-1`);
    assert.equal(parse(`${y4}-W53-7`), weeks === 53 ? referenceParse(`${y4}-W53-7`) : null, `${y4}-W53-7`);

    for (const input of [
      `${y4}-01-01`,
      `${y4}-12-31`,
      `${y4}-001`,
      `${y4}-W01-1`,
      `${y4}-W01-7`,
      `${y4}-W52-1`,
      `${y4}-W52-7`,
    ]) {
      const expected = referenceParse(input);
      assert.equal(parse(input), expected, input);
      if (expected !== null) assert.match(expected, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
    }
  }
});

test('invalid inputs are rejected with null and never coerced or normalized', () => {
  for (const value of INVALID_INPUTS) {
    assert.equal(referenceParse(value), null, `reference accepted ${label(value)}`);
    assert.equal(parse(value), null, `implementation accepted ${label(value)}`);
  }
});
