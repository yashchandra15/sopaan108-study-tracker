'use client'
import {useState} from 'react'
import {duration,fmt,selectedGoal,goalItems,type Item,type UniversalPlan} from './model'
import {backlog,estimate,moveTasks,outlook,recover,strategies,type Strategy} from './recovery'
import {daysBetween,quantity} from './metrics'
import type {Actions} from './focus/records'
type Props={plan:UniversalPlan,today:string,saving:boolean,save:Actions['savePlan']}
const rounded=(n:number)=>Number(n.toFixed(2))
export function Recovery({plan,today,saving,save}:Props){
 const g=selectedGoal(plan)
 const [strategy,choose]=useState<Strategy>(strategies[0]),[hours,set]=useState(g.dailyHours),[rest,select]=useState<number[]>([]),[reserve,keep]=useState(true),[step,view]=useState(0)
 const info=outlook(plan,today,rest,hours)
 const preview=step===2?recover(plan,today,strategy,rest,hours,reserve):null
 const valid=hours>=.5&&hours<=24&&info.working>0
 return <section className="panel recovery">
 <div className="flexline"><h2>{!info.days?'Review your target date':info.shortfall?'Your preparation plan needs adjustment':!info.target?'Add work to estimate your study plan':'Your target fits the available time'}</h2>
 {!step&&<button className="btn" onClick={()=>view(1)}>Generate revised study plan</button>}</div>
 <p>{rounded(info.remaining)}h remaining · {rounded(info.available)}h capacity across {quantity(info.working,'study day')} · {info.average===null?'No days available':rounded(info.average)+'h/day needed'} · {rounded(info.shortfall)}h shortfall</p>
 {!!info.shortfall&&<small>Prioritize core topics, previous questions and revision. Protect breaks and rest days.</small>}
 {!!step&&<><p>{rounded(info.completed)}h studied / {rounded(info.target)}h target. Goals without an hour target use remaining task estimates. The preview reserves existing work and logged time, including today. It schedules up to 366 days before the exam.</p>
 <div className="flexline"><label>Strategy<select value={strategy} onChange={e=>{choose(e.target.value as Strategy);view(1)}}>{strategies.map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Hours available per day<input type="number" min=".5" max="24" step=".5" value={hours||''} onChange={e=>{set(+e.target.value);view(1)}}/></label></div>
 <fieldset className="flexline"><legend>Rest days</legend>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=><label className="checklabel" key={d}><input type="checkbox" checked={rest.includes(i)} onChange={()=>{select(rest.includes(i)?rest.filter(x=>x!==i):[...rest,i]);view(1)}}/>{d}</label>)}</fieldset>
 <label className="checklabel"><input type="checkbox" checked={reserve} onChange={()=>{keep(!reserve);view(1)}}/>Reserve the final study day for revision and practice</label>
 <p>Weights use available syllabus estimates. New work has flexible times. Completed work and existing upcoming appointments stay in place.</p>
 {!valid&&<p role="alert">Choose a future target, at least one study day and 0.5–24 hours per day.</p>}
 {preview&&<><h3>{quantity(preview.moves.length,'task')} scheduled · {preview.deferred.length} outside capacity</h3>
 <div className="scroll-list" tabIndex={0}>{preview.moves.map(m=><p key={m.id}>{fmt(m.assigned)} · {plan.items.find(i=>i.id===m.id)?.title} · {duration(m.length)}</p>)}</div>
 {!!preview.deferred.length&&<details><summary>Work that won’t fit</summary>{preview.deferred.map(i=><p key={i.id}>{i.group} · {i.title} · {duration(estimate(i))}</p>)}</details>}</>}
 <div className="flexline">{preview?<><button className="btn primary" disabled={!valid||saving||!preview.moves.length} onClick={()=>{if(confirm('Apply these dates to pending work? This replaces your previous recovery undo point.'))save(moveTasks(plan,preview.moves),'Schedule updated',()=>view(0))}}>Apply plan</button><button className="link" onClick={()=>view(1)}>Customize plan</button></>:<button className="btn primary" disabled={!valid} onClick={()=>view(2)}>Preview plan</button>}
 <button className="link" onClick={()=>{view(0);set(g.dailyHours);select([])}}>Cancel</button></div></>}
 {!!g.lastMoves?.length&&<button className="link" disabled={saving} onClick={()=>{if(confirm('Restore previous dates for unchanged, unfinished tasks?'))save(moveTasks(plan,g.lastMoves!,true),'Previous dates restored',()=>view(0))}}>Restore previous plan</button>}
 </section>
}
export function Backlog(props:Props&{begin:(i:Item)=>void,show:Actions['show'],toggle:Actions['toggle']}){
 const {today,plan,begin,show,toggle}=props
 const [limit,more]=useState(25)
 const pending=backlog(goalItems(plan),today).sort((a,b)=>(a.date||'z').localeCompare(b.date||'z'))
 return <div className="companion"><Recovery {...props}/><section className="panel"><h2>Recover backlog · {quantity(pending.length,'item')} · {duration(pending.reduce((n,i)=>n+estimate(i),0))}</h2>
 {!pending.length&&<p>No missed or unscheduled work.</p>}
 {pending.slice(0,limit).map(i=><div className="backlog-item" key={i.id}><strong>{i.title}</strong><p>{i.group} · {i.kind} · {i.priority} priority · {duration(estimate(i))} · {i.date?quantity(daysBetween(today,i.date),'day')+' overdue':'Unscheduled'}</p>
 <div className="flexline"><button className="link" onClick={()=>show(i)}>Reschedule</button><button className="link" onClick={()=>begin(i)}>Start focus</button><button className="link" disabled={props.saving} onClick={()=>toggle(i)}>Mark complete</button></div></div>)}
 {pending.length>limit&&<button className="btn" onClick={()=>more(limit+25)}>Show more</button>}</section></div>
}
