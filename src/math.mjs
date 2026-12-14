export const add = (a, b) => a + b;

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const daysInMonth = (year, month) => (month === 2 && isLeapYear(year) ? 29 : MONTH_LENGTHS[month - 1]);

const daysInYear = (year) => (isLeapYear(year) ? 366 : 365);

// Days since 1970-01-01 in the proleptic Gregorian calendar (pure integer math).
const daysFromCivil = (year, month, day) => {
  const shiftedYear = month <= 2 ? year - 1 : year;
  const era = Math.floor(shiftedYear / 400);
  const yearOfEra = shiftedYear - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
};

const civilFromDays = (days) => {
  const shifted = days + 719468;
  const era = Math.floor(shifted / 146097);
  const dayOfEra = shifted - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365,
  );
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthIndex = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthIndex + 2) / 5) + 1;
  const month = monthIndex + (monthIndex < 10 ? 3 : -9);
  return { year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0), month, day };
};

// ISO weekday: 1 = Monday ... 7 = Sunday (1970-01-01 was a Thursday).
const isoWeekday = (days) => ((((days + 3) % 7) + 7) % 7) + 1;

const isoWeeksInYear = (weekYear) => {
  const jan1 = isoWeekday(daysFromCivil(weekYear, 1, 1));
  return jan1 === 4 || (jan1 === 3 && isLeapYear(weekYear)) ? 53 : 52;
};

const pad = (value, width) => String(value).padStart(width, '0');

// Anchored, ASCII-only shapes: YYYY-Www-d | YYYY-DDD | YYYY-MM-DD.
const REPORT_DATE_PATTERN =
  /^([0-9]{4})-(?:W([0-9]{2})-([1-7])|([0-9]{3})|([0-9]{2})-([0-9]{2}))$/;

export function parseReportDate(text) {
  if (typeof text !== 'string') return null;

  const match = REPORT_DATE_PATTERN.exec(text);
  if (match === null) return null;

  const year = Number(match[1]);
  if (year < 1 || year > 9999) return null;

  let days;
  if (match[2] !== undefined) {
    const week = Number(match[2]);
    const weekday = Number(match[3]);
    if (week < 1 || week > isoWeeksInYear(year)) return null;
    const jan4 = daysFromCivil(year, 1, 4);
    days = jan4 - (isoWeekday(jan4) - 1) + (week - 1) * 7 + (weekday - 1);
  } else if (match[4] !== undefined) {
    const ordinal = Number(match[4]);
    if (ordinal < 1 || ordinal > daysInYear(year)) return null;
    days = daysFromCivil(year, 1, 1) + ordinal - 1;
  } else {
    const month = Number(match[5]);
    const day = Number(match[6]);
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > daysInMonth(year, month)) return null;
    days = daysFromCivil(year, month, day);
  }

  const result = civilFromDays(days);
  if (result.year < 1 || result.year > 9999) return null;

  return `${pad(result.year, 4)}-${pad(result.month, 2)}-${pad(result.day, 2)}`;
}
