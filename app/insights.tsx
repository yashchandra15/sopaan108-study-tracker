import {useState} from 'react'
import {Bell, CalendarPlus, ChevronRight, Pencil, Plus, Trash2, Hourglass, TrendingUp, ListChecks, Check, RotateCcw} from 'lucide-react'
import {fmt,mistakeTags,shift,type Item,type Mistake} from './model'
import {intervals,results,scorePercent,calendar,reminders,diffDays} from './study'

export function FocusBar({title,date,today,events,open}:{title:string,date:string,today:string,events:ReturnType<typeof reminders>,open:(m:string)=>void}){
 const days=diffDays(date,today)
 const late=events.filter(e=>e.date<today).length
 const due=events.filter(e=>e.date===today).length
 const soon=events.filter(e=>e.date>today&&e.date<=shift(today,7)).length
 const summary=[late&&late+' overdue',due&&due+' today',soon&&soon+' in next 7 days'].filter(Boolean).join(' · ')
 return <div className="focusbar panel">
  <button className="c0" onClick={()=>open('exam')}><span className="focus-icon"><Hourglass/></span><span><b>{title}</b><small>{fmt(date,{day:'numeric',month:'short',year:'numeric'})}</small></span>
  <span className="remaining">{days>0?days+(days===1?' day':' days')+' left':days===0?'Target today':'Target passed'}</span><Pencil/></button>
  <button className="c1" onClick={()=>open('alerts')}><span className="focus-icon"><Bell/></span><span><b>Reminders</b><small>{summary||'Nothing due this week'}</small></span><ChevronRight/></button>
 </div>
}
export function Alerts({events,today,show}:{events:ReturnType<typeof reminders>,today:string,show:(i:Item)=>void}){
 const upcoming=events.filter(e=>e.date>=today)
 const groups=[['Overdue',events.filter(e=>e.date<today)],['Today',events.filter(e=>e.date===today)],['Next 7 days',events.filter(e=>e.date>today&&e.date<=shift(today,7))],['Later',events.filter(e=>e.date>shift(today,7))]] as const
 function download(){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([calendar(upcoming,today)],{type:'text/calendar;charset=utf-8'}))
  link.download='Sopaan108-reminders.ics'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
 }
 return <div className="alerts">
 {!events.length&&<p className="muted">You’re all caught up. New deadlines, revisions and mock tests will appear here.</p>}
 {groups.map(([title,list])=>list.length>0&&<section key={title}><h3>{title} · {list.length}</h3>
 {list.map(({i,date,label})=><button key={date+i.id} type="button" onClick={()=>show(i)}>
 <span><b>{i.title}</b><small>{label}{i.time&&label!=='Deadline'?' · '+i.time:''}</small></span>
 <strong className={date<=today?'orange':''}>{fmt(date)}</strong><ChevronRight/></button>)}</section>)}
 {!!upcoming.length&&<><button type="button" className="btn" onClick={download}><CalendarPlus/>Export calendar reminders</button>
 <p className="muted">Import the .ics file into your calendar for alerts 15 minutes before each event. Deadlines and untimed items use 9 am IST. Export again after changes. This file doesn’t sync.</p></>}
 </div>
}

export function Dates({base,setBase,dates,update,revisionIntervals=intervals}:{base:string,setBase:(d:string)=>void,dates:string[],update:(dates:string[])=>void,revisionIntervals?:number[]}){
 const defaults=revisionIntervals.map(n=>shift(base,n))
 return <div className="study-dates">
 <div className="between"><h3>Spaced revision</h3><button type="button" className="link" onClick={()=>update(defaults)}><RotateCcw/>Reset dates</button></div>
 <label>Study date<input type="date" value={base} onChange={e=>{if(e.target.value)setBase(e.target.value)}}/></label>
 <small>Change the study date to recalculate. Untick any review you want to skip.</small>
 {dates.map((d,k)=>{
  const change=(s:string)=>update(dates.map((v,j)=>k===j?s:v))
  const n=d?diffDays(d,base):revisionIntervals[k]
  return <div key={k}><label className="checklabel"><input type="checkbox" checked={!!d} onChange={()=>change(d?'':defaults[k])}/>{n===0?'Same day':'Day '+n}</label>
  <input type="date" min={base} disabled={!d} required={!!d} aria-label={'Review '+(k+1)+' date'} value={d||defaults[k]} onChange={e=>{if(e.target.value)change(e.target.value)}}/></div>
 })}
 </div>
}

