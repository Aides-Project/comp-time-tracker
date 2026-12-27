import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
export const run=runInNewContext(readFileSync(new URL('../component/connectors/scripts/timer.js',import.meta.url),'utf8')+'\nmain')
export function library(items=[],revision=0,timeZone='UTC') {
  const sdk={context:{timeZone},storage:{query(name,q) {
    assert.equal(name,'sessions')
    if (q.revision!==undefined) assert.equal(q.revision,revision,'revision conflict')
    let found=items.filter(r=>(!q.ids||q.ids.includes(r.id)) && Object.entries(q.filter||{}).every(([k,v])=>r[k]===v))
    for(const {field,op,value} of q.where||[]) found=found.filter(r=>({lt:r[field]<value,gt:r[field]>value,ne:r[field]!==value,gte:r[field]>=value,lte:r[field]<=value,eq:r[field]===value})[op])
    const offset=q.offset||0
    return {revision,items:structuredClone(found.slice(offset,offset+q.limit)),total:found.length}
  }}}
  function read(now,input={}) {
    sdk.context.now=now
    return structuredClone(run(input,sdk))
  }
  function propose(now,action,args={}) {
    const active=items.find(r=>r.slot==='active')
    const pair=action==='start'||!active ? {} : {id:active.id,version:active.version}
    return read(now,{action,revision,operationId:randomUUID(),...pair,...args})
  }
  function commit(result) {
    assert.deepEqual(result.proposal,{operation:'commit',input:{revision,records:result.records}})
    const row=structuredClone(result.records[0])
    const idx=items.findIndex(r=>r.id===row.id)
    assert.equal(row.version,items[idx]?.version)
    row.version=(row.version||0)+1
    items[idx<0?items.length:idx]=row
    revision++
    return row
  }
  return {items,read,propose,commit,change:(...args)=>commit(propose(...args)),get revision(){return revision}}
}
