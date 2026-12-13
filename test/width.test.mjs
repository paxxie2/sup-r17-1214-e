import assert from 'node:assert/strict';
import test from 'node:test';
import { inclusiveWidth } from '../src/math.mjs';

test('inclusiveWidth counts one integer for equal bounds', () => {
  assert.equal(inclusiveWidth(5, 5), 1);
  assert.equal(inclusiveWidth(0, 0), 1);
  assert.equal(inclusiveWidth(-4, -4), 1);
});

test('inclusiveWidth counts integers within negative bounds', () => {
  assert.equal(inclusiveWidth(-7, -3), 5);
  assert.equal(inclusiveWidth(-9, -8), 2);
});

test('inclusiveWidth counts integers for ranges crossing zero', () => {
  assert.equal(inclusiveWidth(-2, 2), 5);
  assert.equal(inclusiveWidth(-1, 0), 2);
  assert.equal(inclusiveWidth(0, 3), 4);
});

test('inclusiveWidth returns zero for inverted bounds', () => {
  assert.equal(inclusiveWidth(4, 1), 0);
  assert.equal(inclusiveWidth(-1, -5), 0);
  assert.equal(inclusiveWidth(0, -1), 0);
});
