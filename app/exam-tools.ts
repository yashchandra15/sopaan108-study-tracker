import {examFor,type ExamCatalogEntry} from './exams'
import {at,blank,goalItems,scheduled,shift,streak,type Item,type PreparationGoal,type UniversalPlan} from './model'

export function topicMeta(exam:ExamCatalogEntry,i:Item){
 const subject=exam.subjects.find(s=>s.name===i.group)
 const topic=subject?.topics.find(t=>exam.id+':'+t.id===i.syllabusTopicId||(!i.syllabusTopicId&&t.title.toLowerCase()===i.title.toLowerCase()))
 return {subject,topic,priority:i.topicDetails?.priority??topic?.priority??'Normal',difficulty:i.topicDetails?.difficulty??topic?.difficulty??'Moderate'}
}
export function topicRevision(items:Item[],i:Item,today:string){
 const revisions=items.filter(r=>r.kind==='Revision'&&(r.revisionOf===i.id||(!r.revisionOf&&r.title===i.title&&r.group===i.group)))
 const due=revisions.some(r=>!r.done&&r.date&&r.date<=today)
 return {total:revisions.length,done:revisions.filter(r=>r.done).length,status:due?'Due':revisions.some(r=>!r.done)?'Scheduled':revisions.length?'Reviewed':'Not scheduled'}
}
export function autoRevisions(plan:UniversalPlan,goal:PreparationGoal,item:Item){
 const exam=examFor(goal.kind)
 if(!exam?.tools?.autoRevision||item.kind!=='Topic'||!item.done)return plan
 const items=goalItems(plan,goal.id)
 const existing=items.filter(i=>i.kind==='Revision'&&(i.revisionOf===item.id||(!i.revisionOf&&i.title===item.title&&i.group===item.group)))
 // Re-completing or editing a topic never creates a second series; edited dates keep their identity.
 if(existing.length)return plan
 const direct=pyqTotals(items.filter(i=>i.relatedTopicId===item.id)),weak=direct.attempted?direct:subjectAccuracy(items,item.group)
 const additions=exam.studyPlan.revisionIntervalsDays.map(n=>({...blank('Revision',goal.id,shift(item.done,n),'rev-'+item.id+'-'+n),title:item.title,group:item.group,revisionOf:item.id,minutes:20,priority:(weak.attempted&&weak.accuracy<60?'High':'Normal') as Item['priority']}))
 return {...plan,items:[...plan.items,...additions]}
}
export function pyqTotals(items:Item[]){
 const sums=items.filter(i=>i.kind==='PYQ'&&i.pyq).reduce((a,i)=>({correct:a.correct+i.pyq!.correct,incorrect:a.incorrect+i.pyq!.incorrect,skipped:a.skipped+i.pyq!.skipped}),{correct:0,incorrect:0,skipped:0})
 const attempted=sums.correct+sums.incorrect
 return {...sums,attempted,accuracy:attempted?Math.round(sums.correct/attempted*1000)/10:0}
}
export const subjectAccuracy=(items:Item[],subject:string)=>pyqTotals(items.filter(i=>i.group===subject))
export function weakScore(items:Item[],subject:string){
 const a=subjectAccuracy(items,subject)
 const mistakes=items.filter(i=>i.kind==='Mock test'&&i.done).flatMap(i=>i.mistakes??[]).filter(m=>m.subject.toLowerCase()===subject.toLowerCase()).reduce((n,m)=>n+m.count,0)
 return (a.attempted?(100-a.accuracy)/10:0)+Math.min(mistakes,10)
}
export function topicWeakScore(items:Item[],id:string){
 const a=pyqTotals(items.filter(i=>i.relatedTopicId===id)),mistakes=items.filter(i=>i.kind==='Mock test'&&i.done).flatMap(i=>i.mistakes??[]).filter(m=>m.topicId===id).reduce((n,m)=>n+m.count,0)
 return (a.attempted?(100-a.accuracy)/5:0)+Math.min(mistakes,20)
}
export function rankTopic(exam:ExamCatalogEntry,items:Item[],i:Item){
 const m=topicMeta(exam,i)
 return (m.priority==='High'?12:m.priority==='Medium'?6:0)+(m.difficulty==='Difficult'?3:m.difficulty==='Moderate'?1:0)+weakScore(items,i.group)+topicWeakScore(items,i.relatedTopicId??i.id)+(i.topicDetails?.pyqReady?0:3)
}
export function smartPlan(plan:UniversalPlan,goal:PreparationGoal,today:string,dailyHours:number,horizon:number,sessionMinutes:number){
 const exam=examFor(goal.kind)
 if(!exam?.tools?.smartPlanner||!Number.isFinite(dailyHours)||dailyHours<=0||dailyHours>24||!Number.isInteger(horizon)||horizon<1||horizon>366||!Number.isInteger(sessionMinutes)||sessionMinutes<15||sessionMinutes>240)return {plan,scheduledCount:0,deferred:0,days:0}
 const items=goalItems(plan,goal.id),days=Math.max(0,Math.min(horizon,Math.ceil((at(goal.targetDate).getTime()-at(today).getTime())/86400000)))
 // Generate real practice tasks for completed syllabus topics whose PYQ work is still pending.
 const proposed=items.filter(i=>i.kind==='Topic'&&i.done&&goal.subjects.includes(i.group)&&!i.topicDetails?.pyqReady&&!items.some(p=>p.kind==='PYQ'&&p.relatedTopicId===i.id)).map(i=>({...blank('PYQ',goal.id,'','pyq-'+i.id),title:('PYQ practice: '+i.title).slice(0,140),group:i.group,relatedTopicId:i.id,priority:i.priority,minutes:Math.min(45,sessionMinutes)}))
 const candidates=[...items,...proposed].filter(i=>!i.done&&goal.subjects.includes(i.group)&&((i.kind==='Topic'&&!i.date)||(i.kind==='PYQ'&&!i.date))).sort((a,b)=>rankTopic(exam,items,b)-rankTopic(exam,items,a)||a.id.localeCompare(b.id))
 const assignments=new Map<string,Item>()
 for(let n=0;n<days&&assignments.size<candidates.length;n++){
  const date=shift(today,n)
  let free=Math.max(0,Math.floor(dailyHours*60)-items.filter(i=>scheduled(i)&&i.date===date&&!i.done).reduce((total,i)=>total+i.minutes,0)-items.filter(i=>i.done===date&&(scheduled(i)||i.kind==='Session')).reduce((total,i)=>total+i.actual,0))
  while(assignments.size<candidates.length&&free>=15){
   const i=candidates.find(i=>!assignments.has(i.id)&&(i.minutes||sessionMinutes)<=free)
   if(!i)break
   const minutes=i.minutes||sessionMinutes
   assignments.set(i.id,{...i,date,minutes});free-=minutes
  }
 }
 return {plan:{...plan,items:[...plan.items.map(i=>assignments.get(i.id)??i),...proposed.filter(i=>assignments.has(i.id)).map(i=>assignments.get(i.id)!)]},scheduledCount:assignments.size,deferred:candidates.length-assignments.size,days}
}
export function analytics(plan:UniversalPlan,goal:PreparationGoal,today:string,days:number){
 const items=goalItems(plan,goal.id),dates=Array.from({length:days},(_,i)=>shift(today,i-days+1))
 const hours=dates.map(date=>({date,minutes:items.filter(i=>i.done===date&&(scheduled(i)||i.kind==='Session')).reduce((n,i)=>n+i.actual,0)}))
 const revisions=items.filter(i=>i.kind==='Revision')
 return {hours,pyq:pyqTotals(items),subjects:goal.subjects.map(name=>({name,...subjectAccuracy(items,name),weak:weakScore(items,name)})),revisionTotal:revisions.length,revisionDone:revisions.filter(i=>i.done).length,streak:streak(items,today)}
}
