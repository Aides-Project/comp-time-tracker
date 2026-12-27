// Isolated macOS development only. All workspace state, proof and grants below
// belong to our fresh loopback server, never to an existing Aides installation.
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync,realpathSync} from 'node:fs'
import {join,resolve,isAbsolute,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {createServer} from 'node:net'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const cli=process.env.AIDES_COMPONENT_CLI
assert(cli && isAbsolute(cli))
const moduleURL=(name:string)=>pathToFileURL(join(dirname(cli),'lib',name+'.mts')).href
const {archive,sha256,unzip}=await import(moduleURL('archive'))
const {validate}=await import(moduleURL('validator'))
const {planWidgetPlacement,checkWidgetPlacement}=await import(moduleURL('isolated'))

const [path,oldPath]=process.argv.slice(2)
const executable=process.env.AIDES_DEBUG_SERVER
assert(path && executable && isAbsolute(executable),'Set AIDES_DEBUG_SERVER to an absolute debug AidesServer executable. Pass a verified ZIP.')
function verified(path:string){
  const zip=archive(path)
  assert.equal(sha256(zip),readFileSync(path+'.sha256','utf8').trim().split(/\s+/)[0])
  const files=unzip(zip)
  return {...validate(files),files,zip:zip.toString('base64')}
}
const current=verified(path)
const previous=oldPath?verified(oldPath):undefined
if(previous){
  assert.equal(previous.manifest.id,'time-tracker')
  assert.equal(previous.manifest.version,'1.1.0')
  // Compare declarations across the directory move without modifying either archive.
  const legacy=structuredClone(previous.connectors[0])
  const timerPath=(pkg:typeof current)=>dirname(pkg.manifest.connectors[0].entry)+'/scripts/timer.js'
  const oldTimer=timerPath(previous),newTimer=timerPath(current)
  assert(previous.files.has(oldTimer))
  assert.deepEqual(previous.files.get(oldTimer),current.files.get(newTimer))
  for(const op of legacy.operations) {
    if(op.execution?.script===oldTimer) op.execution.script=newTimer
  }
  assert.deepEqual(legacy,current.connectors[0])
}
assert.equal(current.manifest.id,'time-tracker')
const dir=realpathSync(mkdtempSync(join(tmpdir(),'aides-host-')))
const data=join(dir,'workspace')
const listener=createServer().listen(0,'127.0.0.1')
await once(listener,'listening')
const address=listener.address()
assert(address&&typeof address!=='string')
const env={PATH:'/usr/bin:/bin:/usr/sbin:/sbin',HOME:dir,TMPDIR:dir,AIDES_DATA_DIR:data,AIDES_TEST_COMPONENT_ROOT:data,
  AIDES_MODEL_CACHE_DIR:join(dir,'weights'),AIDES_HOST:'127.0.0.1',AIDES_PORT:String(address.port)}
listener.close()
await once(listener,'close')
let child=spawn(resolve(executable),['serve'],{env,cwd:dir,stdio:'ignore'})
let stopped=once(child,'exit').catch(()=>[])
const interrupt=()=>child.kill('SIGTERM')
process.once('SIGINT',interrupt)
process.once('SIGTERM',interrupt)
let token=''
async function call(route:string,body?:unknown){
  const res=await fetch('http://127.0.0.1:'+address.port+'/api/v1/'+route,{
    redirect:'error',signal:AbortSignal.timeout(10000),method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})}
  })
  if (!res.ok) {
    const reason = (await res.json()).reason
    throw Error(route+' '+(body as any)?.action+' returned '+res.status+' '+reason)
  }
  return res.json() as Promise<any>
}
try {
  for(let attempt=0;;attempt++){
    assert(child.exitCode===null&&child.pid&&attempt<100,'Debug server unavailable')
    if(await call('health').then(v=>v.status==='ok',()=>false)) break
    await delay(100)
  }
  // Synthetic pairing and approval. No consumer account or network endpoint.
  const code=execFileSync(executable,['invite'],{env,cwd:dir,encoding:'utf8'}).trim()
  const pair=await call('pair',{name:'Isolated developer',code}); token=pair.token
  assert(token)
  const area=randomUUID().toUpperCase()
  await call('areas',{name:'Disposable area',icon:'book',id:area})
  const legacyCapabilities={file:1,format:1,service:1,account:1,ecosystemServices:2,chatSummary:1}
  const api=(action:string,fields={})=>call('components/manage',{action,...(['install','connect','rotateAccount','disconnect','catalog','bind','invoke','approve','page'].includes(action)?{hostCapabilities:{...legacyCapabilities,widgetPresentation:1}}:{}),...fields})
  const catalog=()=>api('catalog',{area})
  const edit=async(action:string,fields:object)=>api(action,{revision:(await catalog()).revision,...fields})
  const {workspaceID,installations}=await catalog()
  assert(workspaceID&&!installations.length)
  await assert.rejects(edit('install',{zip:current.zip,hostCapabilities:{file:1,format:1,chatSummary:1,service:1}}),/newer|400|422/)
  assert(!(await catalog()).installations.length)
  console.log('PASS client without ecosystemServices v2 refused before installation')
  let {installation,generation}=await edit('install',{zip:(previous??current).zip})
  assert(installation)
  async function checkPreview(){
    const row=(await api('catalog',{area,localeCapability:3})).installations.find((i:any)=>i.id===installation)
    assert.equal(row.hostRequirements.widgetPresentation,1)
    const {size,widgetPresentation}=JSON.parse(current.files.get('widgets/current.json')!.toString())
    assert.deepEqual(row.widgetTemplates.current,{size,widgetPresentation})
    for(const lang of ['en','zh-Hans']){
      for(const sample of widgetPresentation.sample.rows){
        for(const ref of [sample.title,sample.value]) assert(row.locales[lang][ref.slice(6)])
      }
    }
    const legacy=await api('catalog',{area,localeCapability:3,hostCapabilities:legacyCapabilities})
    assert.equal(legacy.installations[0].widgetTemplates,undefined)
  }
  if(!previous) await checkPreview()
  await edit('join',{area,workspaceID,installation,generation})
  assert.equal((await catalog()).bindings.length,0)
  async function bind(kind:string,entry:string,fields={}){
    await edit('bind',{binding:{area,installation,kind,entry,enabled:true,...fields}})
    const row=(await catalog()).bindings.find((b:any)=>b.kind===kind&&b.entry===entry)
    assert(row)
    return row
  }
  const {mkdirSync,writeFileSync,existsSync}=await import('node:fs')
  const {createHash}=await import('node:crypto')
  const digest=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex')
  const reg=execFileSync(executable,['desktop-proof',workspaceID,pair.deviceID],{env,cwd:dir,encoding:'utf8'}).trim()
  const registered=await call('device-files',{workspace:workspaceID,action:'register',localProof:reg,
    profile:{id:pair.deviceID,enabled:true,alias:'Test',version:1,lastSeen:new Date().toISOString()}})
  assert.equal(registered.board.host,pair.deviceID)
  const output=join(dir,'output')
  for(const f of [output,join(data,'Context')])mkdirSync(f,{recursive:true,mode:0o700})
  const c=current.connectors[0]
  // Mimic the native output picker only inside this new temporary workspace.
  function grant(folder:string,actions:string[],resource=c.resources[0].id,binding?:string){
    const key=randomUUID().toUpperCase()
    const identity=execFileSync('/usr/bin/python3',['-c','import os,sys;s=os.stat(sys.argv[1]);print(f"{s.st_dev}:{s.st_ino}:{s.st_gen}")',folder],{env,cwd:dir,encoding:'utf8'}).trim()
    const pin={root:pathToFileURL(folder+'/').href,identity,size:0}
    const record={pin,actions,resource,binding,installation,area,entry:c.id,issued:Date.now()/1000-978307200}
    writeFileSync(join(data,'Context',key+'.file-grant'),JSON.stringify(record),{mode:0o600,flag:'wx'})
    return key
  }
  const ops=c.operations.map((o:any)=>o.id)
  const {dataset}=await edit('createDataset',{area,installation,entry:'tracker',name:'Timing'})
  const connector=await bind('connector',c.id,{dataset,resources:['destination'],operations:ops,
      fileTokens:{output:grant(output,['create'])}})
  await bind('skill','tracker',{connector:connector.id})
  console.log('PASS install, dataset, scoped output grant and Skill')
  const page=await bind('view','tracker',{connector:connector.id})
  const exp=await bind('view','export',{connector:connector.id})
  const widget=await bind('widget','current',{connector:connector.id})
  const owner=token
  const code2=execFileSync(executable,['invite'],{env,cwd:dir,encoding:'utf8'}).trim()
  const peer=(await call('pair',{name:'Synthetic peer',code:code2})).token
  assert(peer&&peer!==owner)
  const surface=(s:any)=>({area,binding:s.id,version:s.version,presentationVersion:4})
  const request=(s:any,operation:string,input:any={},readOnly=false,requestID=randomUUID().toUpperCase())=>api('invoke',{...surface(s),operation,input,readOnly,requestID,timeZone:'UTC'})
  const read=async(s:any,op:string,args:any={},automatic=false)=>{
    const result=await request(s,op,args,automatic)
    assert.equal(result.status,'ok',op+' '+JSON.stringify(result).slice(0,180))
    return result.data
  }
  const snap=(s=page)=>read(s,'current',{},true)
  const lookup=async(id:string)=>(await read(page,'lookup',{ids:[id]})).items[0]
  const prep=(action:string,revision:number,input:any={})=>read(page,'prepare',{action,revision,operationId:randomUUID(),...input})
  const wait=async({revision,records}:any)=>{
    const w=await request(page,'commit',{revision,records})
    assert.equal(w.status,'waiting','commit received '+w.status)
    return w.approval
  }
  const approve=(approval:string,allow=true,s=page)=>api('approve',{...surface(s),approval,allow})
  async function denied(work:Promise<any>) {
    const result=await work.catch(e=>{assert.match(e.message,/returned (400|403|404|409|422)|commit received (denied|conflict|failed)/);return {status:'rejected'}})
    assert(['denied','failed','conflict','rejected','unavailable','invalid'].includes(result.status),JSON.stringify(result))
  }
  async function commit(p:any) {
    const result=await approve(await wait(p))
    assert.equal(result.status,'ok',JSON.stringify(result))
    assert.equal(result.data.changed,1)
    const fresh=await lookup(p.records[0].id)
    assert.equal(fresh.version,(p.records[0].version||0)+1)
    assert.equal(fresh.lastOperation,p.records[0].lastOperation)
    return fresh
  }
  const pageResult=await api('page',surface(page))
  assert.equal(pageResult.page.presentationVersion,4)
  await denied(api('page',{...surface(page),hostCapabilities:{file:1,format:1}}))
  console.log('PASS legacy client without chatSummary cannot load the new tracker')
  // Place only the newly bound timer. Reauthorization and upgrades must
  // preserve its visibility without a second layout edit.
  const board=await catalog()
  const timer=board.bindings.find((b:any)=>b.id===widget.id)
  assert(timer && timer.installation===installation && timer.area===area &&
    timer.connector===connector.id && timer.version===widget.version)
  const placement=planWidgetPlacement(board,timer,randomUUID().toUpperCase())
  if(placement){
    await assert.rejects(api('page',surface(widget)),/page returned 403 /)
    await assert.rejects(request(widget,'current',{},true),/invoke returned 403 /)
    const receipt=await api('widgetLayout',placement)
    checkWidgetPlacement(await catalog(),placement,receipt)
    console.log('PASS hidden timer denies page and read until verified dashboard placement')
  }
  const liveWidget=(await api('page',surface(widget))).page
  assert.equal(liveWidget.target,'tracker')
  assert.equal(liveWidget.widgetPresentation,undefined)
  assert.equal((await api('page',surface(exp))).page.presentationVersion,4)
  assert.equal((await snap()).status,'idle')
  async function restart(signal:'SIGKILL'|'SIGTERM') {
    // Only ever terminate the disposable child started by this test.
    child.kill(signal)
    await stopped
    child=spawn(resolve(executable),['serve'],{env,cwd:dir,stdio:'ignore'})
    stopped=once(child,'exit').catch(()=>[])
    for(let attempt=0;;attempt++){
      assert(child.exitCode===null&&attempt<100)
      if(await call('health').then(v=>v.status==='ok',()=>false)) break
      await delay(100)
    }
  }
  const project='Project 20'
  const start=await prep('start',0,{project,tags:'Test'})
  assert.equal((await approve(await wait(start),false)).status,'denied')
  assert.equal((await snap(widget)).revision,0)
  console.log('PASS page + widget + export delivery, rejection without writes')
  const first=await prep('start',0,{project})
  const a=await wait(first)
  token=peer
  const second=await prep('start',0,{project:'Peer'})
  const b=await wait(second)
  const r2=approve(b)
  token=owner
  const r1=approve(a)
  const results=await Promise.allSettled([r1,r2])
  const statuses=results.map(r=>r.status==='fulfilled'?r.value.status:String(r.reason))
  assert.equal(statuses.filter(s=>s==='ok').length,1,JSON.stringify(statuses))
  const winner=await snap()
  assert.equal(winner.revision,1)
  assert.equal(winner.status,'running')
  assert.equal((await snap(widget)).id,winner.id)
  assert.equal((await lookup(winner.id)).events.length,1)
  assert(statuses.some(s=>s.includes('409')))
  console.log('PASS paired devices, one success and one conflict')
  const loser=winner.id===first.records[0].id?second:first
  await denied(wait({...loser,revision:1}).then(id=>approve(id)))
  await restart('SIGKILL')
  const reopened=await snap(widget)
  assert.equal(reopened.id,winner.id)
  assert.equal(reopened.status,'running')
  assert.equal(reopened.version,1)
  assert.equal(reopened.revision,1)
  assert(reopened.seconds>=winner.seconds)
  console.log('PASS forced termination and running timer recovery without heartbeats')
  const pause=await prep('pause',1,{id:winner.id,version:1})
  const paused=await commit(pause)
  assert.equal(paused.pauses.length,1)
  const before=await snap(widget)
  assert.equal(before.status,'paused')
  if(previous){
    // Unsigned debug replacements deliberately require fresh grants. Re-enable
    // only the same local operations. Never synthesize a Toggl credential.
    for(const batch of [current,previous,current]){
      const replaced=await edit('install',{installation,zip:batch.zip})
      assert.equal(replaced.installation,installation)
      assert.notEqual(replaced.generation,generation)
      generation=replaced.generation
      const after=await catalog()
      if(batch===current){
        await checkPreview()
        const source=await api('oauthProfiles',{workspaceID,installation,entry:'toggl'})
        assert.deepEqual(source.manualScopes,['entries.read','entries.write'])
      }
      assert(!after.bindings.some((b:any)=>b.entry==='toggl'))
      await denied(request(page,'current',{},true))
      for(const [item,kind,entry,fields] of [
        [connector,'connector','tracker',{dataset,resources:['destination'],operations:ops,fileTokens:{output:grant(output,['create'],'destination',connector.id)}}],
        [page,'view','tracker',{connector:connector.id}],
        [exp,'view','export',{connector:connector.id}],
        [widget,'widget','current',{connector:connector.id}]
      ] as const){
        const live=(await catalog()).bindings.find((b:any)=>b.id===item.id)
        assert(live&&!live.enabled)
        const restored=await bind(kind,entry,{id:item.id,version:live.version,...fields})
        assert.equal(restored.id,item.id)
        Object.assign(item,restored)
      }
      const preserved=await snap(widget)
      assert.equal(preserved.status,'paused')
      assert.equal(preserved.id,before.id)
      assert.equal(preserved.seconds,before.seconds)
      assert.equal(preserved.revision,before.revision)
      console.log('PASS reauthorized local timer, paused session preserved, no remote grants',batch.manifest.version)
    }
  }
  await restart('SIGTERM')
  token=peer
  const restored=await snap()
  assert.equal(restored.id,before.id)
  assert.equal(restored.seconds,before.seconds)
  assert.equal(restored.status,'paused')
  const resumed=await commit(await prep('resume',2,{id:winner.id,version:2}))
  assert.equal(resumed.version,3)
  assert.equal((await snap(widget)).status,'running')
  token=owner
  const stop=await prep('stop',3,{id:winner.id,version:3})
  const done=await commit(stop)
  assert.equal(done.events.length,4)
  assert.equal((await snap(widget)).status,'idle')
  await denied(wait(stop).then(id=>approve(id)))
  await denied(wait({...stop,revision:4}).then(id=>approve(id)))
  assert.equal((await lookup(done.id)).version,4)
  console.log('PASS unique slot guard, pause, restart, cross-device resume, duplicate stop and stale version')
  const manual={project:'Studio',tags:'2026',start:'2026-01-01T23:50:00Z',end:'2026-01-02T00:10:00Z',breaks:'2026-01-01T23:55:00Z / 2026-01-02T00:05:00Z',timeZone:'UTC'}
  const old=await commit(await prep('manual',4,manual))
  assert.equal(old.pauses.length,1)
  const overlap=await prep('manual',5,manual)
  assert(overlap.overlap&&!overlap.records)
  const reportInput={period:'month',date:'2026-01-01',timeZone:'UTC',csv:true}
  const report=await read(exp,'report',reportInput)
  assert.deepEqual(report.items.map((r:any)=>r.seconds),[300,300])
  assert.equal(report.seconds,600)
  assert.equal((await read(page,'report',{...reportInput,period:'week',csv:false})).seconds,600)
  assert.equal(report.csv.split('\r\n').length,4)
  function verifyCSV(bytes:Buffer) {
    const seconds=execFileSync('/usr/bin/python3',['-c',
      'import sys,csv;rows=list(csv.DictReader(sys.stdin));assert len(rows)==2;print(sum(int(r["seconds"]) for r in rows))'],
      {env,cwd:dir,input:bytes,encoding:'utf8'})
    assert.equal(Number(seconds),600)
  }
  verifyCSV(Buffer.from(report.csv))
  console.log('PASS midnight, overlap, weekly, monthly, CSV',report.seconds)
  const dst=await commit(await prep('manual',5,{project:'DST',start:'2026-03-08T00:00:00-05:00',end:'2026-03-09T00:00:00-04:00',timeZone:'America/New_York'}))
  const ny=await read(page,'report',{period:'week',date:'2026-03-08',timeZone:'America/New_York'})
  assert.equal(ny.seconds,82800)
  assert.equal(ny.items.length,1)
  const corrected=await commit(await prep('correct',6,{...manual,id:old.id,version:old.version,project:'Adjusted'}))
  assert.equal(corrected.project,'Adjusted')
  const archived=await commit(await prep('archive',7,{id:old.id,version:2}))
  assert.equal((await read(page,'report',reportInput)).seconds,0)
  assert.equal((await read(page,'history',{archived:true},true)).items[0].id,old.id)
  const recovered=await commit(await prep('restore',8,{id:old.id,version:3}))
  assert.equal(recovered.archived,false)
  assert.equal((await read(page,'history',{archived:false},true)).items.length,3)
  assert.equal((await read(page,'report',reportInput)).seconds,600)
  console.log('PASS DST, correction readback, archive, history and restore')
  const {directory}=await read(exp,'destination',{limit:1},true)
  assert(directory)
  const name='Hours.csv'
  const stage=await request(exp,'stage',{name,params:{text:report.csv,format:'csv'}}).catch(e=>{
    assert.equal(process.env.EXPECT_UNAVAILABLE_DATA,'1')
    assert.match(e.message,/400 Component operation: unavailable/)
    return {status:'unavailable'}
  })
  if(stage.status==='ok') {
    const handle=stage.data.file
    const save=await request(exp,'save',{name,handle,directory})
    assert.equal(save.status,'waiting')
    assert(!existsSync(join(output,name)))
    const receipt=await approve(save.approval,true,exp)
    assert.equal(receipt.data.items[0].status,'ok')
    assert.equal(receipt.data.items[0].digest,digest(join(output,name)))
    const original=digest(join(output,name))
    await denied(request(exp,'save',{name,handle,directory}).then(r=>r.status==='waiting'?approve(r.approval,true,exp):r))
    assert.equal(original,digest(join(output,name)))
    verifyCSV(readFileSync(join(output,name)))
    console.log('PASS H2 transform, H1 create and SHA-256 receipt')
  } else {
    assert.equal(stage.status,'unavailable')
    assert(!existsSync(join(output,name)))
    console.log('LIMIT host data processor unavailable, no write')
  }
  const offers=await api('invoke',{...surface(page),operation:'history',input:{archived:false},source:'records',
    readOnly:true,requestID:randomUUID().toUpperCase(),timeZone:'UTC'})
  assert.equal(offers.recordOffers.length,3)
  assert.deepEqual(offers.recordOffers[0].fields,['project','start','end'])
  assert(!offers.recordOffers.some((r:any)=>r.preview.includes('lastOperation')))
  console.log('PASS explicit Chat projection excludes tags and operation history')
  const other=randomUUID().toUpperCase()
  await call('areas',{name:'Separate area',icon:'book',id:other})
  await edit('join',{area:other,workspaceID,installation,generation})
  await denied(edit('bind',{binding:{area:other,installation,kind:'connector',entry:'tracker',dataset,operations:ops,enabled:true}}))
  const blank=await edit('createDataset',{area:other,installation,entry:'tracker',name:'Private'})
  assert.equal((await api('export',{dataset:blank.dataset})).data.records.sessions?.length||0,0)
  await edit('leave',{area:other,workspaceID,installation,generation})
  const beforeSwitches=await catalog()
  for(const client of [owner,peer]){
    token=client
    for(const enabled of [false,true]){
      await assert.rejects(edit('areaEnabled',{area,workspaceID,enabled}),/areaEnabled returned 409 .*retired/)
      await assert.rejects(edit('componentEnabled',{area,workspaceID,installation,generation,enabled}),
        /componentEnabled returned 409 .*retired/)
    }
  }
  const unchanged=await catalog()
  assert.equal(unchanged.revision,beforeSwitches.revision)
  assert.equal(unchanged.areaEnabled,true)
  assert.deepEqual(unchanged.installations[0].pausedMemberAreas,[])
  assert.deepEqual(unchanged.installations[0].pausedComponentAreas,[])
  assert.equal((await snap()).revision,9)
  assert.equal((await snap(widget)).revision,9)
  console.log('PASS both paired clients reject retired switches without revision or access changes')
  const pending=await wait(await prep('start',9,{project:'Before revocation'}))
  const toggle=async(item:any,enabled:boolean)=>{
    const updated=await bind(item.kind,item.entry,{id:item.id,version:item.version,connector:connector.id,enabled})
    assert.equal(updated.id,item.id)
    assert.equal(updated.enabled,enabled)
    assert.notEqual(updated.version,item.version)
    Object.assign(item,updated)
  }
  token=owner
  const stalePage={...page}
  await toggle(page,false)
  token=peer
  await denied(approve(pending,true,stalePage))
  await denied(request(page,'current',{},true))
  assert.equal((await snap(widget)).revision,9)
  await toggle(widget,false)
  await denied(request(widget,'current',{},true))
  await toggle(page,true)
  token=owner
  await denied(request(stalePage,'current',{},true))
  await denied(request(widget,'current',{},true))
  await denied(approve(pending))
  assert.equal((await snap()).revision,9)
  await toggle(widget,true)
  assert.equal((await snap(widget)).revision,9)
  console.log('PASS independent view and widget toggles invalidate stale access and approval across clients')
  // Only the local workspace receives this randomly generated test credential.
  // No service operations are invoked. Loading the page must not poll Track.
  const credentials={workspaceID,installation,entry:'toggl',declaration:'toggl',method:'token',
    origin:'https://api.track.toggl.com',name:'Fixture',subject:'42',scopes:['entries.read'],secret:randomUUID()}
  token=peer
  await denied(edit('connect',{...credentials,subject:'invalid'}))
  const {connection}=await edit('connect',credentials)
  assert(connection)
  const source={connection,resources:['7-8']}
  await denied(edit('bind',{binding:{...source,area,installation,kind:'connector',entry:'toggl',enabled:true,operations:['start']}}))
  const online=await bind('connector','toggl',{...source,operations:['current','history','summary','open','compare']})
  const remote=await bind('view','toggl',{connector:online.id})
  token=owner
  const metadata=await api('page',surface(remote))
  assert.equal(metadata.page.presentationVersion,4)
  assert.equal(metadata.page.dataSources.length,0)
  assert(!JSON.stringify(metadata).includes(credentials.secret))
  await edit('rotateAccount',{workspaceID,connection,secret:randomUUID(),scopes:['entries.read']})
  await denied(api('page',surface(remote)))
  token=peer
  await edit('disconnect',{workspaceID,connection})
  token=owner
  assert.equal((await snap()).revision,9)
  console.log('PASS paired synthetic Track registration, scope refusal, native page, rotation and disconnection preserve local data')
  await edit('remove',{binding:connector.id})
  await denied(request(page,'current',{},true))
  await edit('leave',{area,workspaceID,installation,generation})
  await edit('uninstall',{installation})
  const backed=(await api('export',{dataset})).data.records.sessions
  assert.equal(backed.length,3)
  assert.equal(backed.find(r=>r.id===old.id).project,'Adjusted')
  assert(!(await catalog()).installations.length)
  console.log('PASS isolated Area, revocation, uninstall with retained records')
}finally{
  if(child.exitCode===null) {
    child.kill('SIGTERM')
    const timer=setTimeout(()=>child.kill('SIGKILL'),5000)
    await stopped
    clearTimeout(timer)
  }
  rmSync(dir,{recursive:true,force:true})
}
