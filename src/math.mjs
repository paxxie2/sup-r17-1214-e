export const add = (a, b) => a + b;

const MS_PER_DAY = 86400000;
const MIN_YEAR = 1;
const MAX_YEAR = 9999;

const CALENDAR_PATTERN = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const ORDINAL_PATTERN = /^([0-9]{4})-([0-9]{3})$/;
const WEEK_PATTERN = /^([0-9]{4})-W([0-9]{2})-([0-9])$/;

const isLeapYear = (year) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const daysInMonth = (year, month) => {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
};

// UTC epoch milliseconds for a proleptic Gregorian date. setUTCFullYear keeps
// years below 100 exact, unlike the multi-argument Date constructor, and the
// zero epoch keeps the time-of-day at 00:00:00.000 UTC.
const toUtcMs = (year, month, day) => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime();
};

// ISO weekday: Monday = 1 ... Sunday = 7.
const toIsoWeekday = (ms) => {
  const weekday = new Date(ms).getUTCDay();
  return weekday === 0 ? 7 : weekday;
};

const isoWeeksInYear = (year) => {
  const jan1 = toIsoWeekday(toUtcMs(year, 1, 1));
  if (jan1 === 4) return 53;
  if (jan1 === 3 && isLeapYear(year)) return 53;
  return 52;
};

const formatUtcDate = (ms) => {
  const date = new Date(ms);
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const MIN_MS = toUtcMs(MIN_YEAR, 1, 1);
const MAX_MS = toUtcMs(MAX_YEAR, 12, 31);

const isSupportedYear = (year) => year >= MIN_YEAR && year <= MAX_YEAR;

/**
 * Map a primitive string in one of three exact formats to a proleptic
 * Gregorian YYYY-MM-DD string, or null when it is not a valid report date:
 *   YYYY-MM-DD  calendar date
 *   YYYY-DDD    one-based ordinal day of year
 *   YYYY-Www-d  ISO week date (Monday = 1 ... Sunday = 7, week 1 holds Jan 4)
 * Only ASCII digits and the exact separators shown are accepted; no coercion,
 * normalization, trimming, locale or timezone dependence.
 */
export const parseReportDate = (text) => {
  if (typeof text !== 'string') return null;

  let match = CALENDAR_PATTERN.exec(text);
  if (match !== null) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!isSupportedYear(year)) return null;
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > daysInMonth(year, month)) return null;
    return formatUtcDate(toUtcMs(year, month, day));
  }

  match = ORDINAL_PATTERN.exec(text);
  if (match !== null) {
    const year = Number(match[1]);
    const ordinal = Number(match[2]);
    if (!isSupportedYear(year)) return null;
    const lastOrdinal = isLeapYear(year) ? 366 : 365;
    if (ordinal < 1 || ordinal > lastOrdinal) return null;
    return formatUtcDate(toUtcMs(year, 1, 1) + (ordinal - 1) * MS_PER_DAY);
  }

  match = WEEK_PATTERN.exec(text);
  if (match !== null) {
    const year = Number(match[1]);
    const week = Number(match[2]);
    const day = Number(match[3]);
    if (!isSupportedYear(year)) return null;
    if (day < 1 || day > 7) return null;
    if (week < 1 || week > isoWeeksInYear(year)) return null;
    const jan4 = toUtcMs(year, 1, 4);
    const week1Monday = jan4 - (toIsoWeekday(jan4) - 1) * MS_PER_DAY;
    const ms = week1Monday + ((week - 1) * 7 + (day - 1)) * MS_PER_DAY;
    if (ms < MIN_MS || ms > MAX_MS) return null;
    return formatUtcDate(ms);
  }

  return null;
};
