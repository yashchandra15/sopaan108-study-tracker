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
 assert.match(authMessage({status:500,code:'unexpected_failure'},'forgot'),/email service is currently unavailable/)
 assert.match(authMessage({status:403,code:'email_address_not_authorized'},'forgot'),/email service is currently unavailable/)
 assert.match(authMessage({name:'TypeError'},'forgot'),/Unable to connect/)
 assert.match(authMessage({status:429,code:'over_email_send_rate_limit'},'forgot'),/Too many attempts/)
})

const draft=(kind,name=model.goalNames[kind])=>({...model.newGoalDraft(kind),name,targetDate:'2027-11-30'})
test('all supported examination templates are scoped, editable and never seed fabricated tasks',()=>{
 for(const kind of model.goalKinds){
  const g=draft(kind,kind==='custom'?'My exam':model.goalNames[kind])
  const p=model.createUniversalPlan(today,[g],'Student')
  assert.equal(model.selectedGoal(p).kind,kind)
  assert.deepEqual(model.selectedGoal(p).subjects,model.goalTemplates[kind])
  assert.equal(p.items.length,kind==='nabard'?128:kind==='gate-cse'?153:0)
  assert.ok(p.items.every(i=>i.track===p.activeGoalId&&!i.done&&!i.date))
  assert.ok(model.visibleHabits(p).every(h=>h.track===p.activeGoalId))
  assert.deepEqual(model.planner.parse(p),p)
 }
 assert.deepEqual(model.goalTemplates.upsc,['Prelims','Mains','GS1','GS2','GS3','GS4','CSAT','Essay','Current affairs','Optional','Answer writing'])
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

const examTools=require(join(process.cwd(),'app/exam-tools.ts'))
test('GATE CSE official catalog has all 12 subjects, 153 distinct stable topic IDs, chapters and study links',()=>{
 const exam=catalog.examFor('gate-cse')
 assert.equal(exam.subjects.length,12)
 const topics=exam.subjects.flatMap(s=>s.topics)
 assert.equal(topics.length,153)
 assert.equal(new Set(topics.map(t=>t.id)).size,153)
 assert.ok(topics.every(t=>t.chapterId&&t.chapter&&t.priority&&t.difficulty&&t.resourceUrl.startsWith('https://')&&t.syllabusUrl.includes('gate2027.iitm.ac.in')))
 assert.equal(exam.phases.exam.totalMarks,100)
 assert.equal(exam.phases.exam.questions,65)
 assert.equal(exam.phases.exam.durationMinutes,180)
 assert.equal(exam.phases.exam.generalAptitudeMarks+exam.phases.exam.mathematicsMarks+exam.phases.exam.coreMarks,100)
 assert.deepEqual(exam.cycles['2027'].dates,['2027-02-06','2027-02-07'])
 assert.equal(exam.cycles['2028'],undefined)
 assert.deepEqual(exam.studyPlan.revisionIntervalsDays,[1,3,7,15,30])
 assert.equal(exam.resources.filter(r=>r.year).length,6)
 const plan=model.createUniversalPlan(today,[model.newGoalDraft('gate-cse')],'Student')
 assert.equal(plan.items.length,153)
 assert.ok(plan.items.every(i=>i.syllabusTopicId&&!i.done&&!i.date&&!i.actual&&i.topicDetails&&!i.topicDetails.lecture))
 assert.deepEqual(model.importExamTopics(plan),plan)
 assert.deepEqual(model.planner.parse(plan),plan)
})
test('GATE CSE goal year, target date, per-topic state, revision dates and mixed goals survive refresh',()=>{
 const draft={...model.newGoalDraft('gate-cse'),targetDate:'2028-02-12',name:'GATE CSE 2028',examSettings:{...model.newGoalDraft('gate-cse').examSettings,year:2028}}
 let plan=model.createUniversalPlan(today,[draft,model.newGoalDraft('nabard')],'Student')
 const goal=model.selectedGoal(plan),item=plan.items[0]
 const completed={...item,done:today,actual:30,notes:'My note',topicDetails:{...item.topicDetails,lecture:true,notesReady:true,pyqReady:true}}
 plan={...plan,items:plan.items.map(i=>i.id===item.id?completed:i)}
 plan=examTools.autoRevisions(plan,goal,completed)
 assert.deepEqual(plan.items.filter(i=>i.revisionOf===item.id).map(i=>i.date),[1,3,7,15,30].map(n=>model.shift(today,n)))
 assert.equal(examTools.autoRevisions(plan,goal,completed).items.length,plan.items.length)
 assert.equal(model.examProgress(plan).completed,1)
 assert.equal(model.examProgress(plan).total,153)
 assert.equal(model.examProgress(plan).settings.year,2028)
 assert.equal(model.examProgress(plan).settings.phaseDates.exam,'2028-02-12')
 assert.match(catalog.examDateNote(catalog.examFor('gate-cse'),2028,'2028-02-12'),/Manually/)
 assert.equal(model.examProgress(model.selectPreparationGoal(plan,plan.goals[1].id)).total,128)
 assert.deepEqual(model.planner.parse(JSON.parse(JSON.stringify(plan))),plan)
})
test('GATE official scoring validates sections, deducts exact MCQ fractions, accepts negative score',()=>{
 const rows=model.defaultMockRows()
 const change=(section,type,marks,correct,incorrect,skipped)=>Object.assign(rows.find(r=>r.section===section&&r.type===type&&r.marks===marks),{correct,incorrect,skipped})
 change('aptitude','MCQ',1,3,1,1)
 change('aptitude','MCQ',2,4,1,0)
 change('mathematics','MSQ',1,3,2,0)
 change('mathematics','NAT',2,2,1,1)
 change('core','MCQ',1,9,5,6)
 change('core','NAT',2,20,4,2)
 const s=model.mockSummary(rows)
 assert.equal(s.valid,true);assert.equal(s.questions,65);assert.equal(s.marks,100)
 assert.equal(s.score,64.33)
 const bad=rows.map(r=>({...r,incorrect:r.incorrect+r.correct,correct:0}))
 assert.ok(model.mockSummary(bad).score<0)
 let plan=model.createUniversalPlan(today,[model.newGoalDraft('gate-cse')],'Student')
 const mock={...model.blank('Mock test',plan.activeGoalId,today,'scored'),title:'Scored',done:today,minutes:180,actual:180,mockRows:rows,score:s.score+'/100'}
 plan={...plan,items:[...plan.items,mock]}
 assert.ok(model.planner.safeParse(plan).success)
 assert.equal(model.planner.safeParse({...plan,items:plan.items.map(i=>i.id==='scored'?{...i,score:'99/100'}:i)}).success,false)
 assert.equal(study.results([mock]).scores[0].pct,s.score)
 assert.equal(model.mockSummary(rows.slice(0,2)).valid,false)
})
test('smart GATE plan reserves revision capacity, respects deadline, and preserves manually scheduled tasks',()=>{
 let plan=model.createUniversalPlan(today,[model.newGoalDraft('gate-cse')],'Student')
 const goal=model.selectedGoal(plan),item=plan.items[0],old=plan.items[1]
 const completed={...item,done:today},manual={...old,date:today,minutes:45}
 plan={...plan,items:plan.items.map(i=>i.id===item.id?completed:i.id===old.id?manual:i)}
 plan=examTools.autoRevisions(plan,goal,completed)
 const preview=examTools.smartPlan(plan,goal,today,2,5,30)
 assert.ok(preview.scheduledCount>0)
 assert.deepEqual(preview.plan.items.find(i=>i.id===old.id),manual)
 assert.equal(preview.plan.items.find(i=>i.id===item.id).done,today)
 assert.ok(preview.plan.items.every(i=>!i.date||i.date<=model.shift(today,30)))
 for(let n=0;n<5;n++){
  const date=model.shift(today,n)
  assert.ok(preview.plan.items.filter(i=>i.date===date&&!i.done).reduce((sum,i)=>sum+i.minutes,0)<=120)
 }
 assert.ok(model.planner.safeParse(preview.plan).success)
 const expired=examTools.smartPlan(plan,{...goal,targetDate:today},today,4,30,60)
 assert.equal(expired.scheduledCount,0)
 const stats=examTools.pyqTotals([{...model.blank('PYQ',goal.id,today,'q'),title:'Practice',pyq:{year:2025,paper:'CS1',correct:6,incorrect:4,skipped:2,bookmarks:'Q3',mistakeNotes:'Incorrect concept'}}])
 assert.deepEqual(stats,{correct:6,incorrect:4,skipped:2,attempted:10,accuracy:60})
})
test('legacy GATE upgrade retains IDs, history, habits and NABARD records and is idempotent',()=>{
 const legacy=model.normalizePlan(model.seed(today),today)
 let plan=model.addPreparationGoal(legacy,model.newGoalDraft('nabard'),today)
 const old=plan.items.find(i=>i.track===0&&i.kind==='Topic')
 plan={...plan,items:plan.items.map(i=>i.id===old.id?{...i,done:today,actual:60,notes:'Existing data'}:i)}
 const saved=plan.items.filter(i=>i.track!==0),upgraded=model.upgradeGateGoal(plan,0)
 assert.equal(upgraded.goals.find(g=>g.id===0).kind,'gate-cse')
 assert.equal(upgraded.items.find(i=>i.id===old.id).notes,'Existing data')
 assert.equal(upgraded.items.find(i=>i.id===old.id).actual,60)
 assert.deepEqual(upgraded.items.filter(i=>i.track!==0),saved)
 assert.deepEqual(upgraded.habits,plan.habits)
 assert.equal(model.examProgress(upgraded,upgraded.goals.find(g=>g.id===0)).total,153)
 assert.deepEqual(model.upgradeGateGoal(upgraded,0),upgraded)
 assert.ok(model.planner.safeParse(upgraded).success)
})
test('GATE views SSR render chapters, priority filters, PYQ analytics, smart planner and source qualifications',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server')
 const {SyllabusWorkspace,SmartPreparation,ExamAnalytics,PYQSummary,StructuredMockFields}=require(join(process.cwd(),'app/exam-workspace.tsx'))
 const exam=catalog.examFor('gate-cse'),plan=model.createUniversalPlan(today,[model.newGoalDraft('gate-cse')],'Student'),goal=model.selectedGoal(plan)
 const props={exam,plan,goal,today,saving:false,save:()=>{},show:()=>{},toggle:()=>{},add:()=>{},log:()=>{},revise:()=>{}}
 const syllabus=renderToStaticMarkup(React.createElement(SyllabusWorkspace,{...props,subject:'All subjects',priorityOnly:false}))
 assert.match(syllabus,/153 matching topics/);assert.match(syllabus,/General Aptitude/);assert.match(syllabus,/Network address translation/)
 const high=renderToStaticMarkup(React.createElement(SyllabusWorkspace,{...props,subject:'All subjects',priorityOnly:true}))
 assert.match(high,/High-priority topics/);assert.match(high,/Estimated subject weightage/);assert.doesNotMatch(high,/No topics match/)
 assert.match(renderToStaticMarkup(React.createElement(SmartPreparation,props)),/Apply to weekly timetable/)
 assert.match(renderToStaticMarkup(React.createElement(ExamAnalytics,props)),/Last 30 days/)
 assert.match(renderToStaticMarkup(React.createElement(PYQSummary,{items:[],show:()=>{}})),/PYQ accuracy/)
 assert.match(renderToStaticMarkup(React.createElement(StructuredMockFields,{item:{...model.blank('Mock test',goal.id,today,'mock'),mockRows:model.defaultMockRows()},patch:()=>{},today})),/65 questions, 100 marks, 180 min/)
})

test('changing exam from NABARD to GATE CSE creates a fresh draft and preserves all old preparation',()=>{
 let p=model.createUniversalPlan(today,[{...model.newGoalDraft('nabard'),dailyHours:6}],'Student')
 const nabard=model.selectedGoal(p),first=p.items[0]
 p={...p,items:p.items.map(i=>i.id===first.id?{...i,done:today,actual:40,notes:'My NABARD notes'}:i),habits:p.habits.map((h,i)=>i===0?{...h,logs:{[today]:{value:40,note:'My progress'}}}:h)}
 const nextDraft=model.draftForExamChange(nabard,'gate-cse')
 assert.equal(nextDraft.kind,'gate-cse')
 assert.equal(nextDraft.name,'GATE CSE 2027')
 assert.equal(nextDraft.dailyHours,6)
 assert.equal(nextDraft.targetDate,'2027-02-06')
 assert.deepEqual(nextDraft.subjects,model.goalTemplates['gate-cse'])
 assert.equal(nextDraft.examSettings.year,2027)
 assert.equal(nextDraft.examSettings.phaseDates.prelims,undefined)
 assert.deepEqual(model.updatePreparationGoal(p,nabard.id,nextDraft),p)
 const next=model.addPreparationGoal(p,nextDraft,today)
 assert.equal(model.selectedGoal(next).kind,'gate-cse')
 assert.equal(model.examProgress(next).total,153)
 assert.equal(model.examProgress(next).completed,0)
 assert.equal(model.goalItems(next).length,153)
 assert.deepEqual(model.goalItems(next,nabard.id),p.items)
 assert.deepEqual(next.habits.filter(h=>h.track===nabard.id),p.habits)
 assert.deepEqual(next.goals.find(g=>g.id===nabard.id),nabard)
 const restored=model.selectPreparationGoal(next,nabard.id)
 assert.equal(model.examProgress(restored).completed,1)
 assert.equal(model.examProgress(restored).total,128)
 assert.deepEqual(model.planner.parse(JSON.parse(JSON.stringify(next))),next)
 const renaming=model.updatePreparationGoal(p,nabard.id,{...nabard,name:'My NABARD attempt'})
 assert.equal(model.selectedGoal(renaming).kind,'nabard')
 assert.equal(model.examProgress(renaming).total,128)
})
test('goal management distinguishes exam type from display name and offers a change-exam action',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server')
 const {GoalFields}=require(join(process.cwd(),'app/goal-fields.tsx'))
 const {ManageGoals}=require(join(process.cwd(),'app/manage-goals.tsx'))
 const p=model.createUniversalPlan(today,[model.newGoalDraft('nabard')],'Student')
 const field=renderToStaticMarkup(React.createElement(GoalFields,{draft:model.selectedGoal(p),change:()=>{},onKindChange:()=>{}}))
 assert.match(field,/Exam type<select/)
 assert.match(field,/<option value="gate-cse">GATE CSE<\/option>/)
 assert.match(field,/<option value="nabard" selected="">NABARD Grade A<\/option>/)
 assert.match(field,/Goal display name/)
 assert.match(field,/determines your syllabus and resources/)
 const manager=renderToStaticMarkup(React.createElement(ManageGoals,{plan:p,today,saving:false,save:()=>{}}))
 assert.match(manager,/Change current exam/)
 assert.match(manager,/Add another exam/)
 assert.match(manager,/Exam type: NABARD Grade A/)
})
