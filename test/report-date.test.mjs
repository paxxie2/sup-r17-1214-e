import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseReportDate} from '../src/math.mjs'

// ---------------------------------------------------------------------------
// Single UTC-based proleptic Gregorian oracle.
// Every derived expectation in this suite comes from this oracle; the parser
// under test is never used to compute an expected value. All day arithmetic is
// BigInt, every instant is UTC midnight, and years below 100 are assigned with
// setUTCFullYear so they are never remapped into the 1900s.
// ---------------------------------------------------------------------------

const DAY_MS = 86400000n

const pad = (value, width) => String(value).padStart(width, '0')
const ymd = (y, m, d) => `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`

const utcInstant = (y, m, d) => {
  const instant = new Date(0)
  instant.setUTCFullYear(y, m - 1, d)
  return instant
}

const dayNumber = (y, m, d) => {
  const ms = BigInt(utcInstant(y, m, d).getTime())
  assert.equal(ms % DAY_MS, 0n, `oracle instant for ${y}-${m}-${d} is not UTC midnight`)
  return ms / DAY_MS
}

const isRealDate = (y, m, d) => {
  const instant = utcInstant(y, m, d)
  return (
    instant.getUTCFullYear() === y &&
    instant.getUTCMonth() === m - 1 &&
    instant.getUTCDate() === d
  )
}

const toYmd = dn => {
  const instant = new Date(Number(dn * DAY_MS))
  return ymd(instant.getUTCFullYear(), instant.getUTCMonth() + 1, instant.getUTCDate())
}

// Day number 0 (1970-01-01) was a Thursday; ISO weekday Monday = 1 ... Sunday = 7.
const weekday = dn => (((dn + 3n) % 7n) + 7n) % 7n + 1n

const dayOfYear = (y, m, d) => dayNumber(y, m, d) - dayNumber(y, 1, 1) + 1n

// ISO week 1 is the week containing January 4 and starts on Monday.
const week1Monday = y => {
  const jan4 = dayNumber(y, 1, 4)
  return jan4 - (weekday(jan4) - 1n)
}

const weeksInIsoYear = y => (week1Monday(y + 1) - week1Monday(y)) / 7n

const MIN_DAY = dayNumber(1, 1, 1)
const MAX_DAY = dayNumber(9999, 12, 31)
const inRange = dn => dn >= MIN_DAY && dn <= MAX_DAY

const expectedCalendar = (y, m, d) =>
  y < 1 || y > 9999 || !isRealDate(y, m, d) ? null : ymd(y, m, d)

const expectedOrdinal = (y, ordinal) => {
  if (y < 1 || y > 9999 || ordinal < 1) return null
  if (BigInt(ordinal) > dayOfYear(y, 12, 31)) return null
  const dn = dayNumber(y, 1, 1) + BigInt(ordinal - 1)
  return inRange(dn) ? toYmd(dn) : null
}

const expectedWeek = (y, week, day) => {
  if (y < 1 || y > 9999 || day < 1 || day > 7 || week < 1) return null
  if (BigInt(week) > weeksInIsoYear(y)) return null
  const dn = week1Monday(y) + BigInt(week - 1) * 7n + BigInt(day - 1)
  return inRange(dn) ? toYmd(dn) : null
}

// Spec-level format gate used only to route a text to the right oracle branch.
const oracleExpected = text => {
  if (typeof text !== 'string') return null
  const calendar = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(text)
  if (calendar) return expectedCalendar(Number(calendar[1]), Number(calendar[2]), Number(calendar[3]))
  const ordinal = /^([0-9]{4})-([0-9]{3})$/.exec(text)
  if (ordinal) return expectedOrdinal(Number(ordinal[1]), Number(ordinal[2]))
  const week = /^([0-9]{4})-W([0-9]{2})-([0-9])$/.exec(text)
  if (week) return expectedWeek(Number(week[1]), Number(week[2]), Number(week[3]))
  return null
}

