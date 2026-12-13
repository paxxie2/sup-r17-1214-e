import assert from 'node:assert/strict';
import test from 'node:test';
import { add, rangeSum } from '../src/math.mjs';

test('rangeSum sums an ascending inclusive range', () => {
  assert.equal(rangeSum(1, 4), 10);
  assert.equal(rangeSum(0, 3), 6);
  assert.equal(rangeSum(2, 6), 20);
});

test('rangeSum returns the bound itself for equal bounds', () => {
  assert.equal(rangeSum(5, 5), 5);
  assert.equal(rangeSum(0, 0), 0);
  assert.equal(rangeSum(-4, -4), -4);
});

test('rangeSum returns zero for inverted bounds', () => {
  assert.equal(rangeSum(4, 1), 0);
  assert.equal(rangeSum(1, -1), 0);
  assert.equal(rangeSum(0, -5), 0);
});

test('rangeSum handles ranges spanning zero and negative bounds', () => {
  assert.equal(rangeSum(-2, 1), -2);
  assert.equal(rangeSum(-3, 3), 0);
  assert.equal(rangeSum(-5, -1), -15);
});

test('existing exports are preserved', () => {
  assert.equal(typeof add, 'function');
  assert.equal(add(2, 3), 5);
  assert.equal(add(-3, 2), -1);
});
