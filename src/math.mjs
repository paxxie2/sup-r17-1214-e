export const add = (a, b) => a + b;

const WEEK_DATE_LENGTH = 10;
const MIN_YEAR = 1;
const MAX_YEAR = 9999;
const DAYS_PER_WEEK = 7;
const DAYS_PER_ERA = 146097;
const CIVIL_EPOCH_OFFSET = 719468;
const CODE_ZERO = 48;
const CODE_NINE = 57;
const CODE_HYPHEN = 45;
const CODE_UPPER_W = 87;

const isDigitCode = (code) => code >= CODE_ZERO && code <= CODE_NINE;

const isLeapYear = (year) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

// Days since 1970-01-01 in the proleptic Gregorian calendar.
const daysFromCivil = (year, month, day) => {
  const shiftedYear = year - (month <= 2 ? 1 : 0);
  const era = Math.floor(shiftedYear / 400);
  const yearOfEra = shiftedYear - era * 400;
  const dayOfYear =
    Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear;
  return era * DAYS_PER_ERA + dayOfEra - CIVIL_EPOCH_OFFSET;
};

const civilFromDays = (days) => {
  const shifted = days + CIVIL_EPOCH_OFFSET;
  const era = Math.floor(shifted / DAYS_PER_ERA);
  const dayOfEra = shifted - era * DAYS_PER_ERA;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365
  );
  const dayOfYear =
    dayOfEra -
    (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthPrime = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthPrime + 2) / 5) + 1;
  const month = monthPrime + (monthPrime < 10 ? 3 : -9);
  return { year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0), month, day };
};

// ISO weekday with Monday = 1 and Sunday = 7; 1970-01-01 was a Thursday.
const isoWeekday = (days) => (((days + 3) % 7) + 7) % 7 + 1;

const weeksInIsoYear = (year) => {
  const jan1 = isoWeekday(daysFromCivil(year, 1, 1));
  return jan1 === 4 || (jan1 === 3 && isLeapYear(year)) ? 53 : 52;
};

const pad = (value, width) => String(value).padStart(width, '0');

export const parseWeekDate = (text) => {
  if (typeof text !== 'string' || text.length !== WEEK_DATE_LENGTH) return null;

  for (let index = 0; index < WEEK_DATE_LENGTH; index += 1) {
    const code = text.charCodeAt(index);
    if (index === 4 || index === 8) {
      if (code !== CODE_HYPHEN) return null;
    } else if (index === 5) {
      if (code !== CODE_UPPER_W) return null;
    } else if (!isDigitCode(code)) {
      return null;
    }
  }

  const year = Number(text.slice(0, 4));
  const week = Number(text.slice(6, 8));
  const day = Number(text.slice(9, 10));

  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  if (week < 1 || week > weeksInIsoYear(year)) return null;
  if (day < 1 || day > 7) return null;

  const jan4 = daysFromCivil(year, 1, 4);
  const week1Monday = jan4 - (isoWeekday(jan4) - 1);
  const target = week1Monday + (week - 1) * DAYS_PER_WEEK + (day - 1);
  const civil = civilFromDays(target);

  if (civil.year < MIN_YEAR || civil.year > MAX_YEAR) return null;

  return pad(civil.year, 4) + '-' + pad(civil.month, 2) + '-' + pad(civil.day, 2);
};
