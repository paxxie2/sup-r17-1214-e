import assert from 'node:assert/strict';
import test from 'node:test';
import { compareRelease } from '../src/math.mjs';

const INVALID_VERSIONS = [
  '1',
  '1.0',
  '1.2.3.4',
  '01.0.0',
  '1.00.0',
  '1.0.01',
  '1.0.0-01',
  '1.0.0-rc.00',
  '1.0.0-',
  '1.0.0+',
  '1.0.0-a..b',
  '1.0.0+a..b',
  '1.0.0+ok+bad',
  '1.0.0+a_b',
  '1.0.0-\u03b1',
  'v1.0.0',
  ' 1.2.3',
  '1.2.3 ',
  '1.2.3\n',
  '',
  '1..3',
  '1.2.',
  '1.2.3+ 1',
];

const NON_STRING_VALUES = [
  null,
  undefined,
  true,
  false,
  10,
  1.5,
  NaN,
  ['1.0.0'],
  {},
];

test('compareRelease returns null for invalid version strings in either position', () => {
  for (const value of INVALID_VERSIONS) {
    assert.equal(compareRelease(value, '1.0.0'), null, JSON.stringify(value));
    assert.equal(compareRelease('1.0.0', value), null, JSON.stringify(value));
    assert.equal(compareRelease(value, value), null, JSON.stringify(value));
  }
});

test('compareRelease returns null for non-string inputs without coercion', () => {
  for (const value of NON_STRING_VALUES) {
    assert.equal(compareRelease(value, '1.0.0'), null, String(value));
    assert.equal(compareRelease('1.0.0', value), null, String(value));
    assert.equal(compareRelease(value, value), null, String(value));
  }
});

test('compareRelease requires a full MAJOR.MINOR.PATCH core', () => {
  assert.equal(compareRelease('1.2.3', '1.2.3'), 0);
  assert.equal(compareRelease('0.0.0', '0.0.0'), 0);
  assert.equal(compareRelease('1.2.3', '1.2.4'), -1);
  assert.equal(compareRelease('1.2.4', '1.2.3'), 1);
  assert.equal(compareRelease('2.0.0', '1.9.9'), 1);
  assert.equal(compareRelease('1.9.9', '2.0.0'), -1);
});

test('compareRelease compares oversized numeric identifiers exactly', () => {
  assert.equal(
    compareRelease('1.0.0-9007199254740992', '1.0.0-9007199254740993'),
    -1,
  );
  assert.equal(
    compareRelease('1.0.0-9007199254740993', '1.0.0-9007199254740992'),
    1,
  );
  assert.equal(
    compareRelease('1.9007199254740992.0', '1.9007199254740993.0'),
    -1,
  );
  assert.equal(
    compareRelease('1.9007199254740993.0', '1.9007199254740992.0'),
    1,
  );
  assert.equal(
    compareRelease('9007199254740992.0.0', '9007199254740993.0.0'),
    -1,
  );
  assert.equal(
    compareRelease('9007199254740993.0.0', '9007199254740992.0.0'),
    1,
  );
  assert.equal(
    compareRelease('9007199254740992.0.0', '9007199254740992.0.0'),
    0,
  );

  const thirtyDigits = '123456789012345678901234567890';
  const thirtyDigitsPlusOne = '123456789012345678901234567891';
  const twentyNineNines = '9'.repeat(29);
  assert.equal(compareRelease(`1.0.0-${thirtyDigits}`, `1.0.0-${thirtyDigitsPlusOne}`), -1);
  assert.equal(compareRelease(`1.0.0-${thirtyDigitsPlusOne}`, `1.0.0-${thirtyDigits}`), 1);
  assert.equal(compareRelease(`1.0.0-${thirtyDigits}`, `1.0.0-${twentyNineNines}`), 1);
  assert.equal(compareRelease(`1.0.0-${twentyNineNines}`, `1.0.0-${thirtyDigits}`), -1);
});

test('compareRelease ignores build metadata but still validates it', () => {
  assert.equal(compareRelease('1.0.0', '1.0.0+000.12'), 0);
  assert.equal(compareRelease('1.0.0+000.12', '1.0.0'), 0);
  assert.equal(compareRelease('1.0.0+-', '1.0.0'), 0);
  assert.equal(compareRelease('1.0.0+20130313144700', '1.0.0'), 0);
  assert.equal(compareRelease('1.0.0-alpha+01', '1.0.0-alpha'), 0);
  assert.equal(compareRelease('1.0.0-alpha+001', '1.0.0-alpha+01'), 0);
  assert.equal(compareRelease('1.0.0+a', '1.0.0+b'), 0);
  assert.equal(compareRelease('1.0.0-alpha+build.1', '1.0.0-beta+build.1'), -1);
  assert.equal(compareRelease('1.0.0+a', '1.0.0+a'), 0);
  assert.equal(compareRelease('1.0.0+a..b', '1.0.0'), null);
  assert.equal(compareRelease('1.0.0+', '1.0.0'), null);
  assert.equal(compareRelease('1.0.0+ok+bad', '1.0.0'), null);
  assert.equal(compareRelease('1.0.0+_', '1.0.0'), null);
});

