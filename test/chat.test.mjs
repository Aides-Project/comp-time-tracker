import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {library} from './harness.mjs'
import manifest from '../component/component.json' with {type:'json'}
import connector from '../component/connectors/tracker.json' with {type:'json'}
import page from '../component/views/tracker.json' with {type:'json'}
import widget from '../component/widgets/current.json' with {type:'json'}
import exportPage from '../component/views/export.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}

const [snapshot,report]=page.chat
const operation=id=>connector.operations.find(o=>o.id===id)
test('Only the tracker projects a snapshot and closed totals without actions, IDs, daily rows or CSV',()=>{
  assert.equal(manifest.minAidesVersion,'0.8.6')
  assert.deepEqual(page.chat,[
    {mode:'summary',connector:'tracker',operation:'current',layout:'text',fields:['status','project','elapsed','asOf','review']},
    {mode:'summary',connector:'tracker',operation:'report',layout:'table',
      fields:['totals.from','totals.through','totals.timeZone','totals.elapsed','totals.overlapSeconds']}
  ])
  for (const item of page.chat) {
    const op=operation(item.operation)
    assert.ok(op.availability.includes('agent'))
    assert.deepEqual(op.effects,['read'])
  }
  for(const id of ['stage','save','destination']) assert.deepEqual(operation(id).availability,['view'])
  assert.equal(widget.chat,undefined)
  assert.equal(exportPage.chat,undefined)
})

test('Both languages distinguish the host estimate, recorded total, idle and clock warnings',()=>{
  const totals=page.layout.flatMap(node=>node.children??[]).find(n=>n.itemsKey==='totals')
  const time=page.layout.find(n=>n.columns?.asOf)
  const status=operation('current').output.properties.status
  assert.deepEqual(status.enum,['idle','running','paused','clock'])
  for(const locale of [en,zh]){
    const label=ref=>locale[ref.slice(6)]
    for(const field of snapshot.fields){
      assert.ok(field==='asOf'?label(time.columns.asOf.label):locale['field.'+field])
    }
    for(const path of report.fields) assert.ok(label(totals.columns[path.split('.')[1]].label))
    for(const state of status.enum) assert.ok(locale['ui.status.'+state])
    assert.notEqual(locale['field.elapsed'],label(totals.columns.elapsed.label))
    assert.ok(label(page.emptyState) && label(page.errorState))
  }
})

test('Read-only snapshots do not advance history, duplicate a timer or count it in reports',()=>{
  const lib=library(), project='Draft'
  const a='2026-02-02T09:00:00Z', b='2026-02-02T09:30:00Z', c='2026-02-02T10:00:00Z'
  const range={period:'week',timeZone:'UTC'}
  assert.equal(lib.read(a).status,'idle')
  const start=lib.propose(a,'start',{project,tags:'private'})
  lib.commit(start)
  assert.throws(()=>lib.commit(start))
  const first=lib.read(b)
  assert.equal(first.elapsed,'00:30:00')
  assert.equal(first.asOf,b)
  assert.equal(lib.read(c).elapsed,'01:00:00')
  assert.equal(lib.read(c,range).totals[0].elapsed,'00:00:00')
  assert.equal(lib.revision,1)
  lib.change(b,'pause')
  assert.equal(lib.read(c).status,'paused')
  assert.throws(()=>lib.change(c,'start',{project}))
  lib.change(c,'stop')
  assert.equal(lib.items.length,1)
  const result=lib.read(c,range)
  assert.deepEqual(result.totals,[{from:'2026-02-02',through:'2026-02-08',timeZone:'UTC',
    elapsed:'00:30:00',seconds:1800,overlapSeconds:0}])
  assert.equal(result.csv,undefined)
  assert.equal(first.status,'running')
  assert.equal(first.elapsed,'00:30:00')
})

test('CLI refuses invalid sources, external actions, refresh and unsupported clients',
  {skip:!process.env.AIDES_COMPONENT_CLI},t=>{
    const dir=mkdtempSync(join(tmpdir(),'tracker-chat-'))
    t.after(()=>rmSync(dir,{recursive:true,force:true}))
    const root=join(dir,'component')
    cpSync(new URL('../component/',import.meta.url),root,{recursive:true})
    const inspect=()=>JSON.parse(execFileSync(process.execPath,
      [process.env.AIDES_COMPONENT_CLI,'inspect',root,'--json'],{stdio:'pipe'}))
    const info=inspect()
    assert.deepEqual(info.hostRequirements,{file:1,format:1,service:1,ecosystemServices:2,chatSummary:1,widgetPresentation:1})
    assert.deepEqual(info.widgetPages,['widgets/current.json'])
    assert.deepEqual(info.chatPages,['views/tracker.json'])
    const reject=()=>assert.throws(inspect,e=>e.status===1 && !!JSON.parse(e.stderr).code)
    const save=chat=>writeFileSync(join(root,'views/tracker.json'),JSON.stringify({...page,chat}))
    for(const patch of [{fields:['items']},{fields:['private']},{operation:'save'},
      {connector:'other'},{action:'stage'},{input:{action:'start'}},{refresh:60}]){
      save([{...snapshot,...patch}])
      reject()
    }
    save(page.chat)
    writeFileSync(join(root,'component.json'),JSON.stringify({...manifest,minAidesVersion:'0.8.2'}))
    reject()
  })
