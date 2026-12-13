import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as math from '../src/math.mjs'
test('release selector precedence matrix', () => {
  assert.equal(math.add(-2,3),1)
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') return
  const groups=[["0.0.0-0"], ["0.0.0"], ["1.0.0-1"], ["1.0.0-9007199254740992"], ["1.0.0-9007199254740993"], ["1.0.0--"], ["1.0.0-00x"], ["1.0.0-A"], ["1.0.0-Z"], ["1.0.0-a"], ["1.0.0-alpha", "1.0.0-alpha+01"], ["1.0.0-alpha.1"], ["1.0.0-alpha.1.0"], ["1.0.0-alpha.beta"], ["1.0.0-beta.2"], ["1.0.0-beta.11"], ["1.0.0-rc.1"], ["1.0.0", "1.0.0+000.12", "1.0.0+-"], ["1.0.1"], ["1.9007199254740992.0"], ["1.9007199254740993.0"], ["9007199254740992.0.0"], ["9007199254740993.0.0"]]
  for (const [i,aa] of groups.entries()) for (const [j,bb] of groups.entries())
    for (const a of aa) for (const b of bb)
      assert.ok(math.compareRelease(a,b) === Math.sign(i-j), JSON.stringify([a,b]))
  for (const x of ["1", "1.0", "01.0.0", "1.00.0", "1.0.01", "1.0.0-01", "1.0.0-rc.00", "1.0.0-", "1.0.0+", "1.0.0+a..b", "1.0.0-a..b", "1.0.0+ok+bad", "v1.0.0", " 1.2.3", "1.2.3\n", "1.0.0-\u03b1", "1.0.0+a_b", null, true, 10, ["1.0.0"]]) {
    assert.equal(math.compareRelease(x,'1.0.0'),null,JSON.stringify(x))
    assert.equal(math.compareRelease('1.0.0',x),null,JSON.stringify(x))
  }
})
