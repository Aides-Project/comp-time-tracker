import assert from 'node:assert/strict'
import {test} from 'node:test'
import manifest from '../component/component.json' with {type:'json'}
import page from '../component/views/toggl.json' with {type:'json'}
import local from '../component/views/tracker.json' with {type:'json'}
import connector from '../component/connectors/toggl.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}

test('Time libraries, exports and the dashboard remain local and have no Toggl dependency',()=>{
  assert.equal(manifest.id,'time-tracker')
  assert.deepEqual(manifest.views.map(v=>v.id),['tracker','export','toggl'])
  for (const v of [...manifest.views,...manifest.widgets,...manifest.skills]) {
    assert.deepEqual(v.requires,[v.id==='toggl'?'connector:toggl':'connector:tracker'])
  }
  assert.deepEqual(local.dataSources.map(v=>v.operation),['current','history'])
  assert.equal(local.layout[1].target,'toggl')
  assert.equal(page.layout[1].target,'tracker')
  assert.deepEqual(page.dataSources,[])
  assert.equal(page.chat,undefined)
  assert.deepEqual(connector.connections,[{id:'toggl',origin:'https://api.track.toggl.com'}])
  for (const op of connector.operations) {
    assert.deepEqual(op.availability,op.id==='summary'?['view','agent']:['view'])
    assert.equal(op.execution.profile.id,'toggl')
    assert.deepEqual(op.resources,['project'])
    assert.equal(op.input.additionalProperties,false)
    assert.equal(op.output.additionalProperties,false)
    assert(!('resource' in op.input.properties))
    assert.deepEqual(op.effects,[op.execution.action,'outbound'])
  }
  const summary=connector.operations.find(o=>o.id==='summary')
  assert.deepEqual(Object.keys(summary.output.properties),['source','from','until','closed','seconds','unfinished','basis'])
})

test('Each change consumes only its own preview. Open and export run from explicit buttons',()=>{
  const actions = new Map(page.actions.map(a=>[a.id,a]))
  const controls = page.layout.flatMap(n=>n.children??n).flatMap(n=>n.children??n)
  for (const mode of ['start','manual','stop','edit']) {
    const preview=actions.get('review'+mode), commit=actions.get('commit'+mode)
    assert.equal(preview.operation,'review')
    assert.equal(preview.input.mode,mode)
    assert.equal(commit.operation,mode)
    assert.equal(commit.input.pin,'$result.'+mode+'Pin')
    if (mode==='edit'||mode==='stop') {
      assert.equal(commit.input.version,'$result.version')
      assert.equal(commit.input.entry,'$result.entry')
    }
    for (const [key,field] of Object.entries(commit.input)) {
      if(field.startsWith('$state')) assert.equal(preview.input[key],field)
    }
  }
  for (const id of actions.keys()) assert(controls.find(n=>n.type==='button' && n.action===id),id)
  for (const id of ['compare','open']) assert.equal(actions.get(id).operation,id)
  assert.equal(controls.find(n=>n.type==='result' && n.action==='compare').itemsKey,'items')
  assert.deepEqual(controls.find(n=>n.type==='result' && n.action==='open').fields,['link'])
  for(const [,key] of JSON.stringify(page).matchAll(/@l10n:([^"]+)"/g))
    assert.ok(en[key]?.trim() && zh[key]?.trim(),key)
})
