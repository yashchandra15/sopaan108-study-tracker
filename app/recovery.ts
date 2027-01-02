import {at,examProgress,goalItems,scheduled,selectedGoal,shift,type Item,type UniversalPlan} from './model'
import {daysBetween} from './metrics'
import {weakScore,topicWeakScore} from './exam-tools'
import {examFor} from './exams'

export const strategies=['Balanced preparation','High-weightage priority','Revision and practice focused'] as const
export type Strategy=typeof strategies[number]
export const estimate=(i:Item)=>i.minutes|| (i.kind==='Mock test'?120:i.kind==='Revision'?25:45)
export const backlog=(items:Item[],today:string)=>items.filter(i=>scheduled(i)&&!i.done&&!i.template&&(!i.date||i.date<today))
export function capacity(target:number,completed:number,days:number,hours:number){
 const remaining=Math.max(0,target-completed),available=Math.max(0,days)*hours
 return {remaining,available,average:days>0?remaining/days:null,shortfall:Math.max(0,remaining-available)}
}
export function outlook(plan:UniversalPlan,today:string,rest:number[]=[],hours=selectedGoal(plan).dailyHours){
 const g=selectedGoal(plan),items=goalItems(plan)
 const days=Math.max(0,daysBetween(g.targetDate,today))
 const working=Math.floor(days/7)*(7-new Set(rest).size)+Array.from({length:days%7},(_,i)=>shift(today,i)).filter(d=>!rest.includes(at(d).getUTCDay())).length
 const completed=items.reduce((n,i)=>n+(i.done&&i.done<=today&&(scheduled(i)||i.kind==='Session')?i.actual:0),0)/60
 const target=examProgress(plan)?.targetHours||completed+items.reduce((n,i)=>n+(scheduled(i)&&!i.template&&!i.done?estimate(i):0),0)/60
 return {target,completed,days,working,...capacity(target,completed,working,hours)}
}
export type Move={id:string,date:string,time:string,minutes:number,assigned:string,length:number}
export function recover(plan:UniversalPlan,today:string,strategy:Strategy,rest:number[],hours:number,revise=true){
 const g=selectedGoal(plan),items=goalItems(plan),exam=examFor(g.kind)
 const dates=Array.from({length:Math.min(366,Math.max(0,daysBetween(g.targetDate,today)))},(_,i)=>shift(today,i)).filter(d=>!rest.includes(at(d).getUTCDay()))
 const free=new Map(dates.map(d=>[d,Math.floor(hours*60)]))
 // Existing appointments keep their slots. New work receives a day budget, not a fixed clock time.
 for(const i of plan.items){
  if(i.template||(!scheduled(i)&&i.kind!=='Session'))continue
  const date=i.done||i.date
  if(!free.has(date))continue
  free.set(date,Math.max(0,free.get(date)!-(i.done?i.actual:estimate(i))))
 }
 const practice=(i:Item)=>['Revision','Mock test','PYQ'].includes(i.kind)
 const weights=new Map(exam?.subjects.map(x=>[x.name,x.weightage?.max??x.prelimsMarks??0]))
 const subjects=new Map(g.subjects.map(s=>[s,weakScore(items,s)]))
 function score(i:Item){
  const w=weights.get(i.group)||0
  return (i.date?30:0)+(i.priority==='High'?14:i.priority==='Normal'?5:0)+(subjects.get(i.group)||0)+topicWeakScore(items,i.relatedTopicId||i.id)
    +w*(strategy===strategies[1]?3:.4)+(practice(i)?strategy===strategies[2]?50:6:0)
 }
 const pending=backlog(items,today).map(i=>({i,score:score(i)})).sort((a,b)=>b.score-a.score||a.i.id.localeCompare(b.i.id))
 const moves:Move[]=[],deferred:Item[]=[]
 const reserve=revise&&dates.length>1?dates.at(-1):undefined
 for(const {i} of pending){
  const length=estimate(i)
  const d=dates.find(d=>free.get(d)!>=length&&(d!==reserve||practice(i))&&(!i.deadline||i.deadline<today||d<=i.deadline))
  if(!d){deferred.push(i);continue}
  moves.push({id:i.id,date:i.date,time:i.time,minutes:i.minutes,assigned:d,length})
  free.set(d,free.get(d)!-length)
 }
 return {moves,deferred,reserve,dates}
}
export function moveTasks(plan:UniversalPlan,moves:Move[],restore=false):UniversalPlan{
 const track=plan.activeGoalId,lookup=new Map(moves.map(m=>[m.id,m]))
 return {...plan,goals:plan.goals.map(g=>g.id===track?{...g,lastMoves:restore?undefined:moves}:g),items:plan.items.map(i=>{
  const m=lookup.get(i.id)
  if(!m||i.track!==track||i.done||!scheduled(i))return i
  if(restore)return i.date===m.assigned&&!i.time&&i.minutes===m.length?{...i,date:m.date,time:m.time,minutes:m.minutes}:i
  return {...i,date:m.assigned,time:'',minutes:m.length}
 })}
}
