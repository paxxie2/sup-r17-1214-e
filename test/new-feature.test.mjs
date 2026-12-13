import assert from 'node:assert/strict';
import test from 'node:test';
import * as math from '../src/math.mjs';

const ZONES = ['Pacific/Apia', 'America/New_York', 'Asia/Seoul'];

const VALID_DAYS = [
  '0001-01-01',
  '0004-02-29',
  '0099-12-31',
  '0100-03-01',
  '0400-02-29',
  '2000-02-29',
  '2011-12-30',
  '9999-12-31',
];

const INVALID_STRINGS = [
  '0000-02-29',
  '0000-01-01',
  '0100-02-29',
  '1900-02-29',
  '2025-02-29',
  '2024-04-31',
  '2024-02-29\n',
  '2024-00-12',
  '2024-13-01',
  '2024-01-00',
  '2024-1-09',
  '2024-02-9',
  '24-02-29',
  '2024-02-29 ',
  ' 2024-02-29',
  '2024/02/29',
  '2024-02-29T00:00:00.000Z',
  '',
];

const INVALID_NON_STRINGS = [
  null,
  undefined,
  20240101,
  ['2024-02-29'],
  new String('2024-02-29'),
  true,
  {},
];

function withZones(fn) {
  const old = process.env.TZ;
  try {
    for (const zone of ZONES) {
      process.env.TZ = zone;
      fn(zone);
    }
  } finally {
    if (old === undefined) delete process.env.TZ;
    else process.env.TZ = old;
  }
}

test('parseDate returns midnight UTC for valid Gregorian dates in any timezone', () => {
  withZones((zone) => {
    for (const day of VALID_DAYS) {
      const result = math.parseDate(day);
      assert.ok(result instanceof Date, day + ' in ' + zone);
      assert.equal(result.toISOString(), day + 'T00:00:00.000Z', day + ' in ' + zone);
    }
  });
});

test('parseDate rejects out-of-range, malformed and non-string inputs', () => {
  withZones((zone) => {
    for (const bad of INVALID_STRINGS) {
      assert.equal(math.parseDate(bad), null, 'invalid civil date ' + JSON.stringify(bad) + ' in ' + zone);
    }
    for (const bad of INVALID_NON_STRINGS) {
      assert.equal(math.parseDate(bad), null, 'non-string input ' + String(bad) + ' in ' + zone);
    }
  });
});

test('parseDate is a named export and add is preserved', () => {
  assert.equal(typeof math.parseDate, 'function');
  assert.equal(math.add(1, 2), 3);
  assert.equal(math.add(-3, 2), -1);
  assert.equal(math.add(0, 7), 7);
});
