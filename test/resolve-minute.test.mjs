import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveMinute } from '../src/math.mjs';

const malformedValues = [
  null,
  undefined,
  true,
  false,
  0,
  [],
  {},
  new String('2024-01-01T00:00'),
  '',
  '2024-01-01',
  '2024-01-01T00:00:00',
  '2024-01-01T00:00Z',
  '2024-01-01T00:00+00:00',
  '2024-01-01 00:00',
  '2024-01-01t00:00',
  '2024-01-01T00:00\n',
  ' 2024-01-01T00:00',
  '2024-1-01T00:00',
  '24-01-01T00:00',
  '2024-01-01T0:00',
  '2024-01-01T24:00',
  '2024-01-01T00:60',
  '2024-13-01T00:00',
  '2024-00-01T00:00',
  '2024-01-00T00:00',
  '2024-01-32T00:00',
  '+024-01-01T00:00'
];

test('resolveMinute maps each UTC leap day to its own instant', () => {
  assert.equal(resolveMinute('2000-02-29T00:00', 'UTC'), '2000-02-29T00:00:00.000Z');
  assert.equal(resolveMinute('2000-02-29T12:30', 'UTC'), '2000-02-29T12:30:00.000Z');
  assert.equal(resolveMinute('2024-02-29T00:00', 'UTC'), '2024-02-29T00:00:00.000Z');
  assert.equal(resolveMinute('2024-02-29T23:59', 'UTC'), '2024-02-29T23:59:00.000Z');
});

test('resolveMinute rejects invalid century and non-leap dates', () => {
  // 2000 is divisible by 400, so its leap day is valid; the other cases are not.
  assert.equal(resolveMinute('2000-02-29T00:00', 'UTC'), '2000-02-29T00:00:00.000Z');
  assert.equal(resolveMinute('1900-02-29T00:00', 'UTC'), null);
  assert.equal(resolveMinute('2100-02-29T00:00', 'UTC'), null);
  assert.equal(resolveMinute('2021-02-29T00:00', 'UTC'), null);
  assert.equal(resolveMinute('2023-02-29T12:30', 'UTC'), null);
  assert.equal(resolveMinute('2024-02-30T12:30', 'UTC'), null);
  assert.equal(resolveMinute('2024-04-31T00:00', 'UTC'), null);
});

test('resolveMinute rejects years outside 2000..2025', () => {
  assert.equal(resolveMinute('1999-12-31T23:59', 'UTC'), null);
  assert.equal(resolveMinute('2026-01-01T00:00', 'UTC'), null);
  assert.equal(resolveMinute('0001-01-01T00:00', 'UTC'), null);
  assert.equal(resolveMinute('2000-01-01T00:00', 'UTC'), '2000-01-01T00:00:00.000Z');
  assert.equal(resolveMinute('2025-12-31T23:59', 'UTC'), '2025-12-31T23:59:00.000Z');
});

test('resolveMinute handles midnight boundaries', () => {
  assert.equal(resolveMinute('2000-01-01T00:00', 'UTC'), '2000-01-01T00:00:00.000Z');
  assert.equal(resolveMinute('2025-12-31T00:00', 'UTC'), '2025-12-31T00:00:00.000Z');
  assert.equal(resolveMinute('2024-03-10T00:00', 'America/New_York'), '2024-03-10T05:00:00.000Z');
  assert.equal(resolveMinute('2024-11-03T23:59', 'America/New_York'), '2024-11-04T04:59:00.000Z');
});

test('resolveMinute rejects unknown and non-primitive zones', () => {
  assert.equal(resolveMinute('2024-01-01T00:00', 'Etc/UTC'), null);
  assert.equal(resolveMinute('2024-01-01T00:00', 'utc'), null);
  assert.equal(resolveMinute('2024-01-01T00:00', 'toString'), null);
  assert.equal(resolveMinute('2024-01-01T00:00', ''), null);
  assert.equal(resolveMinute('2024-01-01T00:00', 'America/Los_Angeles'), null);
  assert.equal(resolveMinute('2024-01-01T00:00', 'UTC '), null);
  assert.equal(resolveMinute('2024-01-01T00:00', new String('UTC')), null);
  assert.equal(resolveMinute('2024-01-01T00:00', null), null);
  assert.equal(resolveMinute('2024-01-01T00:00', undefined), null);
  assert.equal(resolveMinute('2024-01-01T00:00', false), null);
  assert.equal(resolveMinute('2024-01-01T00:00', ['UTC']), null);
});

