import assert from 'node:assert/strict'
import {test} from 'node:test'
import {randomUUID} from 'node:crypto'
import {library} from './harness.mjs'
import connector from '../component/connectors/tracker.json' with {type:'json'}
import page from '../component/views/tracker.json' with {type:'json'}
import widget from '../component/widgets/current.json' with {type:'json'}
import exportPage from '../component/views/export.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}

function parameters(page,action,{state={},data,row,result}={}) {
  const context={$state:{...page.state,...state},$row:row,$result:result,$data:data,$new:{id:randomUUID()}}
  const source=page.actions.find(e=>e.id===action)
  function resolve(value) {
    if(typeof value==='string' && value.startsWith('$')) {
      const v=value.split('.').reduce((o,k)=>o?.[k],context)
      assert.notEqual(v,undefined,'unresolved '+value)
      return v
    }
    if(Array.isArray(value)) return value.map(resolve)
    if(value && typeof value==='object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,resolve(v)]))
    return value
  }
  return resolve(source.input)
}
test('Widget and Agent read the same timer. No widget writes, no implicit export and no external reads',()=>{
  assert.equal(widget.target,'tracker')
  assert.equal(widget.actions,undefined)
  assert.deepEqual(widget.dataSources,[page.dataSources[0]])
  const clock=connector.operations.find(o=>o.id==='current')
  assert.deepEqual(clock.availability,['view','agent','widget'])
  assert.equal(connector.operations.filter(o=>o.availability.includes('widget')).length,1)
  assert.equal(connector.operations.some(o=>o.effects.some(e=>['outbound','execute','delete'].includes(e))),false)
  assert.equal(page.dataSources.some(s=>s.operation==='destination'),false)
  assert.deepEqual(connector.datasets[0].collections[0].unique,['id','slot','lastOperation'])
})
test('Current timer previews show one static local session in three sizes',()=>{
  assert.equal(widget.size,'medium')
  const {version,variants,sample}=widget.widgetPresentation
  assert.equal(version,1)
  assert.deepEqual(variants,{small:{maxRows:1},medium:{maxRows:3},large:{maxRows:6}})
  for(const locale of [en,zh]){
    const label=ref=>locale[ref.slice(6)]
    const rows=sample.rows.map(row=>[label(row.title),label(row.value)])
    assert.deepEqual(rows.slice(0,variants.small.maxRows),[[locale['ui.status.running'],'01:14:36']])
    assert.deepEqual(rows.slice(1),[
      [locale.project,locale===en?'Studio design':'工作室设计'],
      [locale.asOf,'14:14:36 UTC']
    ])
  }
})
test('English and Simplified Chinese label every visible control',()=>{
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort())
  for(const doc of [page,widget,exportPage]) {
    for(const [,key] of JSON.stringify(doc).matchAll(/@l10n:([^"]+)"/g)) {
      assert.ok(en[key]?.trim() && zh[key]?.trim(),key)
    }
  }
})
test('Only eligible transitions resolve and both revisions must match at review',()=>{
  const lib=library(),state={project:'Draft'}
  function action(at,key,blocked) {
    const timer=lib.read(at)
    const data={timer}
    for(const other of blocked) assert.throws(()=>parameters(page,other,{state,data}),/unresolved/)
    const p=lib.read(at,parameters(page,key,{data,state}))
    assert.throws(()=>parameters(page,'confirm'),/unresolved/)
    assert.deepEqual(parameters(page,'confirm',{result:p}),p.proposal.input)
    lib.commit(p)
    return p
  }
  action('2026-06-12T08:00:00Z','begin',['pause','resume','stop'])
  action('2026-06-12T08:05:00Z','pause',['begin','resume'])
  action('2026-06-12T08:10:00Z','resume',['begin','pause'])
  const result=action('2026-06-12T08:15:00Z','stop',['begin','resume'])
  assert.equal(result.seconds,600)
  const records=lib.read(result.at,{archived:false})
  const row=records.items[0]
  const edit=Object.fromEntries(Object.entries(row).map(([k,v])=>['edit'+k,v]))
  const change=parameters(page,'correct',{state:{...edit,editproject:'Other'},data:{records},row})
  lib.commit(lib.read(result.at,change))
  assert.equal(lib.items[0].project,'Other')
  assert.equal(lib.items[0].version,5)
  assert.throws(()=>lib.read(result.at,change),/conflict/)
})
test('Export is bound to the reviewed report, staging descriptor and output handle',()=>{
  const lib=library()
  const at='2026-03-01T20:00:00Z'
  lib.change(at,'manual',{project:'Example',start:'2026-03-01T09:00:00Z',end:'2026-03-01T09:30:00Z'})
  const result=lib.read(at,parameters(exportPage,'report'))
  const stage=parameters(exportPage,'stage',{result})
  assert.equal(stage.params.text,result.csv)
  assert.equal(stage.params.format,'csv')
  assert.throws(()=>parameters(exportPage,'save',{result}),/unresolved/)
  const file={handle:'a'.repeat(64),kind:'staged',name:stage.name}
  const directory='d'.repeat(64)
  assert.deepEqual(parameters(exportPage,'save',{result:{file},data:{dest:{directory}}}),{handle:file,directory,name:stage.name})
})
