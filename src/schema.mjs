export function importRows(rows) {
  const ids = [];
  let total = 0;
  for (const row of rows) {
    ids.push(row.id);
    total += row.cents;
  }
  return { version: 1, ids, total };
}
