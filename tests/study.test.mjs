import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const require = createRequire(import.meta.url)
const ts = require('typescript')
// Load the original TS model exactly as used by Next.js.
require.extensions['.ts'] = (module, file) => {
  const source = readFileSync(file, 'utf8')
  module._compile(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file)
}
require.extensions['.tsx']=require.extensions['.ts']
const model = require(join(process.cwd(),'app/model.ts'))
const study = require(join(process.cwd(),'app/study.ts'))
const today = '2026-12-29'

test('the seeded legacy plan remains valid with habits and supports JSONB round trips',()=>{
 const p=model.seed(today)
 p.habits=model.starterHabits(today,p.items)
 const roundTrip=JSON.parse(JSON.stringify(p))
 assert.deepEqual(model.planner.parse(roundTrip),roundTrip)
})
test('editable revision suggestions and countdown use IST dates',()=>{
 assert.deepEqual(study.suggested(today),['2026-12-30','2027-01-01','2027-01-05','2027-01-19'])
 assert.equal(study.diffDays(study.examDefault,today),39)
 assert.equal(model.stamp(new Date('2026-12-29T18:30:00Z')),'2026-12-30')
})
test('mock analytics normalize scores and group tagged mistakes',()=>{
 const mock={...model.blank('Mock test',0,today,'mock'),title:'Mock',done:today,score:'42/60',mistakes:[{subject:'DBMS',tag:'Concept',count:2},{subject:'dbms',tag:'Time pressure',count:1}]}
 assert.equal(study.scorePercent('42/60'),70)
 assert.equal(study.scorePercent('12/10'),null)
 const result=study.results([mock])
 assert.equal(result.scores[0].pct,70)
 assert.equal(result.weak[0].total,3)
})
test('calendar export includes an IST alert for future reminders only',()=>{
 const items=[{...model.blank('Revision',0,'2026-12-28','past'),title:'Past review'},{...model.blank('Goal',0,'','goal'),title:'Study goal',deadline:'2027-01-02'}]
 const events=study.reminders(items)
 assert.equal(events.length,2)
 const ics=study.calendar(events,today)
 assert.match(ics,/20270102T033000Z/)
 assert.match(ics,/TRIGGER:-PT15M/)
 assert.doesNotMatch(ics,/Past review/)
})

test('legacy goal and target fallbacks do not mutate data',()=>{
 const old=model.seed(today)
 const before=JSON.stringify(old)
 assert.deepEqual(model.goalOf(old),{kind:'gate'})
 assert.equal(model.targetOf(old),study.examDefault)
 assert.equal(JSON.stringify(old),before)
})
test('onboarding only seeds the chosen track; custom starts empty and validates calendar dates',()=>{
 for(const [kind,track] of [['gate',0],['coding',1],['placements',2]]){
  const p=model.initialPlan(today,{kind},'2027-05-30','Student',()=>crypto.randomUUID())
  assert.ok(p.items.length>0)
  assert.ok(p.items.every(i=>i.track===track&&i.kind==='Topic'&&!i.done&&!i.date&&!i.deadline))
  assert.equal(model.targetOf(p),'2027-05-30')
  assert.deepEqual(model.planner.parse(p),p)
 }
 const g={kind:'custom',name:'CAT'}
 const p=model.initialPlan(today,g,'2027-11-30','Student',()=>crypto.randomUUID())
 assert.deepEqual(p.items,[])
 assert.equal(model.goalTitle(g),'CAT')
 assert.equal(model.planner.safeParse({...p,items:[{...model.blank('Topic',3,today,'new'),title:'My topic'}]}).success,true)
 assert.equal(model.onboardingSchema.safeParse({primaryGoal:g,examDate:'2027-02-30'}).success,false)
 assert.equal(model.onboardingSchema.safeParse({primaryGoal:{kind:'custom',name:''},examDate:'2027-02-28'}).success,false)
})
test('changing goals adds only missing topics and leaves prior progress and logs intact',()=>{
 const old=model.seed(today)
 old.items[0].done=today
 old.habits=model.starterHabits(today,old.items)
 old.habits[0].logs[today]={note:'My note',value:60,photo:'9ade027c-53ee-452d-95d4-53b77a1d4354'}
 const before=JSON.stringify(old)
 assert.deepEqual(model.suggestedTopics({kind:'gate'},today,old.items,()=>crypto.randomUUID()),[])
 const customItem={...model.blank('Topic',3,today,'other'),title:'My topic',done:today,actual:40}
 const custom={...old,primaryGoal:{kind:'custom',name:'Another exam'},items:[...old.items,customItem]}
 const changed={...custom,primaryGoal:{kind:'coding'},examDate:'2027-10-10'}
 assert.deepEqual(model.planner.parse(changed),changed)
 assert.equal(JSON.stringify(old),before)
 assert.equal(model.goalTrack(changed.primaryGoal),1)
 const h={...old.habits[0],link:'exam'}
 assert.equal(model.linkedDays(h,changed.items)[today],40)
})
const {authMessage}=require(join(process.cwd(),'app/auth-errors.ts'))
test('authentication errors give actionable messages without disclosing sign-in email status',()=>{
 for(const code of ['invalid_credentials','email_not_confirmed','user_not_found','user_already_exists']){
  assert.equal(authMessage({code,status:400},'login'),'Incorrect email or password')
 }
 assert.match(authMessage({code:'weak_password'},'signup'),/too weak/)
 assert.match(authMessage({code:'email_exists'},'signup'),/may already exist/)
 assert.match(authMessage({name:'AuthRetryableFetchError'},'login'),/Unable to connect/)
 assert.match(authMessage({status:429},'forgot'),/Too many attempts/)
})

