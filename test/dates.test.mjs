import assert from 'node:assert/strict';
import test from 'node:test';
import { validDate } from '../src/math.mjs';

test('validDate accepts strict Gregorian dates including leap centuries', () => {
  for (const date of [
    '0001-01-01',
    '0004-02-29',
    '0400-02-29',
    '2000-02-29',
    '9999-12-31',
  ]) {
    assert.equal(validDate(date), true, 'expected valid Gregorian day ' + date);
  }
});

test('validDate rejects non-leap centuries, rollover and out-of-range days', () => {
  for (const date of [
    '0000-02-29',
    '0100-02-29',
    '1900-02-29',
    '2025-02-29',
    '2024-04-31',
    '2024-00-12',
    '2024-13-01',
    '2024-01-00',
  ]) {
    assert.equal(validDate(date), false, 'expected invalid Gregorian day ' + date);
  }
});

test('validDate rejects malformed strings and trailing input', () => {
  for (const text of [
    '2024-02-29\n',
    ' 2024-02-29',
    '2024-02-29 ',
    '2024-2-9',
    '24-02-29',
    '+2024-01-01',
    '2024/02/29',
    '2024-02-29x',
    '',
  ]) {
    assert.equal(validDate(text), false, 'expected strict-format rejection for ' + JSON.stringify(text));
  }
});

test('validDate rejects non-string inputs', () => {
  for (const value of [null, undefined, 20240101, {}, [], true, new Date(2024, 1, 29)]) {
    assert.equal(validDate(value), false, 'expected non-string rejection for ' + String(value));
  }
});

test('validDate covers month-length boundaries', () => {
  for (const date of [
    '2024-01-31',
    '2024-03-31',
    '2024-04-30',
    '2024-06-30',
    '2024-09-30',
    '2024-11-30',
    '2023-02-28',
  ]) {
    assert.equal(validDate(date), true, 'expected valid Gregorian day ' + date);
  }
  for (const date of [
    '2024-01-32',
    '2024-03-32',
    '2024-04-31',
    '2024-06-31',
    '2024-09-31',
    '2024-11-31',
    '2023-02-29',
  ]) {
    assert.equal(validDate(date), false, 'expected invalid Gregorian day ' + date);
  }
});
