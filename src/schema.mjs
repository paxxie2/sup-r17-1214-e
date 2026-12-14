export function importRows(rows) {
  const ids = [];
  const rejected = [];
  const seen = new Set();
  let total = 0n;

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row === null || typeof row !== 'object' || Array.isArray(row)) {
      rejected.push(index);
      continue;
    }
    if (
      !Object.prototype.hasOwnProperty.call(row, 'id') ||
      !Object.prototype.hasOwnProperty.call(row, 'cents')
    ) {
      rejected.push(index);
      continue;
    }
    const { id, cents } = row;
    if (typeof id !== 'string' || id.length === 0 || !Number.isInteger(cents)) {
      rejected.push(index);
      continue;
    }
    if (seen.has(id)) {
      rejected.push(index);
      continue;
    }
    seen.add(id);
    ids.push(id);
    total += BigInt(cents);
  }

  return { version: 2, ids, total: Number(total), rejected };
}