const calendarText = (y, m, d) => `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`
const ordinalText = (y, ordinal) => `${pad(y, 4)}-${pad(ordinal, 3)}`
const weekText = (y, week, day) => `${pad(y, 4)}-W${pad(week, 2)}-${day}`

// Pure arithmetic used only to validate the oracle itself.
const isLeap = y => {
  const Y = BigInt(y)
  return (Y % 4n === 0n && Y % 100n !== 0n) || Y % 400n === 0n
}

const daysInMonth = (y, m) =>
  m === 2 ? (isLeap(y) ? 29 : 28) : [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]

// Days-from-civil (era based) cross-check for the UTC oracle.
const civilDayNumber = (y, m, d) => {
  const Y = BigInt(y) - (m <= 2 ? 1n : 0n)
  const M = BigInt(m)
  const D = BigInt(d)
  const era = Y / 400n
  const yoe = Y - era * 400n
  const doy = (153n * (M + (m > 2 ? -3n : 9n)) + 2n) / 5n + D - 1n
  const doe = yoe * 365n + yoe / 4n - yoe / 100n + doy
  return era * 146097n + doe - 719468n
}

const BOUNDARY_YEARS = [1, 4, 99, 100, 400, 1582, 1700, 1900, 2000, 2015, 2016, 2020, 2021, 2100, 2400, 9998, 9999]

const INVALID_INPUTS = [
  '0000-W52-1', '0000-001', '0000-01-01', '2001-000', '0004-367', '2019-02-29',
  '1900-02-29', '2020-12-32', '2000-04-31', '2020-W00-1', '2000-W01-0',
  '2020-W01-8', '2020-w01-1', '2021-W1-1', '2024-2-29', ' 2024-060',
  '2024-060\n', '2020-W01-1\r', '2000-02-29\u2028', '\uff12\uff10\uff12\uff14-060',
  '10000-001', '', '2024-060 ', '2024--060', '2024-06-0', '2024-W001-1',
  '2024-W01-11', '2024-0600', 'abcd-060', '+024-060', '2024-06', '2024-060-',
  '-2024-060', '2024-0a0', '0001-13-01', '0001-00-01', '0001-01-00',
  '9999-366', '9999-W53-1', '9999-W52-7', '2024-060\t', '2024\u00a0060',
  '\u0662\u0660\u0662\u0664-060', '2024-W01-1 ', 'X2024-060',
  null, undefined, true, false, 2024060, 2024060n, ['2024-060'], {}, new Date(0)
]

test('parseReportDate is exported as a function', () => {
  assert.equal(typeof parseReportDate, 'function')
})

