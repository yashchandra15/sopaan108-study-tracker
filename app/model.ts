import {percentage,validZone,calendarDate} from './metrics'
import {z} from "zod"
import {examFor,examKinds,examDefaultDate,defaultExamSettings,firstPhase,type ExamSettings,type CatalogKind} from "./exams"
export const categories=["GATE","DSA & Coding","Placements","Other exams"]
export const short=["GATE","DSA","Placement","Other exam"]
export const kinds=["Topic","Revision","Mock test","Session","Goal","Note","PYQ","Task"] as const
export type Kind=typeof kinds[number]
const day=z.string().regex(/^(\d{4}-\d\d-\d\d)?$/)
export const mistakeTags=["Concept","Calculation","Time pressure","Other"] as const
const topicDetails=z.object({priority:z.enum(['High','Medium','Normal']),difficulty:z.enum(['Easy','Moderate','Difficult']),lecture:z.boolean(),notesReady:z.boolean(),pyqReady:z.boolean(),resource:z.string().max(1000).refine(v=>!v||/^https?:\/\//i.test(v),'Use an HTTP(S) link')})
export const pyqStatsSchema=z.object({year:z.number().int().min(1984).max(2200),paper:z.string().trim().max(40),correct:z.number().int().min(0).max(10000),incorrect:z.number().int().min(0).max(10000),skipped:z.number().int().min(0).max(10000),bookmarks:z.string().max(2000),mistakeNotes:z.string().max(5000)})
export const mockSections=['aptitude','mathematics','core'] as const
export const mockTypes=['MCQ','MSQ','NAT'] as const
export const mockRowSchema=z.object({section:z.enum(mockSections),type:z.enum(mockTypes),marks:z.union([z.literal(1),z.literal(2)]),correct:z.number().int().min(0).max(65),incorrect:z.number().int().min(0).max(65),skipped:z.number().int().min(0).max(65)})
export type MockRow=z.infer<typeof mockRowSchema>
export function mockSummary(rows:MockRow[]){
 const counts=rows.reduce((a,r)=>({questions:a.questions+r.correct+r.incorrect+r.skipped,marks:a.marks+r.marks*(r.correct+r.incorrect+r.skipped),correct:a.correct+r.correct,incorrect:a.incorrect+r.incorrect,skipped:a.skipped+r.skipped,earnedThirds:a.earnedThirds+3*r.correct*r.marks-(r.type==='MCQ'?r.incorrect*r.marks:0)}),{questions:0,marks:0,correct:0,incorrect:0,skipped:0,earnedThirds:0})
 const sections=Object.fromEntries(mockSections.map(section=>[section,rows.filter(r=>r.section===section).reduce((a,r)=>({marks:a.marks+r.marks*(r.correct+r.incorrect+r.skipped),questions:a.questions+r.correct+r.incorrect+r.skipped}),{marks:0,questions:0})]))
 return {...counts,sections,score:Math.round(counts.earnedThirds/3*100)/100,valid:counts.questions===65&&counts.marks===100&&sections.aptitude.questions===10&&sections.aptitude.marks===15&&sections.mathematics.marks===13&&sections.core.marks===72&&new Set(rows.map(r=>[r.section,r.type,r.marks].join('|'))).size===rows.length}
}
export const defaultMockRows=():MockRow[]=>mockSections.flatMap(section=>mockTypes.flatMap(type=>([1,2] as const).map(marks=>({section,type,marks,correct:0,incorrect:0,skipped:0}))))
const mistake=z.object({topicId:z.string().max(100).optional(),subject:z.string().trim().min(1).max(85),tag:z.enum(mistakeTags),count:z.number().int().min(1).max(999)})
export type Mistake=z.infer<typeof mistake>
export const entry=z.object({
 labels:z.array(z.object({name:z.string().trim().min(1).max(30),color:z.string().regex(/^#[0-9a-f]{6}$/i)})).max(12).optional(),
 repeat:z.enum(['Never','Daily','Weekdays','Weekly']).optional(),template:z.boolean().optional(),
 parentId:z.string().max(100).optional(),pomodoros:z.number().int().min(1).max(96).optional(),
 mistakes:z.array(mistake).max(100).optional(),
 syllabusTopicId:z.string().max(100).optional(),
 topicDetails:topicDetails.optional(),pyq:pyqStatsSchema.optional(),mockRows:z.array(mockRowSchema).max(18).refine(r=>new Set(r.map(v=>[v.section,v.type,v.marks].join('|'))).size===r.length).optional(),revisionOf:z.string().max(100).optional(),relatedTopicId:z.string().max(100).optional(),
 id:z.string().max(100),title:z.string().trim().min(1).max(140),kind:z.enum(kinds),track:z.number().int().min(0).max(1000000),
 group:z.string().max(85),date:day,time:z.string().max(5),deadline:day,priority:z.enum(["Normal","High","Low"]),
 minutes:z.number().int().min(0).max(1440),notes:z.string().max(5000),done:day,score:z.string().max(32),actual:z.number().min(0).max(1440)
}).refine(i=>Number.isInteger(i.actual)||i.kind==='Session'&&i.id.startsWith('import:')&&Math.abs(i.actual*60000-Math.round(i.actual*60000))<0.00001)
const dailyLog=z.object({value:z.number().finite().nonnegative().optional(),note:z.string().max(3500).optional(),photo:z.string().uuid().optional()})
export const habitSchema=z.object({
 id:z.string().max(64),name:z.string().trim().min(1).max(50),icon:z.number().int().min(0).max(11),
 color:z.number().int().min(0).max(7),start:day,kind:z.enum(['Check','Count','Measure']),
 target:z.number().finite().positive(),unit:z.string().max(18),link:z.enum(['none','gate','coding','placement','revision','exam','study']),track:z.number().int().min(0).max(1000000).optional(),
 logs:z.record(day,dailyLog)
})
export type Habit=z.infer<typeof habitSchema>
export type DailyLog=z.infer<typeof dailyLog>
export const primaryGoalSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('gate')}),z.object({kind:z.literal('placements')}),z.object({kind:z.literal('coding')}),z.object({kind:z.literal('custom'),name:z.string().trim().min(1).max(60)})
])
export type PrimaryGoal=z.infer<typeof primaryGoalSchema>
export const targetDateSchema=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{
 const d=new Date(s+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s
},'Choose a valid target date')
export const onboardingSchema=z.object({primaryGoal:primaryGoalSchema,examDate:targetDateSchema})
export const legacyTargetDate='2027-02-06'
export const goalOf=(p:Plan):PrimaryGoal=>p.primaryGoal??{kind:'gate'}
export const goalTrack=(g:PrimaryGoal)=>({gate:0,coding:1,placements:2,custom:3}[g.kind])
export const goalTitle=(g:PrimaryGoal)=>g.kind==='custom'?g.name:categories[goalTrack(g)]
export const targetOf=(p:Plan)=>p.examDate||legacyTargetDate
export const goalKinds=['gate','upsc','ssc','banking','cat','jee','neet','placements','coding','university','custom',...examKinds] as const
export type GoalKind=typeof goalKinds[number]
const subjectName=z.string().trim().min(1).max(85)
const uniqueSubjects=z.array(subjectName).max(1000).refine(v=>new Set(v.map(x=>x.toLowerCase())).size===v.length,'Subject names must be unique')
const hoursSchema=z.number().finite().min(0).max(10000)
export const examSettingsSchema=z.object({phaseDates:z.record(z.string().max(60),targetDateSchema),subjectHours:z.record(z.string().max(85),hoursSchema),revisionHours:hoursSchema,year:z.number().int().min(2027).max(2200).optional()})
export const goalDraftSchema=z.object({kind:z.enum(goalKinds),name:z.string().trim().min(1).max(60),targetDate:targetDateSchema,dailyHours:z.number().min(.5).max(24),subjects:uniqueSubjects,examSettings:examSettingsSchema.optional()})
export type GoalDraft=z.infer<typeof goalDraftSchema>
export const errors=['Conceptual error','Calculation error','Time management','Careless mistake','Incorrect interpretation','Guesswork','Knowledge gap'] as const
const errorCard=z.object({id:z.string().uuid(),source:z.string().max(100).optional(),date:targetDateSchema,subject:z.string().max(140),topic:z.string().max(140),question:z.string().max(5000),answer:z.string().max(5000),correct:z.string().max(5000),explanation:z.string().max(5000),notes:z.string().max(5000),category:z.enum(errors),star:z.boolean(),stage:z.number().int().min(0).max(3),understood:z.boolean()})
export type ErrorCard=z.infer<typeof errorCard>
export const preparationGoalSchema=goalDraftSchema.extend({notebook:z.array(errorCard).optional(),lastMoves:z.array(z.object({id:z.string().max(100),date:day,time:z.string().max(5),minutes:z.number().int().min(0).max(1440),assigned:day,length:z.number().int().min(1).max(1440)})).optional(),taskOrder:z.array(z.string().max(100)).max(10000).optional(),id:z.number().int().min(0).max(1000000),archived:z.boolean().default(false)})
export type PreparationGoal=z.infer<typeof preparationGoalSchema>
export const universalOnboardingSchema=z.object({goals:z.array(goalDraftSchema).min(1).max(20)})
export const planner=z.object({studyZone:z.string().max(80).refine(validZone).optional(),streakMinutes:z.number().int().min(1).max(1440).optional(),primaryGoal:primaryGoalSchema.optional(),examDate:day.optional(),habits:z.array(habitSchema).optional(),name:z.string().trim().min(1).max(45),goal:z.number().min(0.5).max(24),items:z.array(entry),goals:z.array(preparationGoalSchema).min(1).max(100).optional(),activeGoalId:z.number().int().min(0).max(1000000).optional()}).superRefine((p,ctx)=>{
 for(const i of p.items){
 if(i.mockRows&&i.done){const result=mockSummary(i.mockRows);if(i.kind!=='Mock test'||!result.valid||i.score!==result.score+'/100')ctx.addIssue({code:z.ZodIssueCode.custom,message:'Invalid structured mock result'})}
 if(i.pyq&&i.kind!=='PYQ')ctx.addIssue({code:z.ZodIssueCode.custom,message:'Invalid PYQ record'})
 }
 if(!p.goals)return
 const ids=new Set(p.goals.map(g=>g.id))
 if(ids.size!==p.goals.length||!p.goals.some(g=>g.id===p.activeGoalId&&!g.archived)||p.items.some(i=>!ids.has(i.track))||p.habits?.some(h=>h.track!==undefined&&!ids.has(h.track)))ctx.addIssue({code:z.ZodIssueCode.custom,message:'Invalid preparation goal references'})
})
export type Item=z.infer<typeof entry>
export type Plan=z.infer<typeof planner>
export function stamp(now=new Date(),zone?:string){return calendarDate(now.getTime(),zone)}
export const at=(s:string)=>new Date(s+"T12:00:00Z")
export const shift=(s:string,n:number)=>new Date(at(s).getTime()+n*86400000).toISOString().slice(0,10)
export const monday=(s:string)=>shift(s,-((at(s).getUTCDay()+6)%7))
export const week=(s:string)=>Array.from({length:7},(_,i)=>shift(monday(s),i))
export const fmt=(s:string,options:Intl.DateTimeFormatOptions={day:'numeric',month:'short'})=>s?at(s).toLocaleDateString('en-GB',{...options,timeZone:'UTC'}):'Unscheduled'
export function duration(n:number){
 const seconds=Math.round(n*60),h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60
 return [h?h+'h':'',m?m+'m':'',s?s+'s':''].filter(Boolean).join(' ')||(n>0?'<1s':'0m')
}
export const scheduled=(i:Item)=>['Topic','Revision','Mock test','PYQ','Task'].includes(i.kind)
export const priority=(i:Item)=>["High","Normal","Low"].indexOf(i.priority)
export const order=(a:Item,b:Item)=>priority(a)-priority(b)||(a.time||"99").localeCompare(b.time||"99")
export const blank=(kind:Kind,track:number,date:string,id:string):Item=>({kind,track,date,id,title:"",group:"",time:"",deadline:"",priority:"Normal",minutes:kind==="Mock test"?90:30,notes:"",done:"",score:"",actual:0})
export const groups=[
["Operating Systems","Computer Networks","DBMS","Algorithms","Computer Architecture","Theory of Computation","Engineering Mathematics","Discrete Mathematics","Digital Logic","Compiler Design","General Aptitude","Programming & Data Structures"],
["Arrays","Binary Search","Linked Lists","Trees","Dynamic Programming","Graphs","Strings","Stacks & Queues","Sorting","Recursion","Hashing","Greedy"],
["Aptitude","Communication","Core CS","Interviews","Resume","Projects"],[]]
export function seed(today:string):Plan{
 const items:Item[]=[]
 function add(title:string,track:number,g:number,date="",time="",minutes=45,kind:Kind="Topic"){
  items.push({...blank(kind,track,date,"starter"+items.length),title,group:groups[track][g],time,minutes})
 }
 const days=[today,...week(today).filter(s=>s!==today)]
 add("CPU scheduling algorithms",0,0,today,"07:00",60)
 add("Two sum & three sum",1,0,today,"08:30",45)
 add("Quantitative aptitude",2,0,today,"17:00",30)
 add("Normalization & normal forms",0,2,today,"18:30",45)
 add("Binary search patterns",1,1,today,"20:30",30,"Revision")
 const gate=["TCP vs UDP","Pipelining hazards","Minimum spanning trees","Regular languages","Propositional logic","Cache mapping"]
 const dsa=["Reverse a linked list","Binary tree traversals","0/1 knapsack","BFS and DFS","Longest common prefix","Next greater element"]
 const skills=["Introduce yourself in English","Practise SQL interview questions","Mock HR interview","Update project descriptions","Review portfolio website","Time and work problems"]
 for(let k=0;k<6;k++){
  const d=days[k+1]
  add(gate[k],0,[1,4,3,5,7,4][k],d,"07:00",[60,90,60,90,120,75][k])
  add(dsa[k],1,k+2,d,"17:30",[45,60,45,60,75,45][k])
  add(skills[k],2,(k+1)%6,d,"19:00",[30,45,30,60,45,30][k])
  if(k===5)add("GATE CSE sectional test",0,0,d,"10:00",60,"Mock test")
 }
 const topics=[["Paging & virtual memory","Deadlocks","Process synchronization"],["Subnetting","Sliding window protocols"],["SQL joins","Transactions"],["Asymptotic complexity","Divide and conquer"],["Addressing modes"],["Pushdown automata"],["Linear algebra","Probability"],["Graph theory","Relations"],["Boolean algebra","K-maps"],["Lexical analysis","Parsing"],["Verbal ability","Numerical ability"],["C pointers","Stacks and queues"]]
 topics.forEach((list,g)=>list.forEach(title=>add(title,0,g)))
 ;["Sliding window","Merge sort","Generate subsets","Group anagrams","Activity selection","Detect a cycle","Rotated sorted array","Lowest common ancestor","Coin change","Dijkstra’s algorithm","Valid parentheses"].forEach((t,k)=>add(t,1,[0,8,9,10,11,2,1,3,4,5,7][k]))
 ;["Percentages","Group discussion","OOP concepts","Explain a project","Resume review","Deploy a web app"].forEach((t,k)=>add(t,2,k))
 add("Process synchronization",0,0,shift(today,1),"20:00",25,"Revision")
 add("SQL joins",0,2,shift(today,2),"20:00",30,"Revision")
 add("Array techniques",1,0,shift(today,3),"21:00",30,"Revision")
 add("GATE CSE full mock",0,10,shift(today,7),"09:30",180,"Mock test")
 return {name:"Student",goal:4,items}
}
export function eligibleDays(items:Item[],today:string,minimum=15){
 const totals=new Map<string,number>()
 for(const i of items)if(i.id.startsWith('focus:')&&i.kind==='Session'&&i.done&&i.done<=today&&i.actual>0)
  totals.set(i.done,(totals.get(i.done)||0)+Math.round(i.actual*60000))
 return {dates:new Set([...totals].filter(([,ms])=>ms>=minimum*60000).map(([d])=>d)),remaining:Math.max(0,Math.ceil(minimum-(totals.get(today)||0)/60000))}
}
export function streak(items:Item[],today:string,minimum=15){
 const {dates}=eligibleDays(items,today,minimum)
 let n=0,d=dates.has(today)?today:shift(today,-1)
 while(dates.has(d)){n++;d=shift(d,-1)}
 return n
}

export function starterHabits(today:string,items:Item[]):Habit[]{
 const names=['GATE study','Code daily','Placement prep','Daily revision']
 const links=['gate','coding','placement','revision'] as const
 return names.map((name,k)=>{
  const h:Habit={name,id:links[k],icon:k,color:k,kind:k===0?'Measure':'Check',unit:k===0?'min':'',target:k===0?60:1,link:links[k],start:today,logs:{}}
  h.start=Object.keys(linkedDays(h,items)).concat(today).sort()[0]
  return h
 })
}
export function linkedDays(h:Habit,items:Item[]){
 const values:Record<string,number>={}
 for(const i of items){
  if(!i.done||!(scheduled(i)||i.kind==='Session')||(h.track!==undefined&&h.track!==i.track))continue
  if(h.link==='revision'?i.kind==='Revision'||('focusKind' in i&&i.focusKind==='Revision'):h.link==='study'?h.track===i.track: (['gate','coding','placement','exam'][i.track]===h.link)){
   values[i.done]=Math.round(((values[i.done]||0)+(h.kind==='Measure'?i.actual:1))*60000)/60000
  }
 }
 return values
}
export function habitData(h:Habit,items:Item[],today:string){
 const auto=linkedDays(h,items)
 const value=(d:string)=>d>today?0:h.logs[d]?.value??auto[d]??0
 const complete=(d:string)=>value(d)>=h.target
 const fraction=(d:string)=>Math.min(value(d)/h.target,1)
 const all=Array.from(new Set([...Object.keys(auto),...Object.keys(h.logs)])).filter(d=>!!d&&d<=today).sort()
 const completed=all.filter(complete)
 const start=[h.start,today,...all.filter(d=>value(d)>0)].sort()[0]
 let current=0,best=0,previous=''
 for(const d of completed){
  current=previous&&shift(previous,1)===d?current+1:1
  previous=d
  best=Math.max(best,current)
 }
 if(previous<shift(today,-1))current=0
 const efficiency=Math.round(100*completed.length/(1+(at(today).getTime()-at(start).getTime())/86400000))
 return {h,value,complete,fraction,current,best,efficiency,auto,start,completed}
}

// Existing tracks stay stable; suggestions never overwrite an item or its history.
export function suggestedTopics(goal:PrimaryGoal,today:string,existing:Item[],id:()=>string){
 const track=goalTrack(goal)
 if(track===3)return []
 const key=(i:Item)=>[i.track,i.group.trim().toLowerCase(),i.title.trim().toLowerCase()].join('|')
 const known=new Set(existing.filter(i=>i.kind==='Topic').map(key))
 return seed(today).items.filter(i=>i.kind==='Topic'&&i.track===track&&!known.has(key(i))).map(i=>({...i,id:id(),date:'',time:'',deadline:''}))
}
export function initialPlan(today:string,goal:PrimaryGoal,date:string,name:string,id:()=>string):Plan{
 const items=suggestedTopics(goal,today,[],id)
 const habits=starterHabits(today,items).filter(h=>h.link==='revision'||h.link===['gate','coding','placement','exam'][goalTrack(goal)])
 if(goal.kind==='custom')habits.unshift({name:'Exam study',id:'exam',icon:0,color:4,start:today,kind:'Measure',target:60,unit:'min',link:'exam',logs:{}})
 return {name,goal:4,primaryGoal:goal,examDate:date,items,habits}
}

export const goalNames:Record<GoalKind,string>={gate:'GATE',upsc:'UPSC CSE',ssc:'SSC CGL',banking:'Banking examinations',cat:'CAT',jee:'JEE',neet:'NEET',placements:'Campus placements',coding:'Coding preparation',university:'University examinations',custom:'Other / custom goal',...Object.fromEntries(examKinds.map(k=>[k,examFor(k)!.name])) as Record<CatalogKind,string>}
export const goalTemplates:Record<GoalKind,string[]>={
 gate:groups[0],upsc:['Prelims','Mains','GS1','GS2','GS3','GS4','CSAT','Essay','Current affairs','Optional','Answer writing'],ssc:['Quantitative aptitude','English comprehension','General intelligence and reasoning','General awareness'],
 banking:['Quantitative aptitude','Reasoning ability','English language','General and banking awareness','Computer aptitude'],
 cat:['Verbal ability and reading comprehension','Data interpretation and logical reasoning','Quantitative aptitude'],
 jee:['Physics','Chemistry','Mathematics'],neet:['Physics','Chemistry','Biology'],
 placements:['DSA & Coding','Aptitude','Projects','Technical interviews','Communication skills','HR interviews'],
 coding:[...groups[1],'Practice problems','Contests'],university:[],custom:[],...Object.fromEntries(examKinds.map(k=>[k,examFor(k)!.subjects.map(s=>s.name)])) as Record<CatalogKind,string[]>
}
export const goalColor=(g:PreparationGoal)=>(g.kind==='gate'||g.kind==='gate-cse')?0:g.kind==='coding'?1:g.kind==='placements'?2:3
export const newGoalDraft=(kind:GoalKind='gate'):GoalDraft=>{
 const exam=examFor(kind)
 return {kind,name:kind==='custom'?'':exam?.tools?.yearSelection?exam.name+' '+examDefaultDate(exam).slice(0,4):goalNames[kind],targetDate:exam?examDefaultDate(exam):'',dailyHours:4,subjects:[...goalTemplates[kind]],...(exam?{examSettings:defaultExamSettings(exam)}:{})}
}
// Changing exam type must start from the new template, never relabel old study data.
export function draftForExamChange(previous:GoalDraft,kind:GoalKind):GoalDraft{
 return {...newGoalDraft(kind),dailyHours:previous.dailyHours}
}
export function settingsFor(g:GoalDraft):ExamSettings|undefined{
 const exam=examFor(g.kind)
 if(!exam)return undefined
 const defaults=defaultExamSettings(exam),first=firstPhase(exam)
 return {phaseDates:{...defaults.phaseDates,...g.examSettings?.phaseDates,...(first&&g.targetDate?{[first]:g.targetDate}:{})},subjectHours:{...defaults.subjectHours,...g.examSettings?.subjectHours},revisionHours:g.examSettings?.revisionHours??defaults.revisionHours,...(exam.tools?.yearSelection?{year:g.examSettings?.year??Number(g.targetDate.slice(0,4))}: {})}
}
export function withExamDefaults(g:PreparationGoal):PreparationGoal{
 const settings=settingsFor(g)
 return settings?{...g,examSettings:settings}:g
}
export function missingExamTopics(g:PreparationGoal,items:Item[]):Item[]{
 const exam=examFor(g.kind)
 if(!exam)return []
 const present=items.filter(i=>i.track===g.id&&i.kind==='Topic')
 const ids=new Set(present.map(i=>i.syllabusTopicId).filter(Boolean))

 return exam.subjects.filter(s=>g.subjects.some(name=>name.toLowerCase()===s.name.toLowerCase())).flatMap(s=>s.topics.flatMap(t=>{
 const key=exam.id+':'+t.id
 if(ids.has(key))return []
 return [{...blank('Topic',g.id,'','exam-'+g.id+'-'+key),title:t.title,group:s.name,syllabusTopicId:key,minutes:0,priority:t.priority==='High'?'High':'Normal',...(exam.tools?.topicDetails?{topicDetails:{priority:t.priority??'Normal',difficulty:t.difficulty??'Moderate',lecture:false,notesReady:false,pyqReady:false,resource:t.resourceUrl??''}}:{})}]
 }))
}
export function importExamTopics(plan:UniversalPlan,id=plan.activeGoalId):UniversalPlan{
 const g=plan.goals.find(v=>v.id===id)
 return g?{...plan,items:[...plan.items,...missingExamTopics(g,plan.items)]}:plan
}
const revisionTime=(i:Item)=>['Revision','Mock test'].includes('focusKind' in i?String(i.focusKind):i.kind)
export function examProgress(plan:UniversalPlan,g=selectedGoal(plan)){
 const exam=examFor(g.kind),items=goalItems(plan,g.id),settings=settingsFor(g)
 if(!exam||!settings)return undefined
 const selected=exam.subjects.filter(s=>g.subjects.some(n=>n.toLowerCase()===s.name.toLowerCase()))
 const topics=items.filter(i=>i.kind==='Topic')
 const subjectRows=selected.map(s=>{
  const completed=s.topics.filter(t=>topics.some(i=>i.done&&(i.syllabusTopicId===exam.id+':'+t.id))).length
  const actual=items.filter(i=>i.done&&(scheduled(i)||i.kind==='Session')&&!revisionTime(i)&&i.group.toLowerCase()===s.name.toLowerCase()).reduce((sum,i)=>sum+i.actual,0)
  return {subject:s,completed,total:s.topics.length,targetHours:settings.subjectHours[s.id]??s.studyHours,actual}
 })
 const total=subjectRows.reduce((n,s)=>n+s.total,0),completed=subjectRows.reduce((n,s)=>n+s.completed,0)
 const revisionActual=items.filter(i=>i.done&&revisionTime(i)).reduce((n,i)=>n+i.actual,0)
 const actual=items.filter(i=>i.done&&(scheduled(i)||i.kind==='Session')).reduce((n,i)=>n+i.actual,0)
 const targetHours=subjectRows.reduce((n,s)=>n+s.targetHours,settings.revisionHours)
 return {total,completed,percent:percentage(completed,total),subjectRows,revisionActual,actual,targetHours,settings}
}
const subjectList=(items:Item[])=>Array.from(new Set(items.map(i=>i.group.trim()).filter(Boolean)))
const unique=(values:string[])=>values.filter((x,i)=>values.findIndex(v=>v.toLowerCase()===x.toLowerCase())===i)
export const legacyHabitTrack=(h:Habit)=>({gate:0,coding:1,placement:2,exam:3} as Partial<Record<Habit['link'],number>>)[h.link]
export function recommendedHabits(g:PreparationGoal,today:string):Habit[]{
 const exam=examFor(g.kind)
 return [
  {id:'study-'+g.id,name:(g.name+' study').slice(0,50),icon:g.kind==='coding'?1:g.kind==='placements'?2:0,color:goalColor(g),start:today,kind:'Measure',unit:'min',target:Math.round(g.dailyHours*60),link:'study',track:g.id,logs:{}},
  {id:'revision-'+g.id,name:'Daily revision',icon:3,color:3,start:today,kind:'Check',unit:'',target:1,link:'revision',track:g.id,logs:{}},
  ...(exam?exam.trackerDefaults.habitSuggestions.map((name,k):Habit=>({id:'exam-habit-'+g.id+'-'+k,name:name.slice(0,50),icon:k===4?11:0,color:(k+4)%8,start:today,kind:'Check',unit:'',target:1,link:'none',track:g.id,logs:{}})):[])
 ]
}
export type UniversalPlan=Plan&{goals:PreparationGoal[],activeGoalId:number,habits:Habit[]}
export function normalizePlan(plan:Plan,today:string):UniversalPlan{
 if(plan.items.some(i=>i.done>today||scheduled(i)&&i.date>today&&i.done))plan={...plan,items:plan.items.map(i=>i.done>today||scheduled(i)&&i.date>today&&i.done?{...i,done:'',actual:0}:i)}
 if(plan.goals&&plan.activeGoalId!==undefined)return {...plan,goals:plan.goals,activeGoalId:plan.activeGoalId,habits:plan.habits??[]}
 const old=goalOf(plan),active=goalTrack(old)
 const oldHabits=plan.habits??starterHabits(today,plan.items).filter(h=>h.link==='revision'||legacyHabitTrack(h)===active||plan.items.some(i=>i.track===legacyHabitTrack(h)))
 const tracks=Array.from(new Set([active,...plan.items.map(i=>i.track),...oldHabits.map(legacyHabitTrack).filter((t):t is number=>t!==undefined)])).sort((a,b)=>a-b)
 const goals:PreparationGoal[]=tracks.map(id=>{
  const kind:GoalKind=id===0?'gate':id===1?'coding':id===2?'placements':'custom'
  const name=id===active&&old.kind==='custom'?old.name:kind==='custom'?'Other exam':goalNames[kind]
  // Preserve original labels and categories exactly; no starter topics are inserted.
  const subjects=unique(subjectList(plan.items.filter(i=>i.track===id)))
  return {id,kind,name,targetDate:targetDateSchema.safeParse(plan.examDate).success?plan.examDate!:legacyTargetDate,dailyHours:plan.goal,subjects:subjects.length?subjects:[...goalTemplates[kind]],archived:false}
 })
 // Legacy revision/manual habits retain their original cross-goal calculation.
 const habits=oldHabits.map(h=>{const track=h.track??legacyHabitTrack(h);return track===undefined?h:{...h,track}})
 return {...plan,goals,activeGoalId:active,habits}
}
export const selectedGoal=(plan:UniversalPlan)=>plan.goals.find(g=>g.id===plan.activeGoalId)!
export const goalItems=(plan:UniversalPlan,id=plan.activeGoalId)=>plan.items.filter(i=>i.track===id)
export const visibleHabits=(plan:UniversalPlan)=>plan.habits.filter(h=>(h.track??legacyHabitTrack(h))===undefined||(h.track??legacyHabitTrack(h))===plan.activeGoalId)
export const goalSubjects=(goal:PreparationGoal)=>goal.subjects
export function createUniversalPlan(today:string,drafts:GoalDraft[],name:string):UniversalPlan{
 const goals=drafts.map((g,index)=>withExamDefaults({...g,id:index+4,archived:false}))
 return {name,goal:goals[0].dailyHours,goals,activeGoalId:goals[0].id,items:goals.flatMap(g=>missingExamTopics(g,[])),habits:goals.flatMap(g=>recommendedHabits(g,today))}
}
export function addPreparationGoal(plan:UniversalPlan,draft:GoalDraft,today:string):UniversalPlan{
 const id=Math.max(3,...plan.goals.map(g=>g.id))+1
 const g=withExamDefaults({...draft,id,archived:false})
 return {...plan,goals:[...plan.goals,g],activeGoalId:id,items:[...plan.items,...missingExamTopics(g,[])],habits:[...plan.habits,...recommendedHabits(g,today)]}
}
export function updatePreparationGoal(plan:UniversalPlan,id:number,draft:GoalDraft):UniversalPlan{
 const g=plan.goals.find(g=>g.id===id)
 if(!g||draft.kind!==g.kind)return plan
 // Keep historical habit thresholds unchanged; daily study targets are independent.
 const next=withExamDefaults({...g,...draft})
 const added={...next,subjects:next.subjects.filter(s=>!g.subjects.some(v=>v.toLowerCase()===s.toLowerCase()))}
 return {...plan,items:[...plan.items,...missingExamTopics(added,plan.items)],goals:plan.goals.map(v=>v.id===id?next:v),habits:plan.habits.map(h=>h.id==='study-'+id&&h.link==='study'?{...h,name:(draft.name+' study').slice(0,50)}:h)}
}
export function selectPreparationGoal(plan:UniversalPlan,id:number):UniversalPlan{
 return plan.goals.some(g=>g.id===id&&!g.archived)?{...plan,activeGoalId:id}:plan
}
export function archivePreparationGoal(plan:UniversalPlan,id:number,archived:boolean):UniversalPlan{
 if(archived&&plan.goals.filter(g=>!g.archived&&g.id!==id).length===0)return plan
 const goals=plan.goals.map(g=>g.id===id?{...g,archived}:g)
 const activeGoalId=goals.some(g=>g.id===plan.activeGoalId&&!g.archived)?plan.activeGoalId:goals.find(g=>!g.archived)!.id
 return {...plan,goals,activeGoalId}
}
export function addSubject(plan:UniversalPlan,id:number,subject:string):UniversalPlan{
 const clean=subject.trim()
 if(!clean)return plan
 const current=plan.goals.find(g=>g.id===id)
 if(!current||current.subjects.some(s=>s.toLowerCase()===clean.toLowerCase()))return plan
 const next={...current,subjects:unique([...current.subjects,clean])}
 return {...plan,goals:plan.goals.map(g=>g.id===id?next:g),items:[...plan.items,...missingExamTopics({...next,subjects:[clean]},plan.items)]}
}
export function subjectStats(plan:UniversalPlan,goal=selectedGoal(plan)){
 const topics=goalItems(plan,goal.id).filter(i=>i.kind==='Topic')
 return goal.subjects.map((name,index)=>{
  const list=topics.filter(i=>i.group.toLowerCase()===name.toLowerCase())
  return {name,index,total:list.length,done:list.filter(i=>!!i.done).length}
 })
}

export function upgradeGateGoal(plan:UniversalPlan,id:number):UniversalPlan{
 const old=plan.goals.find(g=>g.id===id)
 if(!old||old.kind!=='gate')return plan
 const exam=examFor('gate-cse')!, aliases:Record<string,string>={'DBMS':'Database Management Systems','Computer Architecture':'Computer Organization and Architecture','Programming & Data Structures':'Programming and Data Structures'}
 const normalized=plan.items.map(i=>i.track===id&&aliases[i.group]?{...i,group:aliases[i.group]}:i)
 const year=Math.max(2027,Number(old.targetDate.slice(0,4)))
 const g=withExamDefaults({...old,kind:'gate-cse',name:(old.name==='GATE'||old.name===goalNames.gate)?'GATE CSE '+year:old.name,subjects:unique([...exam.subjects.map(s=>s.name),...old.subjects.map(s=>aliases[s]??s)]),examSettings:{...defaultExamSettings(exam),year}})
 const matched=new Set<string>()
 const items=normalized.map(i=>{
  if(i.track!==id||i.kind!=='Topic'||i.syllabusTopicId)return i
  const match:Record<string,string>={'Normalization & normal forms':'Normalization and decomposition','Process synchronization':'Critical sections and synchronization','Pipelining hazards':'Structural, data and control hazards','Cache mapping':'Cache organization and mapping','Subnetting':'IPv4 addressing and CIDR subnetting','Deadlocks':'Deadlock conditions, prevention and detection','Binary tree traversals':'Trees and tree traversals','C pointers':'Pointers and memory in C','Stacks and queues':'Stacks and expression evaluation','K-maps':'Karnaugh-map simplification','Lexical analysis':'Lexical analysis and token recognition','Minimum spanning trees':'Minimum spanning tree algorithms (Prim and Kruskal)','Pushdown automata':'Pushdown automata'}
  const t=exam.subjects.find(s=>s.name===i.group)?.topics.find(t=>t.title.toLowerCase()===(match[i.title]??i.title).toLowerCase())
  if(!t||matched.has(t.id))return i;matched.add(t.id)
  return {...i,syllabusTopicId:exam.id+':'+t.id,topicDetails:{priority:t.priority??'Normal',difficulty:t.difficulty??'Moderate',lecture:false,notesReady:false,pyqReady:false,resource:t.resourceUrl??''}}
 })
 return {...plan,goals:plan.goals.map(v=>v.id===id?g:v),items:[...items,...missingExamTopics(g,items)]}
}

export function syllabusCounts(plan:UniversalPlan,goal=selectedGoal(plan),subject?:string){
 const p=examProgress(plan,goal)
 const rows=p?.subjectRows.filter(r=>!subject||r.subject.name===subject)??[]
 const personal=goalItems(plan,goal.id).filter(i=>i.kind==='Topic'&&!i.syllabusTopicId&&(!subject||i.group===subject))
 const official={done:rows.reduce((n,r)=>n+r.completed,0),total:rows.reduce((n,r)=>n+r.total,0)}
 const own={done:personal.filter(i=>i.done).length,total:personal.length}
 return {official,personal:own,combined:{done:official.done+own.done,total:official.total+own.total}}
}
