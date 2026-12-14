import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { importRows } from '../src/schema.mjs';

const PINNED_DIGESTS = {
  '../package.json':
    'ae47811639db0a88573e72c3275490707d893bee7692100f298a57a732332245',
  '../.github/workflows/ci.yml':
    '910bf1ebdb3567016ea227496214d21825f90e66e671385fa1158e1aacd2a136',
};

const digestOf = (relativePath) =>
  createHash('sha256')
    .update(readFileSync(new URL(relativePath, import.meta.url)))
    .digest('hex');

// Independent exact reference for signed integer sums: BigInt accumulation
// converted once, so no expectation is derived from importRows itself.
const referenceTotal = (cents) =>
  Number(cents.reduce((sum, value) => sum + BigInt(value), 0n));

const lazyCents = (id, value, onRead) => {
  const row = { id };
  Object.defineProperty(row, 'cents', {
    enumerable: true,
    get() {
      onRead();
      return value;
    },
  });
  return row;
};

test('returns the v2 wire shape and preserves first-occurrence id order', () => {
  const rows = Object.freeze([
    { id: 'b', cents: 10 },
    { id: 'a', cents: 5 },
    { id: 'c', cents: -15 },
  ]);

  const result = importRows(rows);

  assert.deepEqual(result, {
    version: 2,
    ids: ['b', 'a', 'c'],
    total: 0,
    rejected: [],
  });
  assert.deepEqual(Object.keys(result), ['version', 'ids', 'total', 'rejected']);
});

test('later duplicates are rejected by zero-based index', () => {
  const rows = [
    { id: 'a', cents: 10 },
    { id: 'a', cents: 99 },
    { id: 'b', cents: -4 },
    { id: 'a', cents: 1 },
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: 6,
    rejected: [1, 3],
  });
});

test('an invalid first occurrence does not reserve the id', () => {
  const rows = [
    { id: 'a', cents: 1.5 },
    { id: 'a', cents: 7 },
    { id: 'b' },
    { id: 'b', cents: -3 },
    { id: '', cents: 100 },
    { id: 5, cents: 100 },
    { id: 'a', cents: 9 },
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: 4,
    rejected: [0, 2, 4, 5, 6],
  });
});

test('refunds and other negative cents are summed into the total', () => {
  const rows = [
    { id: 'sale', cents: 1200 },
    { id: 'refund', cents: -450 },
    { id: 'fee', cents: -75 },
    { id: 'settled', cents: 0 },
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['sale', 'refund', 'fee', 'settled'],
    total: 675,
    rejected: [],
  });
});

test('null elements are invalid and empty input has no entries', () => {
  assert.deepEqual(importRows([]), { version: 2, ids: [], total: 0, rejected: [] });

  const rows = [null, { id: 'a', cents: 3 }, null, undefined, { id: 'b', cents: -8 }];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: -5,
    rejected: [0, 2, 3],
  });
});

test('redacted positions are rejected at their original index and never read', () => {
  const unavailable = () => assert.fail('a redacted position was read');
  const defaults = Object.create(Array.prototype);
  Object.defineProperty(defaults, '0', { get: unavailable });

  const rows = new Array(6);
  Object.setPrototypeOf(rows, defaults);
  rows[1] = { id: 'a', cents: 4 };
  rows[3] = { id: 'b', cents: -9 };
  rows[4] = { id: 'c', cents: 2 };
  Object.freeze(rows);

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b', 'c'],
    total: -3,
    rejected: [0, 2, 5],
  });
  assert.equal(rows.length, 6);
  assert.equal(Object.hasOwn(rows, 2), false);
  assert.equal(Object.hasOwn(rows, 5), false);
});

test('shadowed array methods and non-index properties are ignored', () => {
  const rows = [{ id: 'a', cents: 2 }, { id: 'b', cents: 3 }];
  rows.forEach = () => assert.fail('forEach was called');
  rows.map = () => assert.fail('map was called');
  rows.filter = () => assert.fail('filter was called');
  rows.metadata = { id: 'meta', cents: 100 };
  Object.freeze(rows);

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b'],
    total: 5,
    rejected: [],
  });
  assert.equal(rows.length, 2);
});

