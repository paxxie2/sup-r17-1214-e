const isRecord = (row) =>
  typeof row === 'object' && row !== null && !Array.isArray(row);

/**
 * v2 batch import wire protocol.
 *
 * The input is walked by index with a plain loop: no array method is called
 * (they can be shadowed by upstream metadata), nothing is mutated, and
 * non-index properties are ignored.
 */
export const importRows = (rows) => {
  const ids = [];
  const rejected = [];
  const seen = new Set();
  let total = 0n;

  for (let index = 0, length = rows.length; index < length; index += 1) {
    // A position without an own element is redacted: report its original
    // index and never read it, even if a legacy default would supply a value.
    if (!Object.hasOwn(rows, index)) {
      rejected.push(index);
      continue;
    }

    const row = rows[index];
    if (!isRecord(row) || !Object.hasOwn(row, 'id')) {
      rejected.push(index);
      continue;
    }

    // The id is read once and compared exactly: no coercion, trimming or
    // normalization. Duplicates are rejected before any payment data is read.
    const id = row.id;
    if (typeof id !== 'string' || id.length === 0 || seen.has(id)) {
      rejected.push(index);
      continue;
    }

    if (!Object.hasOwn(row, 'cents')) {
      rejected.push(index);
      continue;
    }

    // Deferred payment data: read at most once, and only for an id that is
    // valid and not already accepted.
    const cents = row.cents;
    if (!Number.isInteger(cents)) {
      rejected.push(index);
      continue;
    }

    // An id is reserved only once its row is fully valid.
    seen.add(id);
    ids.push(id);
    total += BigInt(cents);
  }

  return { version: 2, ids, total: Number(total), rejected };
};
