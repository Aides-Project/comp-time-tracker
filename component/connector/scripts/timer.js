// All instants come from the host, except explicit historical corrections.
// A snapshot never writes a heartbeat. Only the host can commit the proposal.
function check(ok, message) {
  if (!ok) throw Error(message)
}
function instant(text) {
  const match = /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(text)
  check(match && Number.isFinite(Date.parse(text)) &&
    new Date(match[1]+'T00:00:00Z').toISOString().slice(0,10) === match[1], 'Use an ISO timestamp with offset')
  return Date.parse(text) / 1000
}
function iso(seconds) {
  return new Date(seconds * 1000).toISOString().replace('.000Z','Z')
}
function duration(seconds) {
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(n=>String(n).padStart(2,'0')).join(':')
}
function spans(row, now) {
  let cursor = instant(row.start)
  const end = row.end ? instant(row.end) : now
  const work = []
  for (const pause of row.pauses) {
    const from = instant(pause.start)
    const to = pause.end ? instant(pause.end) : end
    check(cursor <= from && from <= to && to <= end, 'Review the clock and breaks')
    if (cursor < from) work.push([cursor,from])
    cursor = to
  }
  check(cursor <= end, 'Clock went backwards')
  if (cursor < end) work.push([cursor,end])
  return work
}
function elapsed(row, now) {
  return spans(row,now).reduce((sum,[start,end])=>sum+end-start,0)
}
function paused(row) {
  return row.pauses.length > 0 && !row.pauses[row.pauses.length-1].end
}
function current(sdk, now) {
  const {items,revision} = sdk.storage.query('sessions',{filter:{slot:'active'},limit:1})
  const row = items[0]
  if (!row) return {revision,items:[],status:'idle',asOf:iso(now)}
  const {id,version,project,start,timeZone} = row
  const changed = instant(row.events[row.events.length-1].at)
  const skew = changed > now || instant(start) > now
  const status = skew ? 'clock' : paused(row) ? 'paused' : 'running'
  const seconds = elapsed(row,Math.max(now,changed))
  const item = {id,version,project,start,timeZone,status,seconds,elapsed:duration(seconds),
    asOf:iso(now),review:skew || now-changed >= 8*3600}
  return {...item,revision,items:[item]}
}
function label(value) {
  check(typeof value === 'string' && value.trim() && !/[\x00-\x1f\x7f]/.test(value),'Check project or tag')
  return value.trim()
}
function prepare(input, sdk, now) {
  const {action,operationId,revision,id,version} = input
  const at = iso(now)
  const event = {action,operationId,at}
  const query = args => sdk.storage.query('sessions',{...args,revision,limit:1}).items[0]
  let row
  if (action === 'start') {
    check(!query({filter:{slot:'active'}}) && !query({ids:[operationId]}),'Already started')
    row = {id:operationId,slot:'active',project:label(input.project),
      tags:(input.tags || '').trim() ? label(input.tags) : '',start:at,end:'',
      timeZone:sdk.context.timeZone,pauses:[],events:[]}
  } else {
    row = query({ids:[id]})
    check(row && row.version === version && row.slot === 'active','Timer changed')
    check(!row.events.some(e=>e.operationId === operationId),'Already applied')
    check(now >= instant(row.events[row.events.length-1].at),'Review clock before continuing')
    if (action === 'pause') {
      check(!paused(row),'Already paused')
      row.pauses.push({start:at,end:''})
    } else if (action === 'resume') {
      check(paused(row),'Not paused')
      row.pauses[row.pauses.length-1].end = at
    } else {
      check(action === 'stop','Unknown action')
      if (paused(row)) row.pauses[row.pauses.length-1].end = at
      row.end = at
      row.slot = row.id
    }
  }
  row.events.push(event)
  row.lastOperation = operationId
  const seconds = elapsed(row,now)
  const records = [row]
  return {revision,records,seconds,elapsed:duration(seconds),project:row.project,
    at,proposal:{operation:'commit',input:{revision,records}}}
}
function main(input,sdk) {
  const now = instant(sdk.context.now)
  return input.action ? prepare(input,sdk,now) : current(sdk,now)
}
