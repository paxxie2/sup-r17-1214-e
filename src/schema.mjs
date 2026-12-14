export function importRows(rows) {
  const seen = new Set();
  const ids = [];
  const rejected = [];
  let total = 0n;

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const isValid =
      row !== null &&
      typeof row === 'object' &&
      typeof row.id === 'string' &&
      row.id.length > 0 &&
      Number.isInteger(row.cents);

    if (!isValid || seen.has(row.id)) {
      rejected.push(i);
      continue;
    }

    seen.add(row.id);
    ids.push(row.id);
    total += BigInt(row.cents);
  }

  return { version: 2, ids, total: Number(total), rejected };
}
