import {test} from 'node:test'
import assert from 'node:assert/strict'
import {library} from './harness.mjs'
const now='2026-12-01T01:00:00Z'
const entry={project:'Workshop',tags:'notes',start:'2026-01-01T23:50:00Z',end:'2026-01-02T00:10:00Z',breaks:'2026-01-01T23:55:00Z / 2026-01-02T00:05:00Z'}
const range={period:'month',date:'2026-01-02',csv:true}
test('Midnight pause gives 300 seconds on each day and ten minutes in weekly, monthly and CSV totals',()=>{
  const lib=library()
  lib.change(entry.start,'start',{project:entry.project,tags:entry.tags})
  lib.change('2026-01-01T23:55:00Z','pause')
  lib.change('2026-01-02T00:05:00Z','resume')
  lib.change(entry.end,'stop')
  const month=lib.read(now,range)
  assert.deepEqual(month.items.map(r=>[r.day,r.seconds]),[['2026-01-01',300],['2026-01-02',300]])
  assert.equal(month.elapsed,'00:10:00')
  assert.equal(month.csv.trim().split('\r\n').slice(1).reduce((sum,line)=>sum+Number(line.split(',')[4].slice(1,-1)),0),600)
  const week=lib.read(now,{...range,period:'week'})
  assert.equal(week.seconds,month.seconds)
  assert.equal(week.from,'2025-12-29')
  assert.equal(week.through,'2026-01-04')
  const travel=lib.read(now,{...range,timeZone:'Asia/Kathmandu'})
  assert.deepEqual(travel.items.map(r=>[r.day,r.seconds]),[['2026-01-02',600]])
})
test('DST gaps, repeated hours and half-hour changes use elapsed seconds, including exact month edges',()=>{
  for(const [timeZone,start,end,minutes] of [
    ['America/New_York','2026-03-08T00:00:00-05:00','2026-03-09T00:00:00-04:00',23*60],
    ['America/New_York','2026-11-01T00:00:00-04:00','2026-11-02T00:00:00-05:00',25*60],
    ['Australia/Lord_Howe','2026-04-05T00:00:00+11:00','2026-04-06T00:00:00+10:30',24*60+30]
  ]) {
    const lib=library()
    lib.change(now,'manual',{project:'Test',timeZone,start,end})
    const date=start.slice(0,10)
    const report=lib.read(now,{period:'month',date,timeZone})
    assert.deepEqual(report.items.map(r=>[r.day,r.seconds]),[[date,minutes*60]])
  }
})
test('Breaks are free. Overlapping work blocks submission until reviewed and is counted only once',()=>{
  const lib=library()
  lib.change(now,'manual',entry)
  lib.change(now,'manual',{project:'Other',start:'2026-01-01T23:55:00Z',end:'2026-01-02T00:05:00Z'})
  const conflict=lib.propose(now,'manual',entry)
  assert.equal(conflict.overlap,true)
  assert.equal(conflict.proposal,undefined)
  lib.change(now,'manual',{...entry,allowOverlap:true})
  const total=lib.read(now,range)
  assert.equal(total.seconds,1200)
  assert.equal(total.overlapSeconds,600)
})
test('Archived time is excluded, restorable and correctable using the observed version',()=>{
  const lib=library()
  const first=lib.change(now,'manual',entry)
  const {id,version}=first
  const prior=lib.read(now,{archived:false}).items[0]
  assert.equal(prior.breaks,entry.breaks)
  lib.change(now,'archive',{id,version})
  assert.equal(lib.read(now,range).seconds,0)
  assert.equal(lib.read(now,{archived:true}).total,1)
  lib.change(now,'restore',{id,version:2})
  assert.throws(()=>lib.change(now,'correct',{...entry,id,version}))
  const edited=lib.change(now,'correct',{...entry,id,version:3,breaks:'',project:'=A1,"B"',tags:'@team'})
  assert.equal(edited.events.length,4)
  const report=lib.read(now,range)
  assert.equal(report.seconds,1200)
  assert.ok(report.csv.includes('"\'=A1,""B"""'))
  assert.ok(report.csv.includes('"\'@team"'))
})
test('Rejects local timestamps without offsets, impossible or future times, invalid breaks and unknown zones',()=>{
  for(const invalid of [
    {start:'2026-01-01T23:50:00'}, {start:'2025-02-30T00:00:00Z'}, {end:'2027-02-01T10:00:00Z'},
    {breaks:'2026-01-01T23:40:00Z / 2026-01-01T23:55:00Z'}, {timeZone:'Invalid/City'}
  ]) assert.throws(()=>library().change(now,'manual',{...entry,...invalid}))
  assert.throws(()=>library().read(now,{...range,timeZone:'toString'}))
})