const draft=(kind,name=model.goalNames[kind])=>({...model.newGoalDraft(kind),name,targetDate:'2027-11-30'})
test('all supported examination templates are scoped, editable and never seed fabricated tasks',()=>{
 for(const kind of model.goalKinds){
  const g=draft(kind,kind==='custom'?'My exam':model.goalNames[kind])
  const p=model.createUniversalPlan(today,[g],'Student')
  assert.equal(model.selectedGoal(p).kind,kind)
  assert.deepEqual(model.selectedGoal(p).subjects,model.goalTemplates[kind])
  assert.equal(p.items.length,kind==='nabard'?128:0)
  assert.ok(p.items.every(i=>i.track===p.activeGoalId&&!i.done&&!i.date))
  assert.ok(model.visibleHabits(p).every(h=>h.track===p.activeGoalId))
  assert.deepEqual(model.planner.parse(p),p)
 }
 assert.deepEqual(model.goalTemplates.upsc,['Prelims','Mains','CSAT','Current affairs','Answer writing'])
 assert.deepEqual(model.goalTemplates.ssc,['Quantitative aptitude','English comprehension','General intelligence and reasoning','General awareness'])
 assert.deepEqual(model.goalTemplates.custom,[])
})
test('multiple goals persist selection, scoping and topic progress through refresh',()=>{
 let p=model.createUniversalPlan(today,[draft('gate'),draft('upsc'),draft('ssc')],'Student')
 const [gate,upsc,ssc]=p.goals
 const topic=(g,group,id,done='')=>({...model.blank('Topic',g.id,today,id),group,title:'Study '+group,done})
 p={...p,items:[topic(gate,gate.subjects[0],'g',today),topic(upsc,'Prelims','u',today),topic(upsc,'Prelims','u2'),topic(ssc,'General awareness','s')]}
 p=model.selectPreparationGoal(p,upsc.id)
 assert.deepEqual(model.goalItems(p).map(i=>i.id),['u','u2'])
 assert.equal(model.subjectStats(p)[0].total,2);assert.equal(model.subjectStats(p)[0].done,1)
 const refreshed=model.normalizePlan(model.planner.parse(JSON.parse(JSON.stringify(p))),today)
 assert.equal(model.selectedGoal(refreshed).id,upsc.id)
 assert.equal(model.goalItems(refreshed).length,2)
 const before=JSON.stringify(p.items)
 p=model.updatePreparationGoal(p,upsc.id,{...upsc,name:'UPSC 2028',dailyHours:6,subjects:['Mains']})
 assert.equal(JSON.stringify(p.items),before);assert.equal(p.habits.find(h=>h.id==='study-'+upsc.id).target,240)
 p=model.archivePreparationGoal(p,upsc.id,true)
 assert.equal(model.selectedGoal(p).id,gate.id)
 p=model.archivePreparationGoal(p,upsc.id,false)
 p=model.selectPreparationGoal(p,upsc.id)
 assert.equal(model.goalItems(p).length,2)
 assert.equal(JSON.stringify(p.items),before)
 assert.equal(model.planner.safeParse(p).success,true)
})
test('legacy GATE and custom plans retain all records, phase history and stable IDs',()=>{
 const old=model.seed(today)
 old.items[0].done=today
 old.habits=model.starterHabits(today,old.items)
 old.habits[0].logs[today]={value:60,note:'Journal note'}
 const before=JSON.stringify(old)
 const p=model.normalizePlan(old,today)
 assert.equal(model.selectedGoal(p).kind,'gate')
 assert.deepEqual(p.items,old.items)
 assert.deepEqual(p.habits.map(h=>h.logs),old.habits.map(h=>h.logs))
 assert.equal(JSON.stringify(old),before)
 assert.equal(model.planner.safeParse(p).success,true)
 const custom=model.normalizePlan({...old,primaryGoal:{kind:'custom',name:'My exam'}},today)
 assert.equal(model.selectedGoal(custom).name,'My exam')
 assert.deepEqual(model.goalItems(custom),[])
 assert.deepEqual(model.selectedGoal(custom).subjects,[])
 assert.deepEqual(custom.items,old.items)
})

