'use client'
import {useState,useEffect} from 'react'
import {type Item,type UniversalPlan,selectedGoal,goalItems,scheduled,syllabusCounts,week,fmt} from './model'
import {compactTime,percentage,quantity} from './metrics'
import type {summary} from './focus/core'

type Stats=ReturnType<typeof summary>
export function Daily({stats,target,items,today}:{stats:Stats,target:number,items:Item[],today:string}){
 const tasks=items.filter(i=>scheduled(i)&&i.date===today)
 const pct=percentage(stats.today,target)
 return <section className="panel today-card">
 <div className="flexline"><h2>Today’s progress</h2><b>{pct}% of goal</b></div>
 <div className="meter" role="progressbar" aria-label="Daily target" aria-valuenow={Math.min(pct,100)}><i className="bg0" style={{width:Math.min(100,pct)+'%'}}/></div>
 <div className="flexline"><strong>{compactTime(stats.today)} / {compactTime(target)}</strong><span>{tasks.filter(i=>i.done).length} / {quantity(tasks.length,'task')}</span><span>{quantity(stats.todayCycles,'Pomodoro')}</span></div>
 <small title="Only timer and stopwatch time counts. Pauses and breaks are excluded.">{quantity(stats.current,'day')} in a row · Best {quantity(stats.best,'day')} · {stats.remaining?compactTime(stats.remaining)+' focus left for today’s streak':'Streak goal met'}</small>
 </section>
}

export function WeekSummary({stats,target,subjects,items,today}:{stats:Stats,target:number,subjects:string[],items:Item[],today:string}){
 const dates=week(today)
 const list=subjects.map(name=>({name,n:items.filter(i=>i.group===name&&dates.includes(i.done)&&i.done<=today&&(scheduled(i)||i.kind==='Session')).reduce((s,i)=>s+i.actual,0)})).sort((a,b)=>b.n-a.n)
 const weak=list.filter(x=>items.some(i=>i.group===x.name&&!i.done&&scheduled(i))).at(-1)
 return <section className="panel"><h2>This week</h2><h3>{compactTime(stats.week)} · {percentage(stats.week,target*7)}% of weekly target</h3>
 <p>Previous week · {compactTime(stats.prior)} ({stats.week>=stats.prior?'+':'−'}{compactTime(Math.abs(stats.week-stats.prior))})</p>
 {list[0]?.n>0&&<p>Most studied · {list[0].name}</p>}{weak&&<p>Pending work · {weak.name} · {compactTime(weak.n)} this week</p>}</section>
}
export function Subjects({owner,plan,open,add}:{owner:string,plan:UniversalPlan,open:(s:string)=>void,add:()=>void}){
 const goal=selectedGoal(plan),counts=syllabusCounts(plan),topics=goalItems(plan).filter(i=>i.kind==='Topic')
 const key='s108.subjects.'+owner+'.'+goal.id
 const [expanded,set]=useState<string[]>([]),[q,search]=useState(''),[filter,choose]=useState('All')
 useEffect(()=>{const id=setTimeout(()=>{try{const a=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(a))set(a)}catch{}},0);return ()=>clearTimeout(id)},[key])
 function change(a:string[]){set(a);try{localStorage.setItem(key,JSON.stringify(a))}catch{}}
 const names=Array.from(new Set([...goal.subjects,...topics.filter(i=>!i.syllabusTopicId).map(i=>i.group)]))
 const matching=topics.filter(i=>(i.title+' '+i.group).toLowerCase().includes(q.trim().toLowerCase())&&(filter==='All'||(filter==='Completed'?i.done:filter==='Personal'?!i.syllabusTopicId:!i.done)))
 return <section className="panel"><div className="flexline"><h2>Syllabus progress</h2><button className="link" onClick={add}>Add subject</button></div>
 <p>{counts.official.done}/{counts.official.total} official · {counts.personal.done}/{counts.personal.total} personal · {counts.combined.done}/{counts.combined.total} total</p>
 <div className="flexline"><input type="search" placeholder="Search topics" aria-label="Search topics" value={q} onChange={e=>search(e.target.value)}/><select aria-label="Topic filter" value={filter} onChange={e=>choose(e.target.value)}>{['All','Pending','Completed','Personal'].map(t=><option key={t}>{t}</option>)}</select>
 <button className="link" onClick={()=>change(names)}>Expand all</button><button className="link" onClick={()=>{search('');choose('All');change([])}}>Collapse all</button></div>
 {!matching.length&&<p>No matching topics. Open a subject to add one.</p>}
 <div className="subject-grid">{names.map(name=>{
 const list=matching.filter(i=>i.group===name)
 if(!list.length&&(q||filter!=='All'))return null
 const openNow=expanded.includes(name)||!!q||filter!=='All'
 const all=topics.filter(i=>i.group===name),done=all.filter(i=>i.done).length
 return <div key={name}><button className="flexline" aria-expanded={openNow} onClick={()=>{search('');choose('All');change(openNow?expanded.filter(s=>s!==name):[...expanded,name])}}><b>{openNow?'−':'+'} {name||'Unassigned'}</b><span>{done}/{all.length}</span></button>
 <progress aria-label={name||'Unassigned'} value={done} max={all.length||1}/>
 {openNow&&<><button className="link" onClick={()=>open(name||'All subjects')}>Open subject</button>{list.map(i=><p key={i.id}>{i.done?'✓':'○'} {i.title} {!i.syllabusTopicId&&'· Personal'}</p>)}</>}
 </div>
 })}</div></section>
}
export function Due({items,today,show}:{items:Item[],today:string,show:(i:Item)=>void}){
 const events=items.filter(i=>!i.done&&(scheduled(i)||i.deadline)&&(i.deadline||i.date)).sort((a,b)=>(a.deadline||a.date).localeCompare(b.deadline||b.date))
 return <section className="panel"><h2>Deadlines & missed work</h2>{!events.length&&<p>Nothing due yet.</p>}{events.slice(0,5).map(i=>{
 const d=i.deadline||i.date
 return <button className="flexline due-item" onClick={()=>show(i)} key={i.id}><span>{i.title}</span><b className={d<today?'late':d===today?'now':''}>{d<today?'Overdue':d===today?'Today':'Upcoming'} · {fmt(d)}</b></button>
 })}</section>
}
