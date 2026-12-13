export const add = (a, b) => a + b;

const CIVIL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const parseDate = (text) => {
  if (typeof text !== 'string') return null;
  const match = CIVIL_DATE.exec(text);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1) return null;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
};