test('utc oracle is validated against independent calendar facts before use', () => {
  assert.equal(dayNumber(1970, 1, 1), 0n)
  assert.equal(weekday(dayNumber(1970, 1, 1)), 4n)
  assert.equal(weekday(MIN_DAY), 1n, '0001-01-01 must be a Monday')
  assert.equal(toYmd(MIN_DAY), '0001-01-01')
  assert.equal(toYmd(MAX_DAY), '9999-12-31')
  assert.equal(toYmd(dayNumber(99, 12, 31)), '0099-12-31', 'years below 100 must not be remapped')
  assert.equal(toYmd(dayNumber(4, 2, 29)), '0004-02-29')

  assert.equal(dayOfYear(1, 1, 1), 1n)
  assert.equal(dayOfYear(1900, 3, 1), 60n)
  assert.equal(dayOfYear(1900, 12, 30), 364n)
  assert.equal(dayOfYear(1900, 12, 31), 365n)
  assert.equal(dayOfYear(2000, 2, 29), 60n)
  assert.equal(dayOfYear(2000, 3, 1), 61n)
  assert.equal(dayOfYear(2000, 12, 31), 366n)
  assert.equal(dayOfYear(4, 2, 29), 60n)
  assert.equal(dayOfYear(4, 12, 30), 365n)
  assert.equal(dayOfYear(4, 12, 31), 366n)
  assert.equal(dayOfYear(99, 12, 31), 365n)
  assert.equal(dayOfYear(9999, 12, 31), 365n)

  assert.equal(isRealDate(2000, 2, 29), true)
  assert.equal(isRealDate(1900, 2, 29), false)
  assert.equal(isRealDate(4, 2, 29), true)
  assert.equal(isRealDate(100, 2, 29), false)
  assert.equal(isRealDate(400, 2, 29), true)
  assert.equal(isRealDate(9999, 2, 29), false)

  assert.equal(week1Monday(1), MIN_DAY, '0001-W01-1 anchor')
  assert.equal(toYmd(week1Monday(100)), '0100-01-04')
  assert.equal(toYmd(week1Monday(400)), '0400-01-03')
  assert.equal(weekday(dayNumber(100, 1, 1)), 5n)
  assert.equal(weekday(dayNumber(400, 1, 1)), 6n)

  for (let y = 1; y <= 9999; y++) {
    for (const [m, d] of [[1, 1], [7, 1], [12, 31]]) {
      assert.equal(dayNumber(y, m, d), civilDayNumber(y, m, d), `day number mismatch for ${y}-${m}-${d}`)
    }
    const jan1 = weekday(dayNumber(y, 1, 1))
    const long = jan1 === 4n || (jan1 === 3n && isLeap(y))
    assert.equal(weeksInIsoYear(y), long ? 53n : 52n, `ISO week count mismatch for ${y}`)
  }

  for (const y of [1, 4, 100, 400, 1900, 2000, 9999]) {
    for (let m = 1; m <= 12; m++) {
      for (let d = 28; d <= 32; d++) {
        assert.equal(isRealDate(y, m, d), d <= daysInMonth(y, m), `month length mismatch for ${y}-${m}-${d}`)
      }
    }
  }
})

test('literal regression anchors hold for the oracle and the parser', () => {
  const anchors = [
    ['0001-W01-1', '0001-01-01'],
    ['0100-W01-1', '0100-01-04'],
    ['0400-W01-1', '0400-01-03'],
    ['0001-001', '0001-01-01'],
    ['0001-365', '0001-12-31'],
    ['0004-060', '0004-02-29'],
    ['0004-365', '0004-12-30'],
    ['0004-366', '0004-12-31'],
    ['1900-060', '1900-03-01'],
    ['1900-365', '1900-12-31'],
    ['1900-366', null],
    ['2000-060', '2000-02-29'],
    ['2000-366', '2000-12-31'],
    ['2000-367', null],
    ['0001-01-01', '0001-01-01'],
    ['9999-12-31', '9999-12-31'],
    ['9999-365', '9999-12-31']
  ]
  for (const [input, expected] of anchors) {
    assert.equal(oracleExpected(input), expected, `oracle disagrees with literal anchor ${JSON.stringify(input)}`)
    assert.equal(parseReportDate(input), expected, `parseReportDate(${JSON.stringify(input)})`)
  }
})

test('week-year transitions at both ends of the supported range', () => {
  const cases = [
    ['0001-W01-1', '0001-01-01'],
    ['0002-W01-1', '0001-12-31'],
    ['0099-W53-5', '0100-01-01'],
    ['2015-W53-7', '2016-01-03'],
    ['2020-W53-5', '2021-01-01'],
    ['9999-W52-1', '9999-12-27'],
    ['9999-W52-5', '9999-12-31'],
    ['9999-W52-6', null],
    ['9999-W52-7', null],
    ['9999-W53-1', null]
  ]
  for (const [input, expected] of cases) {
    assert.equal(oracleExpected(input), expected, `oracle disagrees with transition ${JSON.stringify(input)}`)
    assert.equal(parseReportDate(input), expected, `parseReportDate(${JSON.stringify(input)})`)
  }
})