const catalog=require(join(process.cwd(),'app/exams.ts'))
test('NABARD dataset is complete, source-labelled and imported with stable syllabus IDs',()=>{
 const exam=catalog.examFor('nabard')
 assert.equal(exam.subjects.length,9)
 assert.equal(exam.subjects.flatMap(s=>s.topics).length,128)
 const p=model.createUniversalPlan(today,[model.newGoalDraft('nabard')],'Test')
 assert.equal(p.items.length,128)
 assert.equal(new Set(p.items.map(i=>i.id)).size,128)
 assert.equal(p.items.every(i=>i.track===p.activeGoalId&&i.kind==='Topic'&&i.syllabusTopicId&&!i.done&&!i.actual&&!i.date),true)
 assert.equal(p.goals[0].targetDate,'2027-02-01')
 assert.equal(p.goals[0].examSettings.phaseDates.mains,'2027-03-14')
 assert.equal(model.examProgress(p).targetHours,300)
 assert.equal(model.examProgress(p).total,128)
 assert.equal(model.examProgress(p).percent,0)
 assert.equal(model.missingExamTopics(p.goals[0],p.items).length,0)
 assert.deepEqual(model.planner.parse(JSON.parse(JSON.stringify(p))),p)
 assert.deepEqual(exam.resources.filter(r=>r.year).map(r=>r.year),[2021,2022,2023,2024,2025])
 assert.equal(exam.cutoffHistory.records.length,5)
 assert.ok(exam.cutoffHistory.records.every(r=>Object.keys(r.prelims).length===5&&Object.keys(r.mains).length===5&&Object.keys(r.final).length===5))
 assert.ok(exam.sourceNotes.some(n=>n.includes('confirmed against the official')))
})
test('NABARD completion, hours and settings survive JSONB round trip and goal switching',()=>{
 let p=model.createUniversalPlan(today,[draft('gate'),model.newGoalDraft('nabard')],'Existing student')
 const [gate,nabard]=p.goals
 const first=p.items[0]
 const old={...model.blank('Topic',gate.id,today,'gate-existing'),title:'TCP',group:gate.subjects[0],done:today,actual:30}
 p={...p,activeGoalId:nabard.id,items:[...p.items.map(i=>i.id===first.id?{...i,done:today}:i),old,
  {...model.blank('Session',nabard.id,today,'session'),title:'Reasoning practice',group:first.group,done:today,minutes:90,actual:90},
  {...model.blank('Mock test',nabard.id,today,'mock'),title:'Mock',done:today,score:'80/100',actual:120}]}
 let progress=model.examProgress(p)
 assert.equal(progress.completed,1);assert.equal(progress.subjectRows[0].completed,1)
 assert.equal(progress.actual,210);assert.equal(progress.subjectRows[0].actual,90);assert.equal(progress.revisionActual,120)
 assert.equal(model.goalItems(p).length,130)
 const changed={...nabard.examSettings,phaseDates:{...nabard.examSettings.phaseDates,mains:'2027-04-01'},revisionHours:50}
 p=model.updatePreparationGoal(p,nabard.id,{...nabard,examSettings:changed})
 assert.equal(model.examProgress(p).targetHours,310)
 assert.equal(model.examProgress(p).settings.phaseDates.mains,'2027-04-01')
 const restored=model.normalizePlan(model.planner.parse(JSON.parse(JSON.stringify(p))),today)
 assert.equal(model.examProgress(restored).completed,1)
 assert.equal(model.examProgress(restored).targetHours,310)
 const switched=model.selectPreparationGoal(restored,gate.id)
 assert.deepEqual(model.goalItems(switched),[old]);assert.equal(model.examProgress(switched),undefined)
 assert.equal(model.examProgress(model.selectPreparationGoal(switched,nabard.id)).completed,1)
})
test('NABARD subject choices, restore and duplicate-import protection retain all existing history',()=>{
 const draft=model.newGoalDraft('nabard')
 const group=draft.subjects[0]
 let p=model.createUniversalPlan(today,[{...draft,subjects:[group]}],'Student')
 assert.equal(p.items.length,13)
 const first=p.items[0];p.items[0]={...first,done:today}
 p=model.updatePreparationGoal(p,p.activeGoalId,{...model.selectedGoal(p),subjects:draft.subjects})
 assert.equal(p.items.length,128);assert.equal(p.items[0].done,today)
 p=model.importExamTopics(p)
 assert.equal(p.items.length,128)
 const other=model.addPreparationGoal(p,draft,today)
 assert.equal(other.items.length,256)
 assert.equal(new Set(other.items.map(i=>i.id)).size,256)
 assert.equal(model.examProgress(other).completed,0)
 assert.equal(model.examProgress(model.selectPreparationGoal(other,p.activeGoalId)).completed,1)
 assert.equal(model.planner.safeParse(other).success,true)
})

