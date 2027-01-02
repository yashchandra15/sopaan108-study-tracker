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
const model=require('../app/model.ts'), core=require('../app/focus/core.ts'), m=require('../app/metrics.ts')
const {buddyLists}=require('../app/community/model.ts')
const today='2027-01-01'
const create=(kind='gate-cse')=>model.createUniversalPlan(today,[{...model.newGoalDraft(kind),targetDate:'2027-02-06',name:'My goal'}],'Student')
test('countdown separates dates from horizon',()=>{
 assert.deepEqual(['2027-02-06','2027-01-02',today,'2026-01-01',''].map(d=>m.countdown(d,today)),['36 days left','1 day left','Target today','Target passed','Set target date'])
})
test('format small fractions, units, denominator and plural',()=>{
 assert.deepEqual([30,60,90.413,480].map(m.compactTime),['30m','1h','1h 30m','8h'])
 assert.deepEqual([18.84,50,100,Infinity,NaN].map(n=>m.percentage(n)),[18.8,50,100,0,0])
 assert.equal(m.percentage(100,0),0);assert.equal(m.quantity(1,'task'),'1 task')
})
test('official topics keep identity through same-name personal additions and removal',()=>{
 for(const kind of ['gate-cse','nabard','custom','upsc','banking','ssc','placements','coding']){
 const p=create(kind),a=model.syllabusCounts(p)
 p.items.push({...model.blank('Topic',4,'','personal'),title:p.items[0]?.title||'Topic',group:p.items[0]?.group||'',done:today})
 const b=model.syllabusCounts(p)
 assert.deepEqual(a.official,b.official);assert.equal(b.combined.total,a.combined.total+1)
 assert.equal(b.personal.done,1);p.items.pop();assert.deepEqual(model.syllabusCounts(p),a)
 }
})
test('timer fragments accumulate once with a configurable minimum and no manual or future credit',()=>{
 const s=(id,min)=>({id,track:4,spans:[[Date.parse(today),Date.parse(today)+min*60000]]})
 const one=s('a',5),two=s('b',10)
 two.spans=two.spans.map(span=>span.map(t=>t+360000))
 const items=core.projection([one,two,two],today)
 assert.equal(items.length,2);assert.equal(core.summary(items,[],today).current,1)
 assert.equal(core.summary(items,[],today,0,false,16).current,0)
 assert.equal(core.summary([items[0],{...items[1],id:'manual'},{...items[1],done:'2027-01-02'}],[],today).remaining,10)
})
test('calendar splits at midnight including DST days',()=>{
 const a=Date.parse('2027-03-14T04:55Z'),b=Date.parse('2027-03-15T04:05Z')
 assert.deepEqual([...core.pieces({spans:[[a,b]]},'America/New_York').values()].map(n=>n/60000),[5,1380,5])
 assert.equal(core.dateOf(a,'Asia/Kolkata'),'2027-03-14')
})
test('one card per stable profile including accepted and pending',()=>{
 const me={studentId:'a',handle:'student'}
 assert.deepEqual(buddyLists({friends:[{...me,accepted:true}],students:[me,me]},true),{matches:[me],others:[]})
})
const recovery=require('../app/recovery.ts')
test('capacity excludes rest days and safely handles missing days',()=>{
 assert.equal(recovery.capacity(700,1.51,36,8).shortfall,410.49)
 assert.equal(recovery.capacity(10,0,0,2).average,null)
 assert.equal(recovery.outlook(create('custom'),today,[0,1,2,3,4,5,6]).working,0)
})
test('backlog respects capacity, protects existing dates, completed tasks and later changes',()=>{
 const p=create('custom');p.goals[0].targetDate='2027-01-05'
 p.items=['2026-12-01',today,'',''].map((date,k)=>({...model.blank('Task',4,date,String(k)),title:'Work',minutes:45,done:k===3?today:''}))
 const r=recovery.recover(p,today,recovery.strategies[1],[6],1,true)
 assert.equal(r.moves.length,1);assert.equal(r.moves[0].assigned,'2027-01-03')
 assert.equal(r.deferred.length,1)
 const next=recovery.moveTasks(p,r.moves)
 assert.equal(model.planner.safeParse(next).success,true)
 assert.deepEqual(recovery.moveTasks(next,r.moves,true).items,p.items)
 next.items[0].done=today
 assert.equal(recovery.moveTasks(next,r.moves,true).items[0].done,today)
})
const reporting=require('../app/reporting.ts')
test('no attempts are missing evidence, never zero mocks',()=>{
 const p=create('custom')
 assert.equal(reporting.readiness(p,today).score,null)
 p.items.push({...model.blank('Mock test',4,today,'mock'),title:'Exam',score:'45/60',done:today})
 assert.equal(reporting.readiness(p,today).score,75)
})
test('report and heatmap agree with midnight split and ignore the future',()=>{
 const p=create('custom'),start=Date.parse(today+'T18:00Z')
 const rows=[{track:4,id:'timer',mode:'Focus',start,end:start+3000000,planned:3000000,spans:[[start,start+3000000]]}]
 p.items=core.projection(rows,'2027-01-02')
 assert.equal(reporting.activity(p,rows,today).size,1)
 assert.equal(reporting.weekly(p,rows,today).n,30)
 assert.equal(reporting.weekly(p,rows,'2027-01-02').n,50)
 assert.deepEqual([0,15,60,200,310].map(reporting.intensity),[0,1,2,3,4])
})
const {quiet,remindersAt}=require('../app/focus/reminders.ts')
test('quiet hours across midnight and opt-in reminders',()=>{
 assert.ok(quiet('00:01','22:00','07:00'));assert.ok(!quiet('07:00','22:00','07:00'))
 const g=create('custom').goals[0],p=core.initial().state.prefs
 assert.deepEqual(remindersAt(p,[],g,today,'18:00',90,15),[])
 assert.equal(remindersAt({...p,streakReminder:true},[],g,today,'18:00',90,15).length,1)
})
test('a replayed 50-minute session updates every personal total once and leaves the task open',()=>{
 const p=create('custom'),start=Date.parse(today+'T08:00Z')
 const task={...model.blank('Task',4,today,'task'),title:'Review notes',group:'Logic'}
 const s={track:4,id:'one',group:task.group,task:task.id,title:task.title,mode:'Focus',start,
  end:start+3300000,planned:3000000,spans:[[start,start+1200000],[start+1500000,start+3300000]]}
 const rows=[s,s]
 p.items=[task,...core.projection(rows,today)]
 const stats=core.summary(p.items,rows,today)
 assert.deepEqual([stats.today,stats.week,stats.month,stats.current,stats.cycles],[50,50,50,1,1])
 assert.equal(model.linkedDays({track:4,link:'study',kind:'Measure'},p.items)[today],50)
 assert.equal(reporting.activity(p,rows,today).get(today).subjects.get('Logic'),50)
 const report=reporting.weekly(p,rows,today)
 assert.deepEqual([report.n,report.tasks,report.cycles,task.done],[50,0,1,''])
})
test('trailing year includes leap day and cleared reminder fields survive sync',()=>{
 assert.equal(m.trailingYear('2024-02-29'),'2023-03-01')
 assert.equal(m.trailingYear('2025-02-28'),'2024-02-29')
 const saved=core.preferences.partial().parse(JSON.parse(JSON.stringify({quietFrom:'',quietUntil:''})))
 assert.deepEqual(saved,{quietFrom:'',quietUntil:''})
 assert.equal(core.preferences.partial().safeParse({quietFrom:'25:99'}).success,false)
})
