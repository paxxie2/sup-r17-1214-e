import assert from 'node:assert/strict';
import test from 'node:test';
import { importRows } from '../src/schema.mjs';

// Exact reference total computed with BigInt, independent of the implementation.
const referenceTotal = (rows) =>
  Number(rows.reduce((acc, row) => acc + BigInt(row.cents), 0n));

test('v1 importer keeps duplicate ids in input order', () => {
  const rows = [
    { id: 'acct-1', cents: 100 },
    { id: 'acct-2', cents: 250 },
    { id: 'acct-1', cents: 25 },
    { id: 'acct-2', cents: -50 },
  ];

  const result = importRows(rows);

  assert.deepEqual(result.ids, ['acct-1', 'acct-2', 'acct-1', 'acct-2']);
  assert.equal(result.ids.length, rows.length);
  assert.equal(result.version, 1);
  assert.equal(result.total, 325);
  assert.equal(referenceTotal(rows), 325);
});

test('v1 importer applies refunds as negative cents', () => {
  const rows = [
    { id: 'charge', cents: 5000 },
    { id: 'refund', cents: -1200 },
    { id: 'refund', cents: -800 },
  ];

  const result = importRows(rows);

  assert.deepEqual(result, {
    version: 1,
    ids: ['charge', 'refund', 'refund'],
    total: 3000,
  });
  assert.equal(referenceTotal(rows), 3000);
});

test('v1 importer reports a negative total when refunds exceed charges', () => {
  const rows = [
    { id: 'charge', cents: 400 },
    { id: 'refund', cents: -900 },
  ];

  const result = importRows(rows);

  assert.equal(result.total, -500);
  assert.equal(referenceTotal(rows), -500);
  assert.deepEqual(result.ids, ['charge', 'refund']);
});

test('v1 importer handles empty input', () => {
  const result = importRows([]);

  assert.deepEqual(result, { version: 1, ids: [], total: 0 });
  assert.equal(referenceTotal([]), 0);
});

test('v1 result exposes exactly version, ids and total', () => {
  const result = importRows([{ id: 'only', cents: 7 }]);

  assert.deepEqual(Object.keys(result).sort(), ['ids', 'total', 'version']);
  assert.equal(result.version, 1);
  assert.ok(Array.isArray(result.ids));
  assert.equal(typeof result.total, 'number');
  assert.ok(Number.isSafeInteger(result.total));
});

test('v1 importer sums large safe-integer cents exactly', () => {
  const rows = [
    { id: 'big', cents: 9007199254740991 },
    { id: 'big-refund', cents: -9007199254740990 },
    { id: 'big', cents: 1 },
  ];

  const expected = referenceTotal(rows);
  const result = importRows(rows);

  assert.equal(expected, 2);
  assert.equal(result.total, expected);
  assert.ok(Number.isSafeInteger(result.total));
  assert.deepEqual(result.ids, ['big', 'big-refund', 'big']);
});
