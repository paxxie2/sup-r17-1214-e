export const add = (a, b) => a + b;

const SUPPORTED_ZONES = new Set([
  'UTC',
  'America/New_York',
  'Australia/Lord_Howe',
  'Pacific/Apia',
  'Asia/Kathmandu',
  'Africa/Monrovia',
]);

const MIN_YEAR = 2000;
const MAX_YEAR = 2025;
const HOUR_MS = 3600000;
const DIGIT_POSITIONS = [0, 1, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15];

const formatterCache = new Map();

function zoneFormatter(zone) {
  let formatter = formatterCache.get(zone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(zone, formatter);
  }
  return formatter;
}

function zoneParts(ms, zone) {
  const parts = zoneFormatter(zone).formatToParts(new Date(ms));
  const values = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const part of parts) {
    if (part.type in values) values[part.type] = Number(part.value);
  }
  // Defensive normalisation for engines that emit hour 24 at midnight.
  const hour = values.hour === 24 ? 0 : values.hour;
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour,
    minute: values.minute,
    second: values.second,
  };
}

// Zone offset (ms, east positive) in effect at the given UTC instant.
function offsetAt(ms, zone) {
  const whole = Math.floor(ms / 1000) * 1000;
  const p = zoneParts(whole, zone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - whole;
}

function isDigitCode(code) {
  return code >= 48 && code <= 57;
}

export function resolveMinute(text, zone) {
  if (typeof text !== 'string' || typeof zone !== 'string') return null;
  if (!SUPPORTED_ZONES.has(zone)) return null;
  if (text.length !== 16) return null;
  if (text.charCodeAt(4) !== 45 || text.charCodeAt(7) !== 45) return null;
  if (text.charCodeAt(10) !== 84 || text.charCodeAt(13) !== 58) return null;
  for (const index of DIGIT_POSITIONS) {
    if (!isDigitCode(text.charCodeAt(index))) return null;
  }

  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(5, 7));
  const day = Number(text.slice(8, 10));
  const hour = Number(text.slice(11, 13));
  const minute = Number(text.slice(14, 16));

  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59) return null;

  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const probe = new Date(wall);
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day ||
    probe.getUTCHours() !== hour ||
    probe.getUTCMinutes() !== minute
  ) {
    return null;
  }

  try {
    const offsets = new Set();
    for (let h = -48; h <= 48; h += 6) {
      offsets.add(offsetAt(wall + h * HOUR_MS, zone));
    }
    for (let round = 0; round < 3; round += 1) {
      let grew = false;
      for (const offset of [...offsets]) {
        const candidate = wall - offset;
        for (const near of [candidate, candidate - HOUR_MS, candidate + HOUR_MS]) {
          const next = offsetAt(near, zone);
          if (!offsets.has(next)) {
            offsets.add(next);
            grew = true;
          }
        }
      }
      if (!grew) break;
    }

    let best = null;
    for (const offset of offsets) {
      const candidate = wall - offset;
      const p = zoneParts(candidate, zone);
      const matches =
        p.year === year &&
        p.month === month &&
        p.day === day &&
        p.hour === hour &&
        p.minute === minute &&
        p.second === 0;
      if (matches && (best === null || candidate < best)) best = candidate;
    }

    if (best === null) return null;
    return new Date(best).toISOString();
  } catch {
    return null;
  }
}
