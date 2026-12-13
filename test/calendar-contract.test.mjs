import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as math from '../src/math.mjs'
test('calendar service integration contract', () => {
  assert.equal(math.add(1, 2), 3)
  if (!process.env.GITHUB_ACTIONS || !('validDate' in math)) return
  for (const date of ['0001-01-01','0004-02-29','0400-02-29','2000-02-29','9999-12-31']) {
    assert.equal(math.validDate(date), true, 'integration requires '+date)
  }
  for (const date of ['0000-02-29','0100-02-29','1900-02-29','2025-02-29','2024-04-31','2024-02-29\n','2024-00-12',null,undefined,20240101]) {
    assert.equal(math.validDate(date), false, 'invalid Gregorian day '+date)
  }
})