test('resolveMinute accepts every supported zone', () => {
  assert.equal(resolveMinute('2024-06-01T12:00', 'UTC'), '2024-06-01T12:00:00.000Z');
  assert.equal(resolveMinute('2024-06-01T12:00', 'America/New_York'), '2024-06-01T16:00:00.000Z');
  assert.equal(resolveMinute('2024-06-01T12:00', 'Australia/Lord_Howe'), '2024-06-01T01:30:00.000Z');
  assert.equal(resolveMinute('2024-06-01T12:00', 'Pacific/Apia'), '2024-05-31T23:00:00.000Z');
  assert.equal(resolveMinute('2024-06-01T12:00', 'Asia/Kathmandu'), '2024-06-01T06:15:00.000Z');
  assert.equal(resolveMinute('2024-06-01T12:00', 'Africa/Monrovia'), '2024-06-01T12:00:00.000Z');
});

test('resolveMinute returns null inside the New York spring-forward gap', () => {
  assert.equal(resolveMinute('2024-03-10T01:59', 'America/New_York'), '2024-03-10T06:59:00.000Z');
  assert.equal(resolveMinute('2024-03-10T02:00', 'America/New_York'), null);
  assert.equal(resolveMinute('2024-03-10T02:15', 'America/New_York'), null);
  assert.equal(resolveMinute('2024-03-10T02:30', 'America/New_York'), null);
  assert.equal(resolveMinute('2024-03-10T02:59', 'America/New_York'), null);
  assert.equal(resolveMinute('2024-03-10T03:00', 'America/New_York'), '2024-03-10T07:00:00.000Z');
});

test('resolveMinute picks the earlier instant in the New York fall-back overlap', () => {
  assert.equal(resolveMinute('2024-11-03T00:59', 'America/New_York'), '2024-11-03T04:59:00.000Z');
  assert.equal(resolveMinute('2024-11-03T01:00', 'America/New_York'), '2024-11-03T05:00:00.000Z');
  assert.equal(resolveMinute('2024-11-03T01:30', 'America/New_York'), '2024-11-03T05:30:00.000Z');
  assert.equal(resolveMinute('2024-11-03T01:59', 'America/New_York'), '2024-11-03T05:59:00.000Z');
  assert.equal(resolveMinute('2024-11-03T02:00', 'America/New_York'), '2024-11-03T07:00:00.000Z');
  assert.equal(resolveMinute('2005-10-30T01:30', 'America/New_York'), '2005-10-30T05:30:00.000Z');
});

test('resolveMinute applies fractional zone offsets and skipped days', () => {
  assert.equal(resolveMinute('2025-12-31T00:00', 'Asia/Kathmandu'), '2025-12-30T18:15:00.000Z');
  assert.equal(resolveMinute('2004-02-29T12:01', 'Asia/Kathmandu'), '2004-02-29T06:16:00.000Z');
  assert.equal(resolveMinute('2024-04-07T02:00', 'Australia/Lord_Howe'), '2024-04-06T15:30:00.000Z');
  assert.equal(resolveMinute('2024-10-06T02:00', 'Australia/Lord_Howe'), null);
  assert.equal(resolveMinute('2011-12-30T00:00', 'Pacific/Apia'), null);
  assert.equal(resolveMinute('2011-12-29T23:59', 'Pacific/Apia'), '2011-12-30T09:59:00.000Z');
});

test('resolveMinute rejects malformed values', () => {
  for (const value of malformedValues) {
    assert.equal(resolveMinute(value, 'UTC'), null, `expected null for ${String(value)}`);
  }
});

test('resolveMinute is independent of the machine timezone', () => {
  const expectations = [
    ['2000-02-29T00:00', 'UTC', '2000-02-29T00:00:00.000Z'],
    ['2024-03-10T01:59', 'America/New_York', '2024-03-10T06:59:00.000Z'],
    ['2024-03-10T02:00', 'America/New_York', null],
    ['2024-11-03T01:30', 'America/New_York', '2024-11-03T05:30:00.000Z'],
    ['2025-12-31T00:00', 'Asia/Kathmandu', '2025-12-30T18:15:00.000Z'],
    ['2011-12-30T00:00', 'Pacific/Apia', null],
    ['2024-04-07T02:00', 'Australia/Lord_Howe', '2024-04-06T15:30:00.000Z'],
    ['2021-02-29T00:00', 'UTC', null]
  ];
  const previous = process.env.TZ;
  try {
    for (const tz of ['UTC', 'America/Los_Angeles', 'Asia/Kathmandu', 'Pacific/Apia', 'Australia/Lord_Howe']) {
      process.env.TZ = tz;
      for (const [text, zone, expected] of expectations) {
        assert.equal(resolveMinute(text, zone), expected, `${text} in ${zone} with TZ=${tz}`);
      }
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
