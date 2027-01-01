import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const ts = require('typescript')
// Load the original TS model exactly as used by Next.js.
require.extensions['.ts'] = (module, file) => {
  const source = readFileSync(file, 'utf8')
  module._compile(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file)
}
require.extensions['.tsx']=require.extensions['.ts']
const core=require('../app/focus/core.ts')
const model=require('../app/model.ts')
const {initial,apply,minute,projection,summary,rewards,taskLink,emptyLink}=core
const date='2027-01-01',start=Date.parse(date+'T09:00:00+05:30')
const item={...model.blank('Topic',4,date,'os'),title:'Process synchronization',group:'Operating Systems'}
const plan=model.createUniversalPlan(date,[{name:'GATE',kind:'gate',targetDate:'2027-02-06',dailyHours:2,subjects:[item.group,'CN']},{name:'UPSC',kind:'upsc',targetDate:'2027-06-01',dailyHours:1,subjects:['GS1']}],'Test')
plan.items=[item]
const cmd=(type,opts={})=>({type,...opts})
const begin=(mode='Focus',link=taskLink(item))=>cmd('start',{mode,link})
const act=action=>cmd('control',{action})
function event(s,m,command){return core.eventSchema.parse({at:start+m*minute,id:crypto.randomUUID(),command,expected:s.state.token})}
const step=(s,m,c)=>apply(s,event(s,m,c),plan)
const one=()=>step(step(initial(),0,begin()),25,act('expire'))
test('GATE example counts two focus sessions exactly once across progress, habits and academic metrics',()=>{
 let s=one()
 s=step(step(s,25,begin('Short break')),30,act('expire'))
 s=step(step(s,30,begin()),55,act('expire'))
 const items=projection(s.rows,date),stats=summary(items,s.rows,date)
 assert.deepEqual([stats.today,stats.week,stats.month,stats.all,stats.cycles,s.rows.length],[50,50,50,50,2,2])
 assert.equal(core.percentage(stats.today,120),41.7)
 assert.equal(model.habitData(plan.habits[0],items,date).value(date),50)
 assert.equal(model.subjectStats({...plan,items:[item,...items]})[0].done,0)
 assert.equal(items[0].group,item.group);assert.equal(items[0].relatedTopicId,item.id)
 assert.equal(item.done,'')
 assert.equal(rewards(s.rows,date).xp,60)
})
test('pause, reload, resume, late wake and finish exclude idle time',()=>{
 let s=step(step(initial(),0,begin()),8,act('pause'))
 s=JSON.parse(JSON.stringify(s))
 assert.equal(core.elapsed(s.state.run,start+40*minute),8*minute)
 s=step(step(s,40,act('resume')),200,act('expire'))
 assert.equal(s.rows[0].end,start+57*minute)
 assert.equal(core.total(s.rows[0].spans),25*minute)
 assert.equal(s.state.run,null)
})
test('reset discards, skip saves partial time, stopwatch keeps seconds and never earns a Pomodoro',()=>{
 let s=step(step(initial(),0,begin()),10,act('reset'))
 assert.equal(s.rows.length,0)
 s=step(step(s,12,begin()),12.5,act('skip'))
 assert.equal(core.complete(s.rows[0]),false)
 s=step(step(s,20,begin('Stopwatch')),21,act('finish'))
 assert.equal(s.rows.filter(core.pomodoro).length,0)
 assert.equal(summary(projection(s.rows,date),s.rows,date).today,1.5)
})
test('automatic transitions and 4-round long break never grant credit for unattended intervals',()=>{
 let s=step(initial(),0,cmd('settings',{patch:{autoBreak:true,autoFocus:true}}))
 s=step(s,0,begin())
 for(let i=0;i<4;i++){
  s=step(s,i*30+25,act('expire'))
  assert.equal(s.state.phase,i===3?'Long break':'Short break')
  if(i<3)s=step(s,i*30+30,act('expire'))
 }
 s=step(s,200,act('expire'))
 assert.equal(s.rows.length,4);assert.equal(s.state.run,null);assert.equal(s.state.round,0)
})
test('midnight IST splits actual spans across month and year, excluding a pause',()=>{
 const m=14*60+50
 let s=step(step(initial(),m,begin()),m+8,act('pause'))
 s=step(step(s,m+14,act('resume')),m+31,act('expire'))
 assert.deepEqual([...core.pieces(s.rows[0])],[['2027-01-01',8*minute],['2027-01-02',17*minute]])
 assert.equal(core.dateOf(Date.parse('2026-12-31T18:30Z')),date)
})
test('multiple tabs, offline replay after reopening, overlapping starts and repeated completion',()=>{
 const {replay}=require('../app/focus/sync.ts')
 const base=initial(),a=event(base,0,begin()),s=apply(base,a,plan),b=event(s,25,act('expire'))
 const data=JSON.parse(JSON.stringify({base,pending:[a,b]}))
 const restored=replay(data,plan)
 assert.deepEqual(restored,replay({base:s,pending:[b]},plan))
 assert.throws(()=>apply(restored,b,plan))
 assert.throws(()=>step(s,10,begin()))
 assert.throws(()=>step(restored,10,begin()))
 assert.throws(()=>step(s,1,act('expire')))
})
test('switching goals preserves timer ownership and rejects cross-goal task links',()=>{
 const s=step(initial(),0,begin()),p=model.selectPreparationGoal(plan,5)
 const done=apply(s,event(s,25,act('expire')),p)
 assert.equal(done.rows[0].track,4)
 assert.equal(model.goalItems({...p,items:projection(done.rows,date)}).length,0)
 assert.throws(()=>step(done,30,begin('Focus',{...taskLink(item),track:5})))
 const next=step(done,30,begin('Focus',{...emptyLink(5),group:'GS1'}))
 assert.equal(next.state.round,0)
})
test('history corrections trim time, change attribution and recompute rewards, stale edits fail',()=>{
 const s=one(),row=s.rows[0]
 const edit={session:row.id,prior:row.version,notes:'review',actual:10*minute,link:{...emptyLink(4),group:'CN'}}
 const next=step(s,26,cmd('edit',edit))
 assert.equal(next.rows[0].group,'CN');assert.equal(rewards(next.rows,date).xp,10)
 assert.equal(rewards(next.rows,date).badges[0][2],false)
 assert.throws(()=>step(s,26,cmd('edit',{...edit,actual:26*minute})))
 assert.throws(()=>step(next,27,cmd('edit',edit)))
 const clean=step(next,28,cmd('delete',{session:row.id,prior:next.rows[0].version}))
 assert.equal(summary(projection(clean.rows,date),clean.rows,date).current,0)
 assert.equal(rewards(clean.rows,date).xp,0)
})
test('freezes do not award fake study days and future plans stay pending',()=>{
 const days=['2026-12-30',date]
 assert.equal(core.streaks(days,date).current,1)
 assert.deepEqual(core.streaks(days,date,1),{current:2,best:2,used:1})
 const clean=model.normalizePlan({...plan,items:[{...item,date:'2027-01-02',done:date,actual:25}]},date)
 assert.equal(clean.items[0].done,'')
 assert.equal(clean.items[0].actual,0)
})
test('all ten Pomodoro World destinations render from real data and only the selected plan',()=>{
 const react=require('react'),{renderToStaticMarkup}=require('react-dom/server')
 const World=require('../app/focus/world.tsx').default
 const s=one(),props={today:date,focus:{data:s,confirmed:s,ready:true,status:'Synced'},visible:true,plan:{...plan,items:[...plan.items,...projection(s.rows,date)]}}
 for(const [tab,label] of ['Today’s focus','Study plan','Stopwatch','New task','Himalayan Meditation Room','Brown noise','First Focus','Daily study time','CSV','Save durations'].entries()){
  const out=renderToStaticMarkup(react.createElement(World,{...props,destination:{tab,link:taskLink(item)}}))
  assert.ok(out.includes(label),label);assert.ok(!out.includes('GS1'))
 }
})
test('owner checks, conditional writes and idempotent retries through the authenticated focus route',async()=>{
 const owner=crypto.randomUUID(),stranger=crypto.randomUUID()
 const db={plans:[{owner,data:plan}],focus_state:[],focus_sessions:[],focus_receipts:[]}
 const client={from(name){
  let records=db[name]
  const query={
   select(){return query},eq(key,value){records=records.filter(r=>r[key]===value);return query},
   maybeSingle(){return {data:records[0]}},order(){return query},range(a,b){return {data:records.slice(a,b+1)}}
  }
  return query
 },rpc(name,args){
  assert.equal(name,'focus_commit');assert.equal(args.p_owner,owner)
  assert.equal(args.p_rev,db.focus_state[0]?.revision??0)
  db.focus_receipts.push({owner,event_id:args.p_event})
  db.focus_state=[{state:args.p_state,revision:args.p_rev+1,owner}]
  if(args.p_remove)db.focus_sessions=db.focus_sessions.filter(r=>r.id!==args.p_remove)
  if(args.p_row)db.focus_sessions.push({owner,id:args.p_row.id,data:args.p_row})
  return {data:'saved'}
 }}
 let user=null
 for(const [file,exports] of [['server',{authenticatedClient:async()=>({user,client})}],['admin',{adminClient:()=>client}]]){
  require.cache[require.resolve('../lib/supabase/'+file+'.ts')]={exports,loaded:true}
 }
 const {GET,POST}=require('../app/api/focus/route.ts')
 const read=()=>GET(new Request('http://localhost/api/focus?owner='+owner))
 const write=(revision,event)=>POST(new Request('http://localhost/api/focus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner,revision,event})}))
 assert.equal((await read()).status,401)
 const first={...event(initial(),0,begin()),at:Date.now()-2000000}
 user={id:stranger}
 assert.equal((await read()).status,403)
 assert.equal((await write(0,first)).status,403)
 user={id:owner}
 assert.equal((await write(0,{...first,at:Date.now()+90000})).status,422)
 assert.equal((await write(0,first)).status,200)
 assert.equal(await (await write(0,first)).json(),'duplicate')
 assert.equal((await write(0,{...first,id:crypto.randomUUID()})).status,409)
 const finish={...event(await (await read()).json(),0,act('expire')),at:first.at+25*minute}
 assert.equal((await write(1,finish)).status,200)
 assert.equal(await (await write(1,finish)).json(),'duplicate')
 const snapshot=await (await read()).json()
 assert.equal(snapshot.rows.length,1)
 const r=snapshot.rows[0]
 const remove={...event(snapshot,0,cmd('delete',{session:r.id,prior:r.version})),at:Date.now()}
 assert.equal((await write(2,remove)).status,200)
 assert.equal(await (await write(1,finish)).json(),'duplicate')
 assert.equal((await (await read()).json()).rows.length,0)
 const setting={...event(snapshot,0,cmd('settings',{patch:{room:22,defaultRoom:14,overlay:30}})),at:Date.now()}
 const favourite={...event(snapshot,0,cmd('favourite',{room:22,value:true})),at:Date.now()}
 assert.equal((await write(3,setting)).status,200)
 assert.equal((await write(4,favourite)).status,200)
 assert.equal(await (await write(4,favourite)).json(),'duplicate')
 const saved=(await (await read()).json()).state.prefs
 assert.deepEqual([saved.room,saved.defaultRoom,saved.overlay,saved.favouriteRooms],[22,14,30,[22]])
 user={id:stranger}
 assert.equal((await read()).status,403)
 assert.equal((await write(5,setting)).status,403)
})
test('a new, non-overlapping offline run can follow an earlier completed run on another device',()=>{
 const pending=event(initial(),35,begin('Stopwatch'))
 const earlier=one(),rebased=apply(earlier,pending,plan)
 assert.equal(rebased.state.run.id,pending.id)
 assert.throws(()=>apply(earlier,event(initial(),15,begin()),plan))
})
test('habit ring uses completed count, ignores future records and keeps partial measures in details',()=>{
 const react=require('react'),{renderToStaticMarkup}=require('react-dom/server')
 const {HabitStrip}=require('../app/habits.tsx')
 const habits=[120,120,110,0].map((value,i)=>({...plan.habits[0],id:String(i),logs:{[date]:{value},'2027-01-02':{value:120}}}))
 const markup=renderToStaticMarkup(react.createElement(HabitStrip,{plan:{...plan,habits},today:date,open(){}}))
 assert.match(markup,/2 of 4 done today/);assert.match(markup,/50%/)
 assert.equal(model.habitData(habits[0],[],date).complete('2027-01-02'),false)
})
test('custom cycles, break ledger and ETA include breaks without adding study minutes',()=>{
 const prefs={...initial().state.prefs,rounds:2}
 let s=step(initial(),0,cmd('settings',{patch:{rounds:2}}))
 for(const m of [0,30]){
  s=step(step(s,m,begin()),m+25,act('expire'))
  if(!m)s=step(step(s,25,begin('Short break')),30,act('expire'))
 }
 assert.equal(s.state.phase,'Long break')
 assert.equal(s.state.breaks['4|'+date],5*minute)
 assert.equal(core.estimateFinish(start,75,prefs,0),start+95*minute)
 s=step(step(s,55,begin('Long break')),60,act('reset'))
 assert.equal(s.state.breaks['4|'+date],5*minute)
 assert.equal(summary(projection(s.rows,date),s.rows,date).today,50)
 assert.equal(core.preferences.safeParse({...prefs,rounds:0}).success,false)
})
test('weekly freezes reset on Monday, never add study days and cannot bridge two misses in one week',()=>{
 const days=['2026-12-28','2026-12-30','2027-01-01','2027-01-02','2027-01-03','2027-01-05']
 assert.deepEqual(core.streaks(days,'2027-01-05',0,true),{current:4,best:4,used:1})
 assert.equal(core.streaks(['2027-01-02','2027-01-05'],'2027-01-05',0,true).current,2)
})
test('task repeat rolls weekends forward and keeps labels, notes and estimates',()=>{
 const {nextOccurrence}=require('../app/focus/labels.tsx')
 const task={...item,kind:'Task',done:date,repeat:'Weekdays',template:true,deadline:'2027-01-02',actual:10,labels:[{name:'Revise',color:'#00aa55'}]}
 const next=model.entry.parse(nextOccurrence(task,date,'new'))
 assert.deepEqual([next.date,next.deadline,next.done,next.actual,next.template],['2027-01-04','2027-01-05','',0,false])
 assert.deepEqual(next.labels,task.labels)
 assert.equal(nextOccurrence({...task,done:''},date,'new'),null)
})
test('media links accept supported providers and exclude lookalike hosts, credentials and non-HTTPS URLs',()=>{
 const {embed}=require('../app/focus/media.tsx')
 assert.equal(embed('https://youtu.be/abcdefghijk?si=a').src,'https://www.youtube-nocookie.com/embed/abcdefghijk')
 assert.equal(embed('https://open.spotify.com/playlist/abcdefghijklmnopqrstuv').provider,'Spotify')
 for(const url of ['https://youtube.com.example.org/watch?v=abcdefghijk','http://youtu.be/abcdefghijk','https://a@youtu.be/abcdefghijk','javascript:void(0)'])assert.equal(embed(url),null)
})
test('guest import is scoped, preserves fractions, skips repeats and cannot grant verified rewards',()=>{
 const {preview}=require('../app/focus/backup.tsx')
 const at=Date.parse('2025-12-31T23:59:30+05:30')
 const s={...one().rows[0],start:at,end:at+65000,spans:[[at,at+65000]]}
 const file={format:'s108-focus-1',name:'Example',track:4,prefs:initial().state.prefs,items:[{...item,id:'new-task',kind:'Task'}],rows:[s],links:[]}
 const other={...plan,activeGoalId:5}
 const first=preview(file,other,[],date)
 assert.equal(first.count,3)
 assert.equal(first.next.items.filter(i=>i.track===5).length,3)
 assert.equal(Math.round(first.minutes*60),65)
 assert.equal(preview(file,first.next,[],date).count,0)
 assert.equal(preview(file,other,[s],date).count,1)
 assert.equal(rewards([],date).xp,0)
 assert.throws(()=>preview({...file,rows:[{...s,spans:[[at,at+100000]]}]},other,[],date))
 assert.throws(()=>preview({...file,items:[{...item,id:'focus:fake'}]},other,[],date))
})
test('study goal meter displays two decimal places where needed',()=>{
 const react=require('react'),{renderToStaticMarkup}=require('react-dom/server')
 const {Meter}=require('../app/focus/stats.tsx')
 assert.match(renderToStaticMarkup(react.createElement(Meter,{name:'Daily',value:50,max:240})),/20.83%/)
})
test('offline shell caches guest assets and audio ranges while bypassing private APIs',async()=>{
 const {runInNewContext}=await import('node:vm')
 const listeners={},cache=new Map(),origin='https://example.test'
 const store={
  match:async key=>cache.get(key)?.clone(),
  add:async key=>cache.set(key,new Response('asset')),
  put:async(key,res)=>cache.set(key,res)
 }
 const caches={open:async()=>store,match:store.match}
 runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{
  self:{addEventListener:(name,cb)=>listeners[name]=cb},caches,URL,Response,location:{origin},
  fetch:async(path,options)=>{
   if(path==='/timer'){
    assert.equal(options.credentials,'omit')
    return new Response('<script src="/_next/static/chunks/example.js"></script>',{headers:{'content-type':'text/html'}})
   }
   if(typeof path==='string'&&path.endsWith('.webp'))return new Response('webp')
   if(typeof path==='string'&&path.endsWith('.mp3'))return new Response('abcdef')
   throw Error('offline')
  }
 })
 await new Promise(resolve=>listeners.message({data:'cache-guest',waitUntil:resolve}))
 assert.ok(cache.has('/timer')&&cache.has('/_next/static/chunks/example.js'))
 const request=(path,mode='navigate',range='')=>{
  let pending
  listeners.fetch({request:{url:origin+path,method:'GET',mode,headers:new Headers(range?{range}:{})},respondWith:v=>pending=v})
  return pending
 }
 for(const path of ['/api/focus','/api/planner','/api/journal','/auth/callback','/login','/timer?private=1'])assert.equal(request(path),undefined)
 assert.match(await (await request('/timer')).text(),/example.js/)
 for(const file of ['/focus/room22.webp','/focus/room22-sm.webp'])assert.equal(await (await request(file,'same-origin')).text(),'webp')
 const partial=await request('/focus/lofi.mp3','same-origin','bytes=1-3')
 assert.equal(partial.status,206)
 assert.equal(await partial.text(),'bcd')
 assert.equal(await (await request('/focus/lofi.mp3','same-origin')).text(),'abcdef')
})

test('all original room IDs and ten local responsive backgrounds work with old and new preferences',async()=>{
 const {catalogue,roomImage,originalRoom}=require('../app/focus/rooms.ts')
 assert.equal(originalRoom,3)
 assert.equal(core.rooms[originalRoom],'Mountain Retreat')
 assert.deepEqual(core.rooms.slice(0,14),['Japanese Zen Garden','Cozy Library','Rainy Night','Mountain Retreat','Space Station','Cyberpunk City','Forest Cabin','Beach Sunset','Himalayan Meditation Room','Minimal Workspace','Cloud Sea','Summit Trail','Misty Castle','Window Seat'])
 assert.equal(new Set(core.rooms).size,24)
 const ids=catalogue.map((_,i)=>i)
 for(const id of ids){
  const read=small=>readFileSync(new URL('../public'+roomImage(id,small),import.meta.url))
  if(id<14){assert.match(read(false).toString(),/<svg/);continue}
  const source=read(false),thumbnail=read(true)
  for(const buffer of [source,thumbnail])assert.equal(buffer.toString('ascii',8,12),'WEBP')
  assert.ok(thumbnail.length<source.length)
 }
 const prefs=initial().state.prefs
 assert.deepEqual(core.preferences.parse(prefs),prefs)
 assert.ok(core.preferences.safeParse({...prefs,room:23,defaultRoom:0,favouriteRooms:ids}).success)
 for(const patch of [{room:-1},{room:24},{defaultRoom:24},{favouriteRooms:[24]},{overlay:101}]){
  assert.equal(core.preferences.safeParse({...prefs,...patch}).success,false)
 }
})
test('room changes during focus, deep work, group rounds and stopwatch preserve audio, pauses and recorded progress',()=>{
 for(const [mode,length,group] of [['Focus',25,false],['Focus',90,false],['Focus',25,true],['Stopwatch',12,false]]){
  const change=patch=>cmd('settings',{patch})
  const volumes=core.sounds.map((_,i)=>i*5)
  let s=step(initial(),0,change({room:14,defaultRoom:14,volumes,focus:group?90:length,station:'Terrace',master:72}))
  s=step(s,0,{...begin(mode),...(group?{roomMinutes:25}:{})})
  const active=s.state
  s=step(s,1,change({room:23,brightness:60,blur:10,overlay:30}))
  assert.deepEqual(s.state.run,active.run)
  assert.equal(s.state.token,active.token)
  assert.equal(s.state.last,active.last)
  s=step(s,4,act('pause'))
  s=step(s,5,change({room:19}))
  s=JSON.parse(JSON.stringify(s))
  assert.equal(s.state.prefs.room,19)
  assert.equal(s.state.run.since,0)
  s=step(s,7,act('resume'))
  s=step(s,length+3,act(mode==='Stopwatch'?'finish':'expire'))
  const p=s.state.prefs
  assert.deepEqual([p.room,p.defaultRoom,p.volumes,p.master,p.station],[14,14,volumes,72,'Terrace'])
  assert.equal(s.rows.length,1)
  assert.equal(core.total(s.rows[0].spans),length*minute)
  assert.equal(summary(projection(s.rows,date),s.rows,date).today,length)
  s=step(s,length+4,change({room:3,defaultRoom:null}))
  assert.equal(s.state.prefs.defaultRoom,null)
  assert.equal(s.state.prefs.room,3)
 }
})
test('favourites replay against a newer selection without losing other devices’ stars',()=>{
 const base=initial(),star=(room,value=true)=>cmd('favourite',{room,value})
 const queued=event(base,1,star(21))
 let s=step(base,0,star(14))
 s=step(s,1,cmd('settings',{patch:{room:23}}))
 s=apply(apply(s,queued,plan),queued,plan)
 assert.deepEqual(s.state.prefs.favouriteRooms,[14,21])
 assert.equal(s.state.prefs.room,23)
 assert.deepEqual(step(s,2,star(14,false)).state.prefs.favouriteRooms,[21])
 assert.equal(base.state.prefs.favouriteRooms,undefined)
})
test('timer views and the Focus Rooms gallery use the selected local image and preserve controls',()=>{
 const react=require('react'),{renderToStaticMarkup}=require('react-dom/server')
 const World=require('../app/focus/world.tsx').default
 const s=step(initial(),0,cmd('settings',{patch:{room:22,defaultRoom:19,favouriteRooms:[23]}}))
 const render=tab=>renderToStaticMarkup(react.createElement(World,{today:date,focus:{data:s,confirmed:s,ready:true,status:'Synced'},visible:true,plan,destination:{tab,link:taskLink(item)}}))
 for(const tab of [0,1,2]){
  const html=render(tab)
  assert.match(html,/room22\.webp/)
  assert.match(html,/Change room/)
 }
 const html=render(4)
 assert.equal((html.match(/class="pw-thumb"/g)||[]).length,24)
 assert.equal((html.match(/loading="lazy"/g)||[]).length,24)
 assert.match(html,/Preview Sri Vidya/)
 assert.match(html,/Set as Default/)
 assert.match(html,/Reset to original/)
 assert.match(html,/Dark overlay/)
})