test('NABARD details and PYQ views render catalog content, controls and source caveats',()=>{
 const React=require('react')
 const {renderToStaticMarkup}=require('react-dom/server')
 const {ExamDetails,ExamPYQs}=require(join(process.cwd(),'app/exam-panels.tsx'))
 const exam=catalog.examFor('nabard')
 const plan=model.createUniversalPlan(today,[model.newGoalDraft('nabard')],'Test')
 const goal=model.selectedGoal(plan)
 const markup=renderToStaticMarkup(React.createElement(ExamDetails,{exam,plan,goal,today,saving:false,save:()=>{},topics:()=>{},pyqs:()=>{}}))
 assert.match(markup,/300-hour preparation plan/)
 assert.match(markup,/Mains date/)
 assert.match(markup,/Historical cutoffs/)
 assert.match(markup,/aria-label="Prelims UR historical cutoff scores out of 100"/)
 assert.match(markup,/54.5/)
 assert.match(markup,/Historical topic analysis/)
 assert.match(markup,/Recruitment cycle, vacancies and eligibility/)
 assert.match(markup,/Reported dates; verify/)
 assert.match(markup,/RDBS General/)
 const pyq=renderToStaticMarkup(React.createElement(ExamPYQs,{exam}))
 for(const year of [2021,2022,2023,2024,2025])assert.match(pyq,new RegExp(year+' Phase 1'))
 assert.equal((pyq.match(/Open folder/g)||[]).length,5)
})
