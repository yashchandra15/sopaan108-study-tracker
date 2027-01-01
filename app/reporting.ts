import {dateOf,pomodoro,type Session} from './focus/core'
import {goalItems,scheduled,selectedGoal,syllabusCounts,week,shift,type UniversalPlan,type Item} from './model'
import {percentage} from './metrics'
import {results} from './study'
import {pyqTotals} from './exam-tools'

export function activity(plan:UniversalPlan,rows:Session[],today:string){
 type Day={minutes:number,tasks:number,cycles:number,subjects:Map<string,number>}
 const map=new Map<string,Day>()
 function get(d:string){
  if(!map.has(d))map.set(d,{minutes:0,tasks:0,cycles:0,subjects:new Map()})
  return map.get(d)!
 }
 for(const i of goalItems(plan)){
  if(!i.done||i.done>today||(!scheduled(i)&&i.kind!=='Session'))continue
  const day=get(i.done),subject=i.group||'Unassigned'
  if(scheduled(i))day.tasks++
  day.minutes+=i.actual
  if(i.actual)day.subjects.set(subject,(day.subjects.get(subject)||0)+i.actual)
 }
 for(const s of new Map(rows.map(s=>[s.id,s])).values()){
  const d=dateOf(s.end,plan.studyZone)
  if(d<=today&&s.track===plan.activeGoalId&&pomodoro(s))get(d).cycles++
 }
 return map
}
const mean=(list:number[])=>list.length?list.reduce((a,b)=>a+b,0)/list.length:null
const mocks=(items:Item[])=>mean(results(items).scores.map(r=>Math.max(0,r.pct)))
export function readiness(plan:UniversalPlan,today:string){
 const items=goalItems(plan).filter(i=>!i.done||i.done<=today)
 const syllabus=syllabusCounts(plan).official,pyq=pyqTotals(items.filter(i=>i.done))
 const revisions=items.filter(i=>i.kind==='Revision'&&((i.date&&i.date<=today)||i.done))
 const metrics=[
 {name:'Official syllabus',weight:35,value:syllabus.total?percentage(syllabus.done,syllabus.total):null,tip:'Finish a pending official topic.'},
 {name:'PYQ accuracy',weight:25,value:pyq.attempted?pyq.accuracy:null,tip:'Attempt past questions and retry incorrect answers.'},
 {name:'Mock performance',weight:25,value:mocks(items),tip:'Complete and score a mock test.'},
 {name:'Revision coverage',weight:15,value:revisions.length?percentage(revisions.filter(i=>i.done).length,revisions.length):null,tip:'Review due topics.'}]
 const available=metrics.filter(m=>m.value!==null),weight=available.reduce((a,b)=>a+b.weight,0)
 const score=weight?Math.round(available.reduce((a,b)=>a+b.weight*b.value!,0)/weight):null
 return {metrics,weight,score,level:score===null?'Insufficient data':score<40?'Needs attention':score<60?'Developing':score<75?'Improving':score<90?'Well prepared':'Strong preparation'}
}
export function weekly(plan:UniversalPlan,rows:Session[],today:string,start=today){
 const days=week(start).filter(d=>d<=today),map=activity(plan,rows,today)
 const items=goalItems(plan),done=items.filter(i=>days.includes(i.done)),dates=days.map(d=>({d,minutes:map.get(d)?.minutes||0}))
 const n=dates.reduce((a,b)=>a+b.minutes,0),previous=days.reduce((a,d)=>a+(map.get(shift(d,-7))?.minutes||0),0)
 const bySubject=selectedGoal(plan).subjects.map(name=>{
 const list=done.filter(i=>i.group===name),p=pyqTotals(list)
 return {name,score:mean([p.attempted?p.accuracy:null,mocks(list)].filter((x):x is number=>x!==null))}
 }).filter(x=>x.score!==null).sort((a,b)=>b.score!-a.score!)
 const revisions=items.filter(i=>i.kind==='Revision'&&days.includes(i.date))
 return {days:dates,n,previous,average:days.length?n/days.length:0,productive:n?[...dates].sort((a,b)=>b.minutes-a.minutes)[0].d:null,
 tasks:done.filter(scheduled).length,cycles:days.reduce((a,d)=>a+(map.get(d)?.cycles||0),0),topics:done.filter(i=>i.kind==='Topic').length,
 revisions:revisions.filter(i=>i.done&&i.done<=today).length,due:revisions.length,mock:mocks(done),pyq:pyqTotals(done),
 best:bySubject[0]?.name,weak:bySubject.length>1?bySubject.at(-1)?.name:null}
}
export const intensity=(n:number)=>n<=0?0:n<60?1:n<180?2:n<=300?3:4