export function MockFields({item,patch,today,subjects=[],structured=false,topics=[]}:{topics?:Item[],structured?:boolean,subjects?:string[],item:Item,patch:(p:Partial<Item>)=>void,today:string}){
 const errors=item.mistakes||[]
 function change(k:number,p:Partial<Mistake>){patch({mistakes:errors.map((e,j)=>k===j?{...e,...p}:e)})}
 function setScore(score:string){
  const finished=scorePercent(score)!==null&&!item.done
  patch({score,...(finished?{done:item.date&&item.date<=today?item.date:today,actual:item.minutes}:{})})
 }
 return <div className="mock-fields">
 <label>Score<input readOnly={structured} maxLength={32} value={item.score} placeholder="65/100, 42/60 or 75%" onChange={e=>setScore(e.target.value)}/></label>
 <small>{structured?'Score calculated automatically from the official marking rules.':'Entering a score marks this mock completed. Check the completion date below.'}</small>
 <div className="between"><h3>Mistake tags</h3><button className="link" type="button" disabled={errors.length>=100} onClick={()=>patch({mistakes:[...errors,{subject:item.group,tag:'Concept',count:1}]})}><Plus/>Add mistake</button></div>
 {!errors.length&&<small>Log mistakes by subject to see which areas need revision.</small>}
 <datalist id="mistake-subjects">{Array.from(new Set(subjects)).map(g=><option key={g}>{g}</option>)}</datalist>
 {errors.map((m,k)=><div key={k} className="mistake">
 <div className="between"><label>Weak subject<input maxLength={85} list="mistake-subjects" required value={m.subject} onChange={e=>change(k,{subject:e.target.value,topicId:undefined})} placeholder="e.g. DBMS"/></label>
 <button type="button" className="icon" aria-label={'Remove mistake '+(k+1)} onClick={()=>patch({mistakes:errors.filter((_,j)=>j!==k)})}><Trash2/></button></div>
 <>{topics.length>0&&<label>Related topic (optional)<select value={m.topicId??''} onChange={e=>change(k,{topicId:e.target.value||undefined})}><option value="">Subject-level mistake</option>{topics.filter(i=>i.group===m.subject).map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}</><div className="tag-choices">{mistakeTags.map(tag=><button type="button" key={tag} aria-pressed={m.tag===tag} onClick={()=>change(k,{tag})}>{m.tag===tag&&<Check/>}{tag}</button>)}</div>
 <label>Number of mistakes<input type="number" min="1" max="999" required value={m.count||''} onChange={e=>change(k,{count:+e.target.value})}/></label></div>)}
 </div>
}

export function MockCharts({items,show}:{items:Item[],show:(i:Item)=>void}){
 const {scores,weak}=results(items)
 const [chosen,choose]=useState('')
 const last=scores.at(-1),prev=scores.at(-2)
 const delta=prev&&last?Number((last.pct-prev.pct).toFixed(1)):null
 const points=scores.slice(-10)
 const selected=points.find(p=>p.i.id===chosen)||last
 const x=(k:number)=>points.length===1?50:5+90*k/(points.length-1)
 const min=Math.min(0,...points.map(p=>Math.floor(p.pct/25)*25)),scale=(v:number)=>100*(v-min)/(100-min)
 const line=points.map((p,k)=>x(k)+','+(100-scale(p.pct))).join(' ')
 const totals=mistakeTags.map((_,k)=>weak.reduce((total,s)=>total+s.counts[k],0))
 return <div className="mock-charts cols">
 <section className="panel">
  <div className="between"><h2>Score trend</h2><TrendingUp/></div>
  {!last?<div className="insight-empty"><TrendingUp/><b>No scores yet</b><small>Save a mock score to start your chart. Scores are converted to percentages.</small></div>:<>
  <div className="graphsum">{last.pct}% <span>Latest {delta!==null?' · '+(delta>0?'+':'')+delta+' pts vs previous':''}</span></div>
  <div className="score-plot">
   {Array.from({length:(100-min)/25+1},(_,k)=>min+k*25).map(n=><div className="gridline" key={n} style={{bottom:scale(n)+'%'}}><small>{n}%</small></div>)}
   <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="scorewash" x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--accent)" stopOpacity=".24"/><stop offset="1" stopColor="var(--accent)" stopOpacity=".01"/></linearGradient></defs>
    <polygon points={x(0)+',100 '+line+' '+x(points.length-1)+',100'} fill="url(#scorewash)"/>
    <polyline points={line} fill="none" vectorEffect="non-scaling-stroke" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round"/>
   </svg>
   {points.map(({i,pct},k)=><button key={i.id} aria-label={i.title+' · '+fmt(i.done)+' · '+pct+'%'} aria-pressed={selected?.i.id===i.id} style={{left:x(k)+'%',bottom:scale(pct)+'%'}} onClick={()=>choose(i.id)}><i/></button>)}
   <div className="axis-labels"><small>{fmt(points[0].i.done)}</small>{points.length>1&&<small>{fmt(last.i.done)}</small>}</div>
  </div>
  {selected&&<button className="selected-mock" onClick={()=>show(selected.i)}><span>{selected.i.title}<small>{fmt(selected.i.done)} · {selected.i.score}</small></span><strong>{selected.pct}%</strong><ChevronRight/></button>}
  <small>Last {points.length} scored {points.length===1?'mock':'mocks'} by completion date</small></>}
 </section>
 <section className="panel">
  <div className="between"><h2>Weak subjects</h2><ListChecks/></div>
  {!weak.length?<div className="insight-empty"><ListChecks/><b>No mistakes logged</b><small>Use “Add mistake” on a completed mock to rank subjects by mistakes.</small></div>:<>
  <p className="muted">Mistakes across completed mocks</p>
  <div className="weak-list">{weak.map(s=><div key={s.name}><div className="between"><b>{s.name}</b><strong>{s.total}</strong></div><div className="meter">{s.counts.map((n,k)=><i key={k} className={'bg'+k} style={{width:n/weak[0].total*100+'%'}}/>)}</div>
  <small>{s.counts.map((n,k)=>n?mistakeTags[k]+' '+n:'').filter(Boolean).join(' · ')}</small></div>)}</div>
  <div className="legend">{totals.map((n,k)=>!!n&&<span key={k}><b className={'bg'+k}/>{mistakeTags[k]} {n}</span>)}</div></>}
 </section></div>
}
