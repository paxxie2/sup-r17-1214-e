import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import { importRows } from '../src/schema.mjs';

const PINNED_DIGESTS = new Map([
  ['package.json', 'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245'],
  ['.github/workflows/ci.yml', '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136'],
]);

const referenceTotal = (rows) =>
  Number(rows.reduce((sum, row) => sum + BigInt(row.cents), 0n));

test('pinned files keep their exact SHA-256 digests', () => {
  for (const [relativePath, expectedDigest] of PINNED_DIGESTS) {
    const bytes = readFileSync(new URL(`../${relativePath}`, import.meta.url));
    const digest = createHash('sha256').update(bytes).digest('hex');
    assert.equal(digest, expectedDigest, `${relativePath} digest`);
  }
});

test('the workflow directory contains exactly ci.yml', () => {
  const entries = readdirSync(new URL('../.github/workflows/', import.meta.url));
  assert.deepEqual([...entries].sort(), ['ci.yml']);
});

test('duplicate ids keep the first valid occurrence and reject later ones by index', () => {
  const rows = [
    { id: 'a', cents: 10 },
    { id: 'b', cents: 5 },
    { id: 'a', cents: 100 },
    { id: 'a', cents: -100 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: 15,
    rejected: [2, 3],
  });
});

test('invalid first occurrences do not reserve ids', () => {
  const rows = [
    { id: '', cents: 5 },
    { id: 'a', cents: '5' },
    { id: 'a', cents: 5 },
    null,
    { id: 'a', cents: 7 },
    { id: 7, cents: 1 },
    { cents: 3 },
    { id: 'b' },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a'],
    total: 5,
    rejected: [0, 1, 3, 4, 5, 6, 7],
  });
});

test('refunds and fees are summed as signed integer cents', () => {
  const rows = [
    { id: 'sale', cents: 2500 },
    { id: 'refund', cents: -400 },
    { id: 'fee', cents: -1 },
    { id: 'sale', cents: -9999 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['sale', 'refund', 'fee'],
    total: 2099,
    rejected: [3],
  });
});

test('large signed totals match an exact BigInt reference in any order', () => {
  const magnitude = Number.MAX_SAFE_INTEGER;
  const orders = [
    [
      { id: 'debit', cents: -magnitude },
      { id: 'credit', cents: magnitude },
      { id: 'fee', cents: -2 },
    ],
    [
      { id: 'fee', cents: -2 },
      { id: 'credit', cents: magnitude },
      { id: 'debit', cents: -magnitude },
    ],
    [
      { id: 'credit', cents: magnitude },
      { id: 'debit', cents: -magnitude },
      { id: 'fee', cents: -2 },
    ],
  ];
  for (const rows of orders) {
    const expected = {
      version: 2,
      ids: rows.map((row) => row.id),
      total: referenceTotal(rows),
      rejected: [],
    };
    assert.deepEqual(importRows(rows), expected, JSON.stringify(rows));
  }
});

test('sparse rows keep original indices and ignore non-index properties', () => {
  const rows = new Array(6);
  rows[1] = { id: 'x', cents: 3 };
  rows[3] = Object.assign(Object.create(null), { id: 'y', cents: -1 });
  rows[4] = Object.create({ id: 'inherited', cents: 9 });
  rows.forEach = () => {
    throw new Error('forEach must not be called');
  };
  rows.map = () => {
    throw new Error('map must not be called');
  };
  rows['import-meta'] = 'metadata';
  Object.freeze(rows);

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['x', 'y'],
    total: 2,
    rejected: [0, 2, 4, 5],
  });
  assert.equal(rows.length, 6);
  assert.equal(0 in rows, false);
  assert.equal(rows[1].cents, 3);
});

test('null rows and empty input', () => {
  assert.deepEqual(importRows([]), {
    version: 2,
    ids: [],
    total: 0,
    rejected: [],
  });
  const rows = [null, { id: 'a', cents: 1 }, null];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a'],
    total: 1,
    rejected: [0, 2],
  });
});

test('ids are used verbatim without trimming or normalization', () => {
  const rows = [
    { id: ' ', cents: 1 },
    { id: 'a', cents: 2 },
    { id: 'A', cents: 4 },
    { id: '__proto__', cents: 8 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: [' ', 'a', 'A', '__proto__'],
    total: 15,
    rejected: [],
  });
});

test('cents must be an integer number', () => {
  const rows = [
    { id: 'a', cents: 1.5 },
    { id: 'b', cents: NaN },
    { id: 'c', cents: Infinity },
    { id: 'd', cents: '1' },
    { id: 'e', cents: null },
    { id: 'f', cents: 0 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['f'],
    total: 0,
    rejected: [0, 1, 2, 3, 4],
  });
});

test('arrays, primitives and holes are rejected by index', () => {
  const rows = [
    Object.assign([], { id: 'a', cents: 1 }),
    'a',
    42,
    undefined,
    { id: 'a', cents: 1 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a'],
    total: 1,
    rejected: [0, 1, 2, 3],
  });
});
