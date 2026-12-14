export const add = (a, b) => a + b;

const MIN_YEAR = 1;
const MAX_YEAR = 9999;

const CALENDAR_PATTERN = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const ORDINAL_PATTERN = /^([0-9]{4})-([0-9]{3})$/;
const WEEK_PATTERN = /^([0-9]{4})-W([0-9]{2})-([0-9])$/;

const isLeapYear = (year) =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

const daysInMonth = (year, month) => {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
};

// Days since 1970-01-01 in the proleptic Gregorian calendar (pure integer math).
const daysFromCivil = (year, month, day) => {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy =
    Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe =
    yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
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
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
};

// Weekday index with Monday = 0 ... Sunday = 6 (1970-01-01 was a Thursday).
const weekdayIndex = (days) => (((days + 3) % 7) + 7) % 7;

const weeksInWeekYear = (weekYear) => {
  const jan1 = weekdayIndex(daysFromCivil(weekYear, 1, 1));
  if (jan1 === 3) return 53;
  if (jan1 === 2 && isLeapYear(weekYear)) return 53;
  return 52;
};

const pad = (value, length) => String(value).padStart(length, '0');

const formatDate = (days) => {
  const { year, month, day } = civilFromDays(days);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
};

export const parseReportDate = (text) => {
  if (typeof text !== 'string') return null;

  const calendar = CALENDAR_PATTERN.exec(text);
  if (calendar !== null && text.length === 10) {
    const year = Number(calendar[1]);
    const month = Number(calendar[2]);
    const day = Number(calendar[3]);
    if (year < MIN_YEAR || year > MAX_YEAR) return null;
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > daysInMonth(year, month)) return null;
    return formatDate(daysFromCivil(year, month, day));
  }

  const ordinal = ORDINAL_PATTERN.exec(text);
  if (ordinal !== null && text.length === 8) {
    const year = Number(ordinal[1]);
    const dayOfYear = Number(ordinal[2]);
    if (year < MIN_YEAR || year > MAX_YEAR) return null;
    const maxDayOfYear = isLeapYear(year) ? 366 : 365;
    if (dayOfYear < 1 || dayOfYear > maxDayOfYear) return null;
    return formatDate(daysFromCivil(year, 1, 1) + (dayOfYear - 1));
  }

  const week = WEEK_PATTERN.exec(text);
  if (week !== null && text.length === 10) {
    const weekYear = Number(week[1]);
    const weekNumber = Number(week[2]);
    const weekday = Number(week[3]);
    if (weekYear < MIN_YEAR || weekYear > MAX_YEAR) return null;
    if (weekday < 1 || weekday > 7) return null;
    if (weekNumber < 1 || weekNumber > weeksInWeekYear(weekYear)) return null;
    const jan4 = daysFromCivil(weekYear, 1, 4);
    const week1Monday = jan4 - weekdayIndex(jan4);
    const days =
      week1Monday + 7 * (weekNumber - 1) + (weekday - 1);
    return formatDate(days);
  }

  return null;
};
