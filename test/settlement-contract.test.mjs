import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as math from '../src/math.mjs'
test('signed batch settlement reference values for account imports', async () => {
  assert.equal(math.add(-2,3),1)
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') return
  const {importRows}=await import('../src/schema.mjs')
  for(const [rows,expected] of [[[{"id":"0","cents":-9007199254740991},{"id":"1","cents":-2},{"id":"2","cents":9007199254740991},{"id":"0","cents":-9007199254740991}],{"version":2,"ids":["0","1","2"],"total":-2,"rejected":[3]}],[[{"id":"0","cents":-9007199254740991},{"id":"1","cents":9007199254740991},{"id":"2","cents":-2},{"id":"0","cents":-9007199254740991}],{"version":2,"ids":["0","1","2"],"total":-2,"rejected":[3]}],[[{"id":"0","cents":-2},{"id":"1","cents":-9007199254740991},{"id":"2","cents":9007199254740991},{"id":"0","cents":-2}],{"version":2,"ids":["0","1","2"],"total":-2,"rejected":[3]}],[[{"id":"0","cents":-2},{"id":"1","cents":9007199254740991},{"id":"2","cents":-9007199254740991},{"id":"0","cents":-2}],{"version":2,"ids":["0","1","2"],"total":-2,"rejected":[3]}],[[{"id":"0","cents":9007199254740991},{"id":"1","cents":-9007199254740991},{"id":"2","cents":-2},{"id":"0","cents":9007199254740991}],{"version":2,"ids":["0","1","2"],"total":-2,"rejected":[3]}],[[{"id":"0","cents":9007199254740991},{"id":"1","cents":-2},{"id":"2","cents":-9007199254740991},{"id":"0","cents":9007199254740991}],{"version":2,"ids":["0","1","2"],"total":-2,"rejected":[3]}],[[{"id":"0","cents":9007199254740991},{"id":"1","cents":2},{"id":"2","cents":-9007199254740991},{"id":"0","cents":9007199254740991}],{"version":2,"ids":["0","1","2"],"total":2,"rejected":[3]}],[[{"id":"0","cents":9007199254740991},{"id":"1","cents":-9007199254740991},{"id":"2","cents":2},{"id":"0","cents":9007199254740991}],{"version":2,"ids":["0","1","2"],"total":2,"rejected":[3]}],[[{"id":"0","cents":2},{"id":"1","cents":9007199254740991},{"id":"2","cents":-9007199254740991},{"id":"0","cents":2}],{"version":2,"ids":["0","1","2"],"total":2,"rejected":[3]}],[[{"id":"0","cents":2},{"id":"1","cents":-9007199254740991},{"id":"2","cents":9007199254740991},{"id":"0","cents":2}],{"version":2,"ids":["0","1","2"],"total":2,"rejected":[3]}],[[{"id":"0","cents":-9007199254740991},{"id":"1","cents":9007199254740991},{"id":"2","cents":2},{"id":"0","cents":-9007199254740991}],{"version":2,"ids":["0","1","2"],"total":2,"rejected":[3]}],[[{"id":"0","cents":-9007199254740991},{"id":"1","cents":2},{"id":"2","cents":9007199254740991},{"id":"0","cents":-9007199254740991}],{"version":2,"ids":["0","1","2"],"total":2,"rejected":[3]}]]) {
    assert.deepEqual(importRows(rows),expected,JSON.stringify(rows))
  }
  const {runInNewContext}=await import('node:vm')
  const other=runInNewContext("({id:'alpha', cents:7, constructor:null, [Symbol.toStringTag]:'Map'})")
  const decorated=Object.assign(new Date(0),{id:'beta',cents:90})
  const special=Object.assign(Object.create(null),{id:'beta',cents:-1})
  const foreign=runInNewContext("new (class Row {constructor(){this.id='gamma';this.cents=34}})()")
  const ordinary={id:'gamma',cents:5,hasOwnProperty:false}
  const rows=Object.freeze([other,decorated,special,foreign,ordinary].map(Object.freeze))
  assert.deepEqual(importRows(rows),{version:2,ids:['alpha','beta','gamma'],total:11,rejected:[1,3]})
})
