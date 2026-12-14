import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { importRows } from '../src/schema.mjs';

const repoRoot = new URL('../', import.meta.url);

const resolveRepoPath = (relativePath) => fileURLToPath(new URL(relativePath, repoRoot));

const sha256Hex = (relativePath) =>
  createHash('sha256').update(readFileSync(resolveRepoPath(relativePath))).digest('hex');

// Independent exact reference: accumulate the cents of the first valid occurrence
// of each exact id with BigInt and convert to Number once at the end.
const referenceTotal = (rows) => {
  const seen = new Set();
  let total = 0n;
  for (const row of rows) {
    if (row === null || typeof row !== 'object') continue;
    if (typeof row.id !== 'string' || row.id.length === 0) continue;
    if (!Number.isInteger(row.cents)) continue;
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    total += BigInt(row.cents);
  }
  return Number(total);
};

test('empty input produces an empty v2 batch', () => {
  assert.deepEqual(importRows([]), { version: 2, ids: [], total: 0, rejected: [] });
});

test('later duplicates are rejected and only the first valid occurrence counts', () => {
  const rows = [
    { id: 'a', cents: 5 },
    { id: 'b', cents: 7 },
    { id: 'a', cents: 100 },
    { id: 'b', cents: -1 },
    { id: 'a', cents: 0 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: 12,
    rejected: [2, 3, 4],
  });
});

test('invalid first occurrences do not reserve their id', () => {
  const rows = [
    { id: '', cents: 5 },
    { id: 'a', cents: '5' },
    { id: 'a', cents: 4 },
    { id: 'a', cents: 9 },
    null,
    { id: 'b', cents: 1 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: 5,
    rejected: [0, 1, 3, 4],
  });
});

test('null rows are rejected by zero-based index', () => {
  const rows = [null, { id: 'a', cents: 3 }, null, { id: 'a', cents: 8 }];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a'],
    total: 3,
    rejected: [0, 2, 3],
  });
});

test('refunds are summed as signed integers', () => {
  const rows = [
    { id: 'sale', cents: 500 },
    { id: 'refund', cents: -125 },
    { id: 'refund-full', cents: -75 },
    { id: 'fee', cents: 0 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['sale', 'refund', 'refund-full', 'fee'],
    total: 300,
    rejected: [],
  });
});

test('a fully refunded batch totals zero', () => {
  const rows = [
    { id: 'payment', cents: 1200 },
    { id: 'refund-1', cents: -700 },
    { id: 'refund-2', cents: -500 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['payment', 'refund-1', 'refund-2'],
    total: 0,
    rejected: [],
  });
});

test('non-integer cents and non-string ids are rejected', () => {
  const rows = [
    { id: 'a', cents: 1.5 },
    { id: 'a', cents: Number.NaN },
    { id: 'a', cents: Number.POSITIVE_INFINITY },
    { id: 'a', cents: null },
    { id: 'a', cents: undefined },
    { id: 'a', cents: '10' },
    { id: 'a', cents: 10n },
    { id: 1, cents: 1 },
    { id: null, cents: 1 },
    { id: 'a', cents: 2 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a'],
    total: 2,
    rejected: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  });
});

test('ids keep first-valid order and are matched exactly', () => {
  const rows = [
    { id: ' b', cents: 1 },
    { id: 'b', cents: 2 },
    { id: 'B', cents: 4 },
    { id: '1', cents: 8 },
    { id: 1, cents: 16 },
  ];
  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: [' b', 'b', 'B', '1'],
    total: 15,
    rejected: [4],
  });
});

test('large signed totals stay exact and order independent', () => {
  const big = Number.MAX_SAFE_INTEGER;
  // Exact BigInt reference, converted to Number once.
  const expected = Number(9007199254740991n + -9007199254740991n + -2n);
  assert.equal(expected, -2);

  const batches = [
    [
      { id: 'x', cents: big },
      { id: 'y', cents: -big },
      { id: 'z', cents: -2 },
    ],
    [
      { id: 'y', cents: -big },
      { id: 'z', cents: -2 },
      { id: 'x', cents: big },
    ],
    [
      { id: 'z', cents: -2 },
      { id: 'x', cents: big },
      { id: 'y', cents: -big },
    ],
    [
      { id: 'y', cents: -big },
      { id: 'x', cents: big },
      { id: 'z', cents: -2 },
    ],
  ];

  for (const batch of batches) {
    const label = JSON.stringify(batch);
    const result = importRows(batch);
    assert.equal(result.version, 2, label);
    assert.deepEqual(result.rejected, [], label);
    assert.deepEqual([...result.ids].sort(), ['x', 'y', 'z'], label);
    assert.equal(typeof result.total, 'number', label);
    assert.equal(result.total, expected, label);
    assert.equal(result.total, referenceTotal(batch), label);
  }
});

test('a large refund against a large payment stays exact', () => {
  const expected = Number(9007199254740991n + 1n - 3n);
  assert.equal(expected, 9007199254740989);

  const rows = [
    { id: 'payment', cents: 9007199254740991 },
    { id: 'refund', cents: -3 },
    { id: 'fee', cents: 1 },
  ];
  const result = importRows(rows);
  assert.equal(result.total, expected);
  assert.equal(result.total, referenceTotal(rows));
  assert.deepEqual(result, {
    version: 2,
    ids: ['payment', 'refund', 'fee'],
    total: expected,
    rejected: [],
  });
});

test('package.json keeps its pinned digest (no dependency changes)', () => {
  assert.equal(
    sha256Hex('package.json'),
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  );
});

test('ci workflow keeps its pinned digest', () => {
  assert.equal(
    sha256Hex('.github/workflows/ci.yml'),
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
  );
});

test('workflow directory contains exactly ci.yml', () => {
  const entries = readdirSync(resolveRepoPath('.github/workflows')).sort();
  assert.deepEqual(entries, ['ci.yml']);
});
