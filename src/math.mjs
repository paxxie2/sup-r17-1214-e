export const add = (a, b) => a + b;

// Reporting importer date parsing.
//
// Accepted input formats (ASCII digits only, exact separators, fully anchored):
//   YYYY-MM-DD   Gregorian calendar date
//   YYYY-DDD     one-based ordinal day of year
//   YYYY-Www-d   ISO week date (week 1 contains Jan 4, Monday = 1 .. Sunday = 7)
//
// All arithmetic is pure integer proleptic-Gregorian day arithmetic, so there is
// no Date object, locale or timezone dependence. Invalid input yields null.

const REPORT_DATE_PATTERN =
  /^([0-9]{4})-(?:([0-9]{2})-([0-9]{2})|([0-9]{3})|W([0-9]{2})-([0-9]))$/;

const MIN_YEAR = 1;
const MAX_YEAR = 9999;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const isLeapYear = (year) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const daysInMonth = (year, month) =>
  month === 2 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[month - 1];

// Days relative to 1970-01-01 in the proleptic Gregorian calendar.
const daysFromCivil = (year, month, day) => {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy =
    Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
};

const civilFromDays = (days) => {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe -
      Math.floor(doe / 1460) +
      Math.floor(doe / 36524) -
      Math.floor(doe / 146096)) /
      365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp + (mp < 10 ? 3 : -9);
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day };
};

// ISO weekday: Monday = 1 .. Sunday = 7 (1970-01-01 was a Thursday).
const isoWeekday = (days) => (((days % 7) + 7 + 3) % 7) + 1;

const mondayOfWeekOne = (year) => {
  const jan4 = daysFromCivil(year, 1, 4);
  return jan4 - (isoWeekday(jan4) - 1);
};

const weeksInIsoYear = (year) =>
  (mondayOfWeekOne(year + 1) - mondayOfWeekOne(year)) / 7;

const MIN_DAYS = daysFromCivil(MIN_YEAR, 1, 1);
const MAX_DAYS = daysFromCivil(MAX_YEAR, 12, 31);

const pad = (value, width) => String(value).padStart(width, '0');

export const parseReportDate = (text) => {
  if (typeof text !== 'string') return null;

  const match = REPORT_DATE_PATTERN.exec(text);
  if (match === null) return null;

  const year = Number(match[1]);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;

  let days;

  if (match[2] !== undefined) {
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > daysInMonth(year, month)) return null;
    days = daysFromCivil(year, month, day);
  } else if (match[4] !== undefined) {
    const ordinal = Number(match[4]);
    const maxOrdinal = isLeapYear(year) ? 366 : 365;
    if (ordinal < 1 || ordinal > maxOrdinal) return null;
    days = daysFromCivil(year, 1, 1) + ordinal - 1;
  } else {
    const week = Number(match[5]);
    const weekday = Number(match[6]);
    if (week < 1 || week > 53) return null;
    if (weekday < 1 || weekday > 7) return null;
    if (week === 53 && weeksInIsoYear(year) < 53) return null;
    days = mondayOfWeekOne(year) + (week - 1) * 7 + (weekday - 1);
  }

  if (days < MIN_DAYS || days > MAX_DAYS) return null;

  const civil = civilFromDays(days);
  return `${pad(civil.year, 4)}-${pad(civil.month, 2)}-${pad(civil.day, 2)}`;
};
