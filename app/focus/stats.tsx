'use client'
import {useState} from 'react'
import {Award} from 'lucide-react'
import {quantity} from '../metrics'
import {syllabusCounts,duration,fmt,goalItems,monday,scheduled,selectedGoal,shift,type Item,type UniversalPlan} from '../model'
import {complete,dateOf,minute,percentage,projection,pieces,pomodoro,rewards,summary,total,type Session} from './core'
import {type Focus} from './sync'
import type {Actions} from './records'
export type ReportProps={focus:Focus,plan:UniversalPlan,today:string}

export function details({focus,plan,today}:ReportProps){
 const goal=selectedGoal(plan),items=goalItems(plan),rows=focus.data.rows.filter(s=>s.track===goal.id)
 const targets=focus.data.state.prefs.targets[goal.id]??{month:Math.ceil(goal.dailyHours*30),freeze:0}
 const stats=summary(items,rows,today,targets.freeze,focus.data.state.prefs.weeklyFreeze?.includes(goal.id),plan.streakMinutes,plan.studyZone)
 return {goal,items,rows,stats,targets,target:goal.dailyHours*60}
}
export function Meter({name,value,max,unit='time'}:{name:string,value:number,max:number,unit?:string}){
 const pct=percentage(value,max),show=unit==='time'?duration:(n:number)=>String(n)
 return <div className="fw-meter"><div><b>{name}</b><strong>{pct}%</strong></div><div className="meter"><i style={{width:Math.min(100,pct)+'%'}}/></div><small>{show(value)} of {show(max)} {unit==='time'?'':unit}</small></div>
}
export function Grid({values}:{values:Record<string,string|number>}){
 return <div className="fw-values">{Object.entries(values).map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
}
function rank(data:Map<string,number>){return [...data].sort((a,b)=>b[1]-a[1])}
function Distribution({data,title}:{data:Map<string,number>,title:string}){
 const [active,pick]=useState('')
 const list=rank(data),sum=list.reduce((a,b)=>a+b[1],0)
 return <section className="panel"><h2>{title}</h2>{!list.length&&<p>No matching study time.</p>}
 <div className="fw-bars">{list.map(([name,n])=><button key={name} aria-pressed={name===active} onClick={()=>pick(active===name?'':name)}><span>{name}</span><b>{active===name?percentage(n,sum)+'%':duration(n)}</b><i style={{width:100*n/list[0][1]+'%'}}/></button>)}</div></section>
}
export function taskMinutes(i:Item,rows:Session[]){
 return rows.filter(s=>s.task===i.id||s.topic===i.id).reduce((n,s)=>n+total(s.spans)/minute,0)
}
export function Analytics(props:ReportProps){
 const {today}=props,{goal,items,stats,rows,target}=details(props)
 const [range,set]=useState('This week'),[start,from]=useState(monday(today)),[end,to]=useState(today),[year,choose]=useState(+today.slice(0,4))
 const a=range==='Today'?today:range==='This week'?monday(today):range==='This month'?today.slice(0,7)+'-01':range==='This year'?today.slice(0,4)+'-01-01':start
 const b=range==='Custom'?end:today
 const inside=(d:string)=>!!a&&!!b&&d>=a&&d<=b&&d<=today
 const subset=rows.filter(s=>inside(dateOf(s.end,props.plan.studyZone)))
 const studied=items.filter(i=>inside(i.done)&&i.actual>0&&(scheduled(i)||i.kind==='Session'))
 const subjects=new Map<string,number>(),topics=new Map<string,number>(),hours=new Map<string,number>(),days=new Map<string,number>()
 const add=(m:Map<string,number>,k:string,n:number)=>m.set(k,(m.get(k)||0)+n)
 const names=new Map(items.map(i=>[i.id,i.title]))
 for(const i of studied){
  add(subjects,i.group||'Unassigned',i.actual);add(days,i.done,i.actual)
  const topic=i.kind==='Topic'?i.title:names.get(i.relatedTopicId||i.revisionOf||'')||('focusTopic' in i?String(i.focusTopic):'')
  add(topics,topic||'No linked topic',i.actual)
 }
 const lastMonth=shift(today.slice(0,7)+'-01',-1)
 const priorMonth=stats.range(lastMonth.slice(0,7)+'-01',lastMonth)
 const dayCount=Math.max(0,1+(Date.parse(b>today?today:b)-Date.parse(a))/86400000)
 const hits=[...days.values()].filter(v=>v>=target).length
 const breaks=Object.entries(props.focus.data.state.breaks||{}).reduce((n,[key,value])=>key.startsWith(goal.id+'|')&&inside(key.split('|')[1])?n+value/minute:n,0)
 let timed=0
 const actual=new Map<string,number>()
 for(const s of rows){
  const credit=[...pieces(s,props.plan.studyZone)].reduce((v,[d,n])=>v+(inside(d)?n/minute:0),0)
  timed+=credit
  for(const id of new Set([s.topic,s.task]))if(id&&credit)add(actual,id,credit)
  for(const [lo,hi] of s.spans)for(let t=lo;t<hi;){
   const h=Math.floor((t+330*minute)/(60*minute)),next=Math.min(hi,(h+1)*60*minute-330*minute)
   if(inside(dateOf(t,props.plan.studyZone)))add(hours,String(h%24).padStart(2,'0')+':00', (next-t)/minute)
   t=next
  }
 }
 for(const i of studied)if(!i.id.startsWith('focus:'))add(actual,i.relatedTopicId||i.id,i.actual)
 const tasks=items.filter(i=>scheduled(i)&&(inside(i.date)||actual.has(i.id)))
 const totalTime=a&&b?stats.range(a,b):0,leading=rank(subjects)[0],last=rank(subjects).at(-1)
 const periods=new Map<string,Set<string>>()
 for(const s of subset){
  const h=new Date(s.start+330*minute).getUTCHours()
  const label=h<5?'overnight':h<12?'in the morning':h<17?'in the afternoon':'in the evening'
  if(!periods.has(label))periods.set(label,new Set())
  periods.get(label)!.add(dateOf(s.start,props.plan.studyZone))
 }
 const slots=[...periods].sort((a,b)=>b[1].size-a[1].size)
 const first=year+'-01-01',cells=(Date.parse((year+1)+'-01-01')-Date.parse(first))/86400000
 const syllabus=syllabusCounts(props.plan),work=items.filter(i=>scheduled(i)&&i.kind!=='Topic')
 return <div className="fw fw-report">
 <section className="panel"><div className="fw-line"><h2>Study progress</h2><small>{goal.name} · {props.plan.studyZone||'Asia/Kolkata'}</small></div>
 <Grid values={{Today:duration(stats.today),'This week':duration(stats.week),'This month':duration(stats.month),'All time':duration(stats.all),'Current streak':quantity(stats.current,'day'),'Best streak':quantity(stats.best,'day')}}/>
 <details><summary title="Only recorded focus and stopwatch minutes count. Pauses, breaks and manual entries are excluded.">{stats.remaining?'Study '+quantity(stats.remaining,'more minute')+' to qualify today':'Streak goal met today'}</summary>
 <p>Accumulate {props.plan.streakMinutes||15} minutes of focus or stopwatch time in a calendar day. Breaks, pauses and manual entries do not count. Adjust your personal minimum in Settings.</p></details>
 <div className="fw-pair"><Meter name="Daily study time" value={stats.today} max={target}/><Meter name="Weekly study time" value={stats.week} max={target*7}/>
 {Object.entries(syllabus).map(([key,v])=><Meter key={key} name={key==='official'?'Official syllabus':key==='personal'?'Personal topics':'Total topics'} value={v.done} max={v.total} unit="topics"/>)}
 {!!work.length&&<Meter name="Task completion" value={work.filter(i=>i.done).length} max={work.length} unit="tasks"/>}</div></section>
 <section className="panel"><div className="fw-line"><h2>Focus analytics</h2><select aria-label="Report range" value={range} onChange={e=>set(e.target.value)}>{['Today','This week','This month','This year','Custom'].map(m=><option key={m}>{m}</option>)}</select></div>
 {range==='Custom'&&<div className="fw-pair"><label>From<input type="date" max={b} value={start} onChange={e=>from(e.target.value)}/></label><label>Through<input type="date" min={a} max={today} value={end} onChange={e=>to(e.target.value)}/></label></div>}
 <Grid values={{'Study time':duration(totalTime),Pomodoros:subset.filter(pomodoro).length,'Avg. session':subset.length?duration(subset.reduce((n,s)=>n+total(s.spans),0)/minute/subset.length):'—',Completed:subset.filter(complete).length,Interrupted:subset.filter(s=>!complete(s)).length,'Top day':days.size?fmt(rank(days)[0][0]):'—','Top hour (IST)':rank(hours)[0]?.[0]||'—'}}/>
 <Grid values={{'Week so far / last week':duration(stats.week)+' / '+duration(stats.prior),'Month so far / last month':duration(stats.month)+' / '+duration(priorMonth),'Daily target hit rate':dayCount?percentage(hits,dayCount)+'%':'—','Timed focus':duration(timed),'Recorded breaks':breaks?duration(breaks):'—','Focus to break ratio':breaks?(timed/breaks).toFixed(2)+' : 1':'—'}}/>
 <p>Target rate counts calendar days in the selected range. Breaks are tracked separately from study time from this update onward.</p>
 <p>Study time includes manual logs. Timer counts use the end date. Minutes follow the day and hour you studied.</p>
 {slots[0]?.[1].size>=3&&slots[0][1].size>(slots[1]?.[1].size||0)&&<p>You started sessions {slots[0][0]} on {slots[0][1].size} days, more often than in any other time period.</p>}
 {!!stats.today&&stats.today<target&&<p>{duration(target-stats.today)} left to reach today’s study goal.</p>}
 {stats.prior>0&&stats.week>stats.prior&&<p>You have studied {duration(stats.week-stats.prior)} longer than all of last week.</p>}
 {leading&&leading[0]!=='Unassigned'&&leading[1]>totalTime/2&&days.size>=2&&<p>{leading[0]} accounts for {percentage(leading[1],totalTime)}% of study time in this range.</p>}
 {last&&leading&&last[0]!=='Unassigned'&&last[1]<leading[1]/2&&days.size>=3&&<p>{last[0]} received the least recorded time among subjects studied in this range.</p>}</section>
 <div className="fw-pair"><Distribution data={subjects} title="By subject"/><Distribution data={topics} title="By topic"/></div>
 <section className="panel"><div className="fw-line"><h2>Study calendar</h2><select aria-label="Calendar year" value={year} onChange={e=>choose(+e.target.value)}>{[...new Set([+today.slice(0,4),...[...stats.days.keys()].map(d=>+d.slice(0,4)),year])].sort().map(y=><option key={y}>{y}</option>)}</select></div>
 <div className="fw-scroll"><div className="fw-heat">{Array.from({length:cells},(_,i)=>{
  const d=shift(first,i),n=stats.days.get(d)||0,label=d+' · '+duration(n)
  return <button key={d} title={label} aria-label={label} disabled={d>today} style={{gridRow:i?undefined:(new Date(first).getUTCDay()+6)%7+1,background:n?'var(--hot)':'var(--line)',opacity:n?.3+.7*Math.min(1,n/target):1}} onClick={()=>{set('Custom');from(d);to(d)}}/>
 })}</div></div><small>Monday to Sunday · darker cells indicate more time. Select a day to filter.</small></section>
 <section className="panel"><h2>Actual vs planned</h2>{!tasks.length&&<p>No tasks in this range.</p>}<div className="fw-list">{tasks.map(i=><div className="fw-line" key={i.id}><span>{i.title}</span><b>{duration(actual.get(i.id)||0)} / {duration(i.minutes)}</b></div>)}</div></section>
 </div>
}
export function Challenges(props:ReportProps&Pick<Actions,'savePlan'|'saving'>){
 const {goal,targets,target}=details(props),{focus,today,plan}=props
 const rows=focus.confirmed.rows.filter(s=>s.track===goal.id)
 const prefs=focus.data.state.prefs,weekly=prefs.weeklyFreeze||[],enabled=weekly.includes(goal.id),challenges=prefs.challenges||[]
 const mine=challenges.filter(c=>c.track===goal.id)
 const {level,xp,badges}=rewards(rows,today,plan.streakMinutes,plan.studyZone)
 const stats=summary(projection(rows,today,plan.studyZone),rows,today,targets.freeze,focus.data.state.prefs.weeklyFreeze?.includes(goal.id),plan.streakMinutes,plan.studyZone)
 return <div className="fw-stack"><section className="panel"><h2>Level {level} · {xp} XP</h2>
 <p>{focus.owner==='guest'?'Guest sessions earn local rewards only. Timer sessions':'Verified focus sessions'} earn 1 XP per full minute and 5 extra per completed Pomodoro. Every 500 XP unlocks a level.</p>
 <Grid values={{'Focus streak':quantity(stats.current,'day'),'Best streak':quantity(stats.best,'day'),'Longest session':duration(rows.reduce((n,s)=>Math.max(n,total(s.spans)/minute),0)),'Best day':duration(Math.max(0,...stats.days.values()))}}/>
 <Meter name="Daily challenge" value={stats.today} max={target}/><Meter name="Weekly challenge" value={stats.week} max={target*7}/><Meter name="Monthly challenge" value={stats.month} max={targets.month*60}/>
 {focus.owner==='guest'&&<form className="fw-line" onSubmit={e=>{
  e.preventDefault()
  const dailyHours=Number(new FormData(e.currentTarget).get('daily'))/60
  props.savePlan({...props.plan,goal:dailyHours,goals:props.plan.goals.map(g=>g.id===goal.id?{...g,dailyHours}:g)},'Guest goal saved')
 }}><label>Daily focus minutes<input type="number" required name="daily" min={30} max={1440} defaultValue={target}/></label><button className="btn" disabled={props.saving}>Save daily goal</button></form>}
 <form className="fw-line" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);void focus.send({type:'settings',patch:{weeklyFreeze:form.has('weekly')?[...new Set([...weekly,goal.id])]:weekly.filter(x=>x!==goal.id),targets:{...focus.data.state.prefs.targets,[goal.id]:{month:Number(form.get('month')),freeze:Number(form.get('freeze'))}}}})}}>
 <label>Monthly hours<input type="number" name="month" min={1} max={744} required defaultValue={targets.month}/></label><label>Freezes per streak<input type="number" name="freeze" min={0} max={5} required defaultValue={targets.freeze}/></label><label className="fw-check"><input name="weekly" type="checkbox" defaultChecked={enabled}/>Use one freeze per week instead</label><button className="btn">Save goals</button></form>
 <p>{stats.used} of {enabled?1:targets.freeze} freezes used {enabled?'this week':'this streak'}. A freeze bridges a missed day without crediting it. Consecutive-day badges require real study days.</p></section>
 <section className="panel"><h2>Daily rewards</h2>
 <p>{stats.today>=target?'★ Daily star earned!':duration(target-stats.today)+' of timer focus left for today’s star.'} Stars use your current target. Manual and imported minutes are excluded.</p>
 <details><summary>Star history · {[...stats.days.values()].filter(n=>n>=target).length} days</summary>{[...stats.days].filter(([,n])=>n>=target).sort(([a],[b])=>b.localeCompare(a)).map(([d,n])=><p key={d}>★ {d} · {duration(n)}</p>)}</details></section>
 <section className="panel"><h2>Custom challenges</h2>
 <form className="fw-stack" onSubmit={e=>{
  e.preventDefault()
  const data=new FormData(e.currentTarget),field=(k:string)=>String(data.get(k)).trim()
  const challenge={id:crypto.randomUUID(),track:goal.id,name:field('name'),start:field('start'),end:field('end'),minutes:Number(field('minutes'))}
  if(!challenge.name||challenge.end<challenge.start||challenges.length>=100)return focus.tell('Check the name, dates and 100-challenge limit.')
  void focus.send({type:'settings',patch:{challenges:[...challenges,challenge]}});e.currentTarget.reset()
 }}>
 <div className="fw-pair"><label>Challenge name<input required name="name" maxLength={70}/></label><label>Target minutes<input required name="minutes" type="number" min={1} max={525600} defaultValue={120}/></label>
 <label>From<input required name="start" type="date" defaultValue={today}/></label><label>Through<input required name="end" type="date" defaultValue={shift(today,6)}/></label></div>
 <button className="btn">Add challenge</button></form>
 {mine.map(c=>{
 const value=stats.range(c.start,c.end)
 return <div key={c.id}><Meter name={c.name} value={value} max={c.minutes}/><div className="fw-line"><small>{c.start} – {c.end} · {value>=c.minutes?'★ Completed':c.end<today?'Ended':c.start>today?'Upcoming':'Active'}</small><button onClick={()=>{if(confirm('Remove this challenge?'))void focus.send({type:'settings',patch:{challenges:challenges.filter(x=>x.id!==c.id)}})}}>Remove</button></div></div>
 })}</section>
 <section className="panel"><h2>Achievements</h2><div className="fw-pair">{badges.map(([name,rule,earned])=><div className={'fw-award '+(earned?'earned':'')} key={name}><Award/><div><b>{name}</b><small>{rule} · {earned?'Earned':'Locked'}</small></div></div>)}</div></section></div>
}