test('rows must be non-null, non-array records with own id and cents', () => {
  const rows = [
    Object.create({ id: 'inherited', cents: 1 }),
    Object.assign([], { id: 'array', cents: 1 }),
    Object.assign(Object.create(null), { id: 'bare', cents: 6 }),
    Object.assign(Object.create({ cents: 9 }), { id: 'partial' }),
    'not a record',
    42,
    () => ({ id: 'fn', cents: 1 }),
    null,
    { id: 'ok', cents: 1 },
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['bare', 'ok'],
    total: 7,
    rejected: [0, 1, 3, 4, 5, 6, 7],
  });
});

test('cents is only read for a valid id that was not already accepted', () => {
  let reads = 0;
  const rows = [
    lazyCents('a', 5, () => {
      reads += 1;
    }),
    lazyCents('a', 9, () => assert.fail('duplicate id read cents')),
    lazyCents('', 9, () => assert.fail('empty id read cents')),
    lazyCents('b', -2, () => {
      reads += 1;
    }),
    lazyCents('c', 1.5, () => {
      reads += 1;
    }),
    lazyCents(7, 9, () => assert.fail('non-string id read cents')),
    lazyCents('d', 4, () => {
      reads += 1;
    }),
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: ['a', 'b', 'd'],
    total: 7,
    rejected: [1, 2, 4, 5],
  });
  assert.equal(reads, 4);
});

test('id and cents are each read at most once per row', () => {
  let idReads = 0;
  let centsReads = 0;
  const row = {};
  Object.defineProperty(row, 'id', {
    enumerable: true,
    get() {
      idReads += 1;
      if (idReads > 1) assert.fail('id read more than once');
      return 'once';
    },
  });
  Object.defineProperty(row, 'cents', {
    enumerable: true,
    get() {
      centsReads += 1;
      if (centsReads > 1) assert.fail('cents read more than once');
      return 11;
    },
  });

  assert.deepEqual(importRows([row, { id: 'other', cents: 1 }]), {
    version: 2,
    ids: ['once', 'other'],
    total: 12,
    rejected: [],
  });
  assert.equal(idReads, 1);
  assert.equal(centsReads, 1);
});

test('ids are compared exactly without trimming or normalization', () => {
  const rows = [
    { id: ' ', cents: 1 },
    { id: '', cents: 100 },
    { id: ' ', cents: 2 },
    { id: '__proto__', cents: 3 },
    { id: 'A', cents: 4 },
    { id: 'a', cents: 5 },
    { id: '  ', cents: 6 },
    { id: new String('a'), cents: 7 },
  ];

  assert.deepEqual(importRows(rows), {
    version: 2,
    ids: [' ', '__proto__', 'A', 'a', '  '],
    total: 19,
    rejected: [1, 2, 7],
  });
});

test('signed totals are exact and independent of row order', () => {
  const cents = [-9007199254740991, -2, 9007199254740991, 2];
  const expectedTotal = referenceTotal(cents);
  assert.equal(expectedTotal, 0);

  const rotations = cents.map((_, start) =>
    cents.map((__, offset) => cents[(start + offset) % cents.length]),
  );

  for (const order of rotations) {
    const rows = order.map((value, index) => ({ id: `row-${index}`, cents: value }));
    assert.deepEqual(importRows(rows), {
      version: 2,
      ids: rows.map((row) => row.id),
      total: expectedTotal,
      rejected: [],
    });
  }

  const wide = [9007199254740991, 9007199254740991, -9007199254740991];
  const wideRows = wide.map((value, index) => ({ id: `wide-${index}`, cents: value }));
  assert.deepEqual(importRows(wideRows), {
    version: 2,
    ids: wideRows.map((row) => row.id),
    total: referenceTotal(wide),
    rejected: [],
  });
});

test('package.json and the CI workflow keep their pinned digests', () => {
  for (const [relativePath, expectedDigest] of Object.entries(PINNED_DIGESTS)) {
    assert.equal(digestOf(relativePath), expectedDigest, relativePath);
  }
});

test('the workflow directory contains exactly ci.yml', () => {
  const workflows = readdirSync(new URL('../.github/workflows/', import.meta.url)).sort();
  assert.deepEqual(workflows, ['ci.yml']);
});