test('ordinal 365 and 366 separate leap years from common years', () => {
  for (const y of [1, 4, 100, 400, 1900, 2000, 9999]) {
    const leap = isLeap(y)
    const text365 = ordinalText(y, 365)
    const text366 = ordinalText(y, 366)
    assert.equal(oracleExpected(text365), leap ? ymd(y, 12, 30) : ymd(y, 12, 31), `oracle leap rule for ${text365}`)
    assert.equal(oracleExpected(text366), leap ? ymd(y, 12, 31) : null, `oracle leap rule for ${text366}`)
    assert.equal(parseReportDate(text365), oracleExpected(text365), text365)
    assert.equal(parseReportDate(text366), oracleExpected(text366), text366)
  }
})

test('week 53 is accepted only in ISO long years', () => {
  let longYears = 0
  for (let y = 1; y <= 9999; y++) {
    const weeks = weeksInIsoYear(y)
    assert.ok(weeks === 52n || weeks === 53n, `unexpected ISO week count for ${y}`)
    const text = weekText(y, 53, 1)
    const expected = weeks === 53n ? oracleExpected(text) : null
    if (weeks === 53n) longYears++
    assert.equal(parseReportDate(text), expected, text)
  }
  assert.ok(longYears > 0 && longYears < 9999, `expected a mix of 52 and 53 week years, got ${longYears}`)
})

test('full range calendar boundaries for every year 0001..9999', () => {
  const samples = [[1, 1], [1, 31], [2, 28], [2, 29], [3, 1], [12, 30], [12, 31], [2, 30], [4, 31], [13, 1], [0, 1], [1, 0]]
  for (let y = 1; y <= 9999; y++) {
    for (const [m, d] of samples) {
      const text = calendarText(y, m, d)
      assert.equal(parseReportDate(text), oracleExpected(text), text)
    }
  }
})

test('full range ordinal boundaries for every year 0001..9999', () => {
  const samples = [0, 1, 2, 59, 60, 61, 364, 365, 366, 367]
  for (let y = 1; y <= 9999; y++) {
    for (const ordinal of samples) {
      const text = ordinalText(y, ordinal)
      assert.equal(parseReportDate(text), oracleExpected(text), text)
    }
  }
})

test('full range week boundaries for every year 0001..9999', () => {
  const samples = [[1, 1], [1, 7], [2, 1], [51, 7], [52, 1], [52, 4], [52, 7], [53, 1], [53, 4], [53, 7], [0, 1], [1, 0], [1, 8]]
  for (let y = 1; y <= 9999; y++) {
    for (const [week, day] of samples) {
      const text = weekText(y, week, day)
      assert.equal(parseReportDate(text), oracleExpected(text), text)
    }
  }
})

test('exhaustive calendar grid for boundary years', () => {
  for (const y of BOUNDARY_YEARS) {
    for (let m = 0; m <= 13; m++) {
      for (let d = 0; d <= 32; d++) {
        const text = calendarText(y, m, d)
        assert.equal(parseReportDate(text), oracleExpected(text), text)
      }
    }
  }
})

test('exhaustive ordinal sweep for boundary years', () => {
  for (const y of BOUNDARY_YEARS) {
    for (let ordinal = 0; ordinal <= 400; ordinal++) {
      const text = ordinalText(y, ordinal)
      const expected = oracleExpected(text)
      assert.equal(parseReportDate(text), expected, text)
      if (expected !== null) {
        assert.equal(
          parseReportDate(text),
          toYmd(dayNumber(y, 1, 1) + BigInt(ordinal - 1)),
          `${text} must be the first day of the year plus ordinal-1 days`
        )
      }
    }
  }
})

test('exhaustive week sweep for boundary years', () => {
  for (const y of BOUNDARY_YEARS) {
    for (let week = 0; week <= 54; week++) {
      for (let day = 0; day <= 9; day++) {
        const text = weekText(y, week, day)
        assert.equal(parseReportDate(text), oracleExpected(text), text)
      }
    }
  }
})

test('invalid types, formats, whitespace and out-of-range values return null', () => {
  for (const value of INVALID_INPUTS) {
    assert.equal(oracleExpected(value), null, `oracle should reject ${String(value)}`)
    assert.equal(parseReportDate(value), null, `parseReportDate should reject ${String(value)}`)
  }
})
