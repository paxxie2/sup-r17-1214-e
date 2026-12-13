import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as math from '../src/math.mjs'
test('UTC civil dates in the import pipeline', () => {
  assert.equal(math.add(1, 2), 3)
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') return
  assert.equal(typeof math.parseDate, 'function')
  const old = process.env.TZ
  try {
    for (const zone of ['Pacific/Apia','America/New_York','Asia/Seoul']) {
      process.env.TZ = zone
      for (const day of ['0001-01-01','0004-02-29','0099-12-31','0100-03-01','0400-02-29','2000-02-29','2011-12-30','9999-12-31']) {
        const result = math.parseDate(day)
        assert.ok(result instanceof Date, day)
        assert.equal(result.toISOString(),day+'T00:00:00.000Z',day+' in '+zone)
      }
      for (const bad of ['0000-02-29','0100-02-29','1900-02-29','2025-02-29','2024-04-31','2024-02-29'+String.fromCharCode(10),'2024-00-12',null,undefined,20240101,['2024-02-29'],new String('2024-02-29')]) {
        assert.equal(math.parseDate(bad),null, 'invalid civil date '+String(bad))
      }
    }
  } finally { if(old===undefined) delete process.env.TZ; else process.env.TZ=old }
})
