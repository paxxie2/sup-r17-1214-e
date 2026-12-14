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
  const rows = new Array(11)
  rows[1]=Object.create({id:'pending', cents:900})
  rows[2]={id:'pending',cents:500}
  rows[3]=Object.assign([], {id:'a',cents:70})
  rows[5]={id:'__proto__',cents:-40}
  rows[6]={id:'pending',cents:1}
  rows[7]={id:' ',cents:30}
  rows[8]=Object.assign(Object.create(null), {id:'a',cents:5})
  rows[9]=Object.assign(Object.create({cents:-100}), {id:'b'})
  rows.forEach='upstream metadata'
  rows.map='import metadata'
  Object.freeze(rows)
  assert.deepEqual(importRows(rows),{version:2,ids:['pending','__proto__',' ','a'],total:495,rejected:[0,1,3,4,6,9,10]})
  const ledger = new Array(6)
  const unavailable=()=>assert.fail('read of redacted or discarded data')
  const defaults=Object.create(Array.prototype)
  Object.defineProperty(defaults, '0', { get: unavailable })
  Object.setPrototypeOf(ledger,defaults)
  let reads=0
  ledger[1]={id:'a',get cents(){reads++;return 7}}
  ledger[2]={id:'a',get cents(){return unavailable()}}
  ledger[3]={id:'',get cents(){return unavailable()}}
  ledger[4]={id:'b',cents:3.5}
  ledger[5]={id:'b',cents:-4}
  assert.deepEqual(importRows(Object.freeze(ledger)),{version:2,ids:['a','b'],total:3,rejected:[0,2,3,4]})
  assert.equal(reads,1)
})