test('compareRelease compares non-numeric prerelease identifiers by ASCII order (case sensitive)', () => {
  assert.equal(compareRelease('1.0.0-A', '1.0.0-Z'), -1);
  assert.equal(compareRelease('1.0.0-Z', '1.0.0-a'), -1);
  assert.equal(compareRelease('1.0.0-a', '1.0.0-z'), -1);
  assert.equal(compareRelease('1.0.0-a', '1.0.0-A'), 1);
  assert.equal(compareRelease('1.0.0-Alpha', '1.0.0-alpha'), -1);
  assert.equal(compareRelease('1.0.0-alpha', '1.0.0-alpha'), 0);
  assert.equal(compareRelease('1.0.0-a', '1.0.0-alpha'), -1);
  assert.equal(compareRelease('1.0.0-alpha', '1.0.0-a'), 1);
  assert.equal(compareRelease('1.0.0--', '1.0.0-00x'), -1);
  assert.equal(compareRelease('1.0.0-00x', '1.0.0-A'), -1);
  assert.equal(compareRelease('1.0.0-x-y', '1.0.0-x-z'), -1);
});

test('compareRelease orders numeric prerelease identifiers numerically', () => {
  assert.equal(compareRelease('1.0.0-0', '1.0.0-1'), -1);
  assert.equal(compareRelease('1.0.0-1', '1.0.0-2'), -1);
  assert.equal(compareRelease('1.0.0-2', '1.0.0-10'), -1);
  assert.equal(compareRelease('1.0.0-9', '1.0.0-10'), -1);
  assert.equal(compareRelease('1.0.0-10', '1.0.0-11'), -1);
  assert.equal(compareRelease('1.0.0-11', '1.0.0-10'), 1);
});

test('compareRelease ranks numeric prerelease identifiers below non-numeric ones', () => {
  assert.equal(compareRelease('1.0.0-1', '1.0.0-alpha'), -1);
  assert.equal(compareRelease('1.0.0-alpha', '1.0.0-1'), 1);
  assert.equal(compareRelease('1.0.0-0', '1.0.0--'), -1);
  assert.equal(compareRelease('1.0.0-99999999999999999999', '1.0.0-A'), -1);
  assert.equal(compareRelease('1.0.0-alpha.1', '1.0.0-alpha.beta'), -1);
});

test('compareRelease sorts a shorter equal prefix first and a stable release above prereleases', () => {
  assert.equal(compareRelease('1.0.0-alpha', '1.0.0-alpha.1'), -1);
  assert.equal(compareRelease('1.0.0-alpha.1', '1.0.0-alpha.1.0'), -1);
  assert.equal(compareRelease('1.0.0-beta.2', '1.0.0-beta.11'), -1);
  assert.equal(compareRelease('1.0.0-rc.1', '1.0.0'), -1);
  assert.equal(compareRelease('1.0.0', '1.0.0-rc.1'), 1);
  assert.equal(compareRelease('1.0.0-0', '1.0.0'), -1);
  assert.equal(compareRelease('1.0.0', '1.0.0'), 0);
});

test('compareRelease matches the full precedence matrix', () => {
  const groups = [
    ['0.0.0-0'],
    ['0.0.0'],
    ['1.0.0-1'],
    ['1.0.0-9007199254740992'],
    ['1.0.0-9007199254740993'],
    ['1.0.0--'],
    ['1.0.0-00x'],
    ['1.0.0-A'],
    ['1.0.0-Z'],
    ['1.0.0-a'],
    ['1.0.0-alpha', '1.0.0-alpha+01'],
    ['1.0.0-alpha.1'],
    ['1.0.0-alpha.1.0'],
    ['1.0.0-alpha.beta'],
    ['1.0.0-beta.2'],
    ['1.0.0-beta.11'],
    ['1.0.0-rc.1'],
    ['1.0.0', '1.0.0+000.12', '1.0.0+-'],
    ['1.0.1'],
    ['1.9007199254740992.0'],
    ['1.9007199254740993.0'],
    ['9007199254740992.0.0'],
    ['9007199254740993.0.0'],
  ];
  for (const [i, groupA] of groups.entries()) {
    for (const [j, groupB] of groups.entries()) {
      for (const a of groupA) {
        for (const b of groupB) {
          assert.equal(
            compareRelease(a, b),
            Math.sign(i - j),
            JSON.stringify([a, b, i, j]),
          );
        }
      }
    }
  }
});
