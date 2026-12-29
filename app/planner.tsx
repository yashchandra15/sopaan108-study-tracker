"use client"
import {useEffect,useState,useRef,type FormEvent} from 'react'
import {LayoutDashboard,CalendarDays,ChartNoAxesColumn,Target,BookOpen,CodeXml,BriefcaseBusiness,ClipboardList,RotateCcw,Settings,Plus,Clock3,ChevronLeft,ChevronRight,ChevronDown,Flame,Menu,X,Check,Ellipsis,Trash2,Timer,Search,Flag,NotebookPen,CheckCircle2,Sun,Sunset,Moon,Copy} from 'lucide-react'
import {Habits,HabitStrip} from './habits'
import {ThemeToggle, AppearanceSettings} from './appearance'
import {FocusBar,Alerts,Dates,MockFields,MockCharts} from './insights'
import {suggested,scorePercent,reminders} from './study'
import Art from './art'
import Brand from './brand'
import {GoalFields,readGoal} from './goal-fields'
import {SignOut} from './login/auth-form'
import {categories,short,kinds,groups,blank,stamp,fmt,shift,week,duration,streak,scheduled,order,priority,at,goalOf,goalTitle,goalTrack,targetOf,targetDateSchema,suggestedTopics,type Kind,type Item,type Plan} from './model'
const nav=["Dashboard","Weekly timetable","Progress","Goals & notes","GATE subjects","DSA & Coding","Placements","Mock tests","Revision queue","Habit tracker","Other exams"]
const icons=[LayoutDashboard,CalendarDays,ChartNoAxesColumn,Target,BookOpen,CodeXml,BriefcaseBusiness,ClipboardList,RotateCcw,Flame,BookOpen]
const sum=(ns:number[])=>ns.reduce((s,n)=>s+n,0)
const dayName=(s:string)=>fmt(s,{weekday:'short'})
const longDate=(s:string)=>fmt(s,{weekday:"long",day:"numeric",month:"long",year:"numeric"})
const dd=(s:string)=>at(s).getUTCDate()
const newId=()=>crypto.randomUUID()
const studied=(i:Item)=>scheduled(i)||i.kind==='Session'
const trackLabel=['topics','problems','skills','topics']
const trackPage=(t:number)=>t===3?10:t+4
const isTrackPage=(p:number)=>(p>=4&&p<=6)||p===10
const minutes=(n:number)=>n<60?n+' min':duration(n)
const timeText=(t:string)=>t?((+t.slice(0,2)%12)||12)+t.slice(2)+(+t.slice(0,2)>=12?' PM':' AM'):''
function Legend({showOther}:{showOther:boolean}){return <div className="legend">{short.map((s,t)=>(t!==3||showOther)&&<span key={s}><b className={'bg'+t}/>{s}</span>)}</div>}
function Select({value,options,change,label}:{value:string,options:string[],change:(s:string)=>void,label:string}){return <div className="select"><select value={value} onChange={e=>change(e.target.value)} aria-label={label}>{options.map(s=><option key={s}>{s}</option>)}</select><ChevronDown size={15}/></div>}
function Chart({days,items,open,showOther}:{showOther:boolean,days:string[],items:Item[],open:(d:string)=>void}){
 const [mode,setMode]=useState("Planned")
 const planned=mode==="Planned"
 const daily=days.map(d=>categories.map((_,t)=>sum(items.filter(i=>i.track===t&&(planned?scheduled(i)&&i.date===d:studied(i)&&i.done===d)).map(i=>planned?i.minutes:i.actual))))
 const totals=daily.map(sum)
 const step=Math.max(1,Math.ceil(Math.max(...totals)/240))
 return <section className="panel graph"><div className="between"><h2>Study hours</h2><Select label="Study hours view" options={['Planned','Logged']} value={mode} change={setMode}/></div>
 <div className="graphsum">{duration(sum(totals))} <span>{planned?'planned':'logged'} {days.includes(stamp())?'this week':'· '+fmt(days[0])+' – '+fmt(days[6])}</span></div>
 <div className="chart">
 {[4,3,2,1,0].map(n=><div key={n} className="gridline" style={{bottom:n*25+'%'}}><small>{n*step}h</small></div>)}
 {daily.map((values,k)=><button key={k} className="bar" onClick={()=>open(days[k])} aria-label={longDate(days[k])+" "+duration(totals[k])}>
 <span className="tooltip">{dayName(days[k])} · {duration(totals[k])}</span>
 {values.map((v,t)=><i key={t} className={'bg'+t} style={{height:100*v/(240*step)+'%'}}/>)}<small>{dayName(days[k])}</small></button>)}
 {!sum(totals)&&<span className="nochart">No hours {planned?'planned':'logged'} yet</span>}
 </div><Legend showOther={showOther}/></section>
}
function Compare({items,days,showOther}:{items:Item[],days:string[],showOther:boolean}){
 const [mode,setMode]=useState("Planned")
 const planned=mode==='Planned'
 const tracks=showOther?[{label:'GATE',color:0,tracks:[0]},{label:'Coding',color:1,tracks:[1]},{label:'Placements',color:2,tracks:[2]},{label:'Other exams',color:3,tracks:[3]}]:[{label:'GATE',color:0,tracks:[0]},{label:'Placements',color:2,tracks:[1,2]}]
 const values=tracks.map(t=>sum(items.filter(i=>t.tracks.includes(i.track)&&(planned?scheduled(i)&&days.includes(i.date):studied(i)&&days.includes(i.done))).map(i=>planned?i.minutes:i.actual)))
 const total=sum(values)
 return <section className="panel balance"><div className="between"><h2>Prep balance</h2><Select label="Compare preparation" value={mode} change={setMode} options={["Planned","Logged"]}/></div>
 <p className="muted">{showOther?'Weekly split across preparation tracks':'Weekly split · DSA counts towards placements'}</p>
 <div className={'split '+(showOther?'split-four':'')}>{tracks.map((t,k)=><div key={t.color}><span><b className={'bg'+t.color}/>{t.label}</span><strong>{duration(values[k])} <small>{total?Math.round(values[k]/total*100):0}%</small></strong></div>)}</div>
 <div className="meter">{tracks.map((t,k)=><i key={t.color} className={'bg'+t.color} style={{width:(total?values[k]/total*100:0)+'%'}}/>)}</div></section>
}
export default function Planner({initial,version,todayKey,hour}:{initial:Plan,version:number,todayKey:string,hour:number}){
 const [plan,setPlan]=useState(initial),[today,setToday]=useState(todayKey),[day,setDay]=useState(todayKey)
 const [page,setPage]=useState(0),[menu,setMenu]=useState(false),[edit,setEdit]=useState<Item|null>(null),[modal,setModal]=useState(''),[remove,setRemove]=useState(false)
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('All'),[group,setGroup]=useState('All subjects')
 const [saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const rev=useRef(version),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const [base,setBase]=useState(todayKey),[reviews,setReviews]=useState<string[]>([])
 const [prompt,setPrompt]=useState(false)
 const items=plan.items,days=week(day),count=streak(items,today)
 const dialog=useRef<HTMLDialogElement>(null)
 const selected=items.filter(i=>i.date===day&&scheduled(i)).sort(order)
 const logged=items.filter(i=>studied(i)&&i.done===day)
 const total=sum(logged.map(i=>i.actual))
 const queue=items.filter(i=>i.kind==='Revision'&&!i.done).sort((a,b)=>a.date.localeCompare(b.date)||order(a,b))
 const events=reminders(items)
 const active=day===today
 const activeGoal=goalOf(plan),primaryTrack=goalTrack(activeGoal),showOther=primaryTrack===3||items.some(i=>i.track===3)||!!plan.habits?.some(h=>h.link==='exam')
 const track=page===10?3:isTrackPage(page)?page-4:primaryTrack
 const availableCategories=showOther?categories:categories.slice(0,3)
 const isNew=!items.some(i=>i.id===edit?.id)
 const defaultKind:Kind=page===7?'Mock test':page===8?'Revision':page===3?'Goal':'Topic'
 useEffect(()=>{const id=setInterval(()=>{let d=stamp();if(d!==today){if(active)setDay(d);setToday(d)}},30000);return ()=>clearInterval(id)},[today,active])
 useEffect(()=>{if(modal){if(!dialog.current?.open)dialog.current?.showModal();dialog.current?.scrollTo(0,0)}else dialog.current?.close()},[modal,edit?.id])
 useEffect(()=>{
  const route=()=>{if(location.hash==='#habits')setPage(9);else setPage(p=>p===9?0:p)}
  route();window.addEventListener('hashchange',route);return ()=>window.removeEventListener('hashchange',route)
 },[])
 function go(p:number){if(p===9||page===9)history.replaceState(null,'',p===9?'#habits':location.pathname+location.search);setPage(p);setMenu(false);setQuery('');setGroup('All subjects');setFilter('All');window.scrollTo(0,0)}
 function close(){setPrompt(false);setReviews([]);setModal('');setEdit(null);setError('');setRemove(false)}
 function show(i:Item){setError('');setReviews([]);setPrompt(false);setRemove(false);setEdit(i);setModal('item')}
 function add(kind:Kind=defaultKind,date=day,t=track){
  const i=blank(kind,t,kind==='Session'&&date>today?today:date,newId())
  if(kind==='Note'||kind==='Goal'){i.date='';i.minutes=0}
  if(group!=='All subjects'&&kind==='Topic')i.group=group
  show(i)
 }
 function patch(o:Partial<Item>){setError('');if(edit)setEdit({...edit,...o})}
 function suggest(d:string){setBase(d);setReviews(suggested(d))}
 function series(i:Item,auto=false){
  const d=i.done||(!i.done&&i.date>today?i.date:today)
  show({...blank('Revision',i.track,shift(d,1),newId()),title:i.title,notes:i.notes,group:i.group})
  setPrompt(auto);suggest(d)
 }
 async function deleteAccount(confirmation:string){
  if(saving)return
  setSaving(true);setError('')
  try{
   const r=await fetch('/api/account',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirmation})})
   if(!r.ok){const result=await r.json().catch(()=>null);setError(result?.message||'Could not delete the account. Try again.');return}
   window.location.replace('/login?deleted=1')
  }catch{setError('Could not confirm deletion. Check your connection and try signing in again or retry.')}finally{setSaving(false)}
 }
 async function save(data:Plan,msg:string,after?:()=>void){
  if(saving)return
  setError('');setSaving(true)
  try{
   const r=await fetch('/api/planner',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:rev.current,data})})
   if(!r.ok){setError(r.status===409?'Changes were made in another tab. Reload before editing.':r.status===400?'Check the form values and try again.':'Could not save. Check your connection and try again.');return}
   rev.current++;setPlan(data);if(modal)close();after?.();setNotice(msg);clearTimeout(timer.current);timer.current=setTimeout(()=>setNotice(''),2500)
  }catch{setError("Could not save. Check your connection and try again.")}finally{setSaving(false)}
 }
 function store(i:Item,msg="Saved"){
  const found=items.find(x=>x.id===i.id)
  const offer=i.done&&!found?.done&&['Topic','Session'].includes(i.kind)
  save({...plan,items:found?items.map(x=>x.id===i.id?i:x):[...items,i]},msg,offer?()=>series(i,true):undefined)
 }
 function toggle(i:Item){
  const done=i.done?'':today
  store({...i,done,actual:done&&studied(i)?i.minutes:0},done?studied(i)?'Done! Logged '+minutes(i.minutes):'Goal completed':'Marked as pending')
 }
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=new FormData(e.currentTarget)
  if(modal==='delete-account'){void deleteAccount(String(form.get('confirmation')));return}
  if(modal==='exam'){
   const date=targetDateSchema.safeParse(form.get('examDate'));if(!date.success)return setError('Choose a valid target date.')
   save({...plan,examDate:date.data},'Countdown updated');return
  }
  if(modal==='alerts')return
  if(modal==='settings'){
   const name=String(form.get('name')).trim()
   if(!name)return setError('Enter a name.')
   const choice=readGoal(form)
   if(!choice.success)return setError('Choose a valid goal and target date.')
   const changed=JSON.stringify(choice.data.primaryGoal)!==JSON.stringify(activeGoal)||choice.data.examDate!==targetOf(plan)
   if(changed&&!form.get('confirmGoal'))return setError('Confirm the goal change before saving.')
   const additions=changed&&form.get('addTopics')?suggestedTopics(choice.data.primaryGoal,today,items,newId):[]
   save({...plan,...choice.data,name,goal:Number(form.get('goal')),items:[...items,...additions]},"Settings saved");return
  }
  if(!edit)return
  if(!edit.title.trim())return setError("Enter a title.")
  const i={...edit,title:edit.title.trim()}
  if(i.kind==='Mock test'){
   i.score=i.score.trim()
   if(i.score&&scorePercent(i.score)===null&&items.find(x=>x.id===i.id)?.score!==i.score)return setError('Use a score like 42/60 or 70%, between zero and the maximum.')
   if(i.mistakes?.some(m=>!m.subject.trim()))return setError('Add a subject for each mistake.')
   i.mistakes=i.mistakes?.map(m=>({...m,subject:m.subject.trim()}))
  }
  if(i.kind==='Revision'&&reviews.length){
   const chosen=reviews.filter(Boolean)
   if(!chosen.length)return setError('Select at least one review date.')
   if(new Set(chosen).size!==chosen.length)return setError('Choose a different date for each revision.')
   const fresh=chosen.filter(d=>!items.some(x=>x.kind==='Revision'&&x.track===i.track&&x.title.toLowerCase()===i.title.toLowerCase()&&x.group===i.group&&x.date===d))
   if(!fresh.length)return setError('These reviews are already in your queue or completed. Pick another date.')
   const batch=fresh.map(date=>({...i,id:newId(),date,done:'',actual:0,deadline:''}))
   save({...plan,items:[...items,...batch]},batch.length+' revision'+(batch.length===1?'':'s')+' added'+(fresh.length<chosen.length?' · Existing dates skipped':''));return
  }
  if(i.kind==='Session'){i.done=i.date;i.actual=i.minutes;i.deadline='';i.time=''}
  if(i.kind==='Note'){i.deadline='';i.done=''}
  if(!studied(i)){i.date='';i.time='';i.minutes=i.actual=0}
  if(!i.done)i.actual=0
  store(i,i.kind==='Session'?'Session saved':i.kind+' saved')
 }
 function revise(i:Item){series(i)}
 function jump(d:string){setDay(d);go(0)}
 function navBtn(n:number){const Icon=icons[n];return <button key={n} className={'navbtn '+(page===n?'active':'')} onClick={()=>go(n)}><Icon/>{nav[n]}{n===8&&!!queue.filter(i=>i.date<=today).length&&<b>{queue.filter(i=>i.date<=today).length}</b>}</button>}
 function row(i:Item,context="list"){
 const compact=context==='queue',daily=context==='daily',log=context==='log',checkable=!['Session','Note'].includes(i.kind)&&!log
 const detail=[i.kind==='Goal'||i.kind==='Note'?i.kind:'',i.group,!daily&&i.date&&!log?(i.date===today?'Today':fmt(i.date)):'',!daily&&!compact&&!log?timeText(i.time):'',i.deadline?'Due '+fmt(i.deadline):'',i.score?'Score '+i.score:'',...(i.mistakes||[]).map(m=>m.subject+' · '+m.tag+' × '+m.count)].filter(Boolean).join(' · ')
 return <div key={i.id} className={'row '+(i.done&&!log?'finished ':'')+context}>
 {compact?<span className={'tile c'+i.track}>{i.track===0?<BookOpen/>:i.track===1?<CodeXml/>:<BriefcaseBusiness/>}</span>:checkable?<button className="checkbox" disabled={saving} role="checkbox" aria-checked={!!i.done} aria-label={'Complete '+i.title} onClick={()=>toggle(i)}>{i.done&&<Check size={15} strokeWidth={3}/>}</button>:<span className={'tile c'+i.track}>{i.kind==="Note"?<NotebookPen/>:<Clock3/>}</span>}
 <button className="rowtext" onClick={()=>show(i)}><strong>{i.title}</strong>
 {!compact&&<div className="extra"><span className={'tag c'+i.track}>{short[i.track]}</span>{i.priority==='High'&&<Flag size={14} color="#e15428" fill="#ffac87"/>}{daily&&i.kind!=='Topic'&&<small>{i.kind}</small>}{detail&&<small>{detail}</small>}</div>}
 {compact&&<small>{i.group||short[i.track]}</small>}
 {!daily&&!compact&&!log&&i.notes&&<p>{i.notes}</p>}
 </button>
 {compact?<button className={'due '+(i.date<=today?'urgent':'')} onClick={()=>show(i)}>{i.date===today?'Today':i.date===shift(today,1)?'Tomorrow':fmt(i.date)}</button>:<>
 {studied(i)&&<span className="duration"><Clock3/>{minutes(i.done?i.actual:i.minutes)}</span>}
 {(!daily&&!log&&studied(i))&&<button className="icon revive" onClick={()=>revise(i)} title="Schedule revision" aria-label={'Schedule revision for '+i.title}><RotateCcw/></button>}
 <button className="icon" onClick={()=>show(i)} aria-label={'Edit '+i.title}><Ellipsis/></button></>}
 </div>}
 const changeWeek=(n:number)=>setDay(shift(day,7*n))
 const dates=<div className="datebar"><button aria-label="Previous week" className="icon" onClick={()=>changeWeek(-1)}><ChevronLeft/></button>{days.map(d=><button key={d} aria-label={longDate(d)} onClick={()=>setDay(d)} className={(d===day?'chosen ':'')+(d===today?'current':'')}><small>{dayName(d)}</small><strong>{dd(d)}</strong></button>)}<button aria-label="Next week" className="icon" onClick={()=>changeWeek(1)}><ChevronRight/></button></div>
 const weekNav=<div className="weeknav"><button aria-label="Previous week" className="icon" onClick={()=>changeWeek(-1)}><ChevronLeft/></button><b>{fmt(days[0])} – {fmt(days[6],{month:"short",day:"numeric",year:"numeric"})}</b><button aria-label="Next week" className="icon" onClick={()=>changeWeek(1)}><ChevronRight/></button><button className="link" onClick={()=>setDay(today)}>Today</button></div>
 const bars=<Chart days={days} items={items} open={jump} showOther={showOther}/>
 const balance=<Compare items={items} days={days} showOther={showOther}/>
 const dailySummary=<section className="panel summary"><div className="between"><h2>Daily progress</h2><button className="link" onClick={()=>setModal("settings")}>Edit goal</button></div><div className="graphsum">{duration(total)} <span>of {duration(Math.round(plan.goal*60))} studied · {active?'Today':fmt(day)}</span></div><div className="meter"><i className="bg0" style={{width:Math.min(100,total/(plan.goal*60)*100)+'%'}}/></div></section>
 const agenda=<section className="panel agenda"><div className="between"><h2>{active?"Today’s plan":fmt(day,{weekday:"short",day:"numeric",month:"short"})}{!active&&<button className="link return" onClick={()=>setDay(today)}>Today</button>}</h2><span className="counter">{selected.filter(i=>i.done).length} of {selected.length} done</span></div>{dates}
 {selected.map(i=>row(i,"daily"))}
 {!selected.length&&<div className="empty">No tasks planned for this day.</div>}
 <button className="addrow" onClick={()=>add()}><Plus size={18}/> Add task</button></section>
 const revision=<section className="panel revisions"><div className="between"><h2>Revision queue</h2><button className="link" onClick={()=>go(8)}>View all</button></div>{queue.slice(0,3).map(i=>row(i,"queue"))}{!queue.length&&<button className="addrow" onClick={()=>add("Revision")}><Plus/> Add revision</button>}</section>
 function overview(){
 return <><FocusBar title={goalTitle(activeGoal)} date={targetOf(plan)} today={today} events={events} open={setModal}/><div className={"cards "+(showOther?"with-exams":"")}>{availableCategories.map((c,t)=>{
 const list=items.filter(i=>i.kind==='Topic'&&i.track===t),done=list.filter(i=>i.done).length,pct=Math.round(100*done/(list.length||1))
 return <button className={'card c'+t} key={t} onClick={()=>go(trackPage(t))}>
 <Art n={t===3?0:t}/><h2>{t===3&&activeGoal.kind==='custom'?activeGoal.name:c}</h2><div className="stats"><strong>{done}</strong> / {list.length} <span className="unit">{trackLabel[t]}</span></div>
 <div className="cardfoot"><div className="meter"><i className={'bg'+t} style={{width:pct+'%'}}/></div><b>{pct}%</b></div></button>})}</div>
 <HabitStrip plan={plan} today={today} open={()=>go(9)}/>
 <div className="cols"><div className="stack">{agenda}{dailySummary}{balance}</div><div className="stack">{bars}{revision}<section className="panel"><div className="between"><h2>Mock tests</h2><button className="link" onClick={()=>go(7)}>View all</button></div>{items.filter(i=>i.kind==='Mock test'&&!i.done).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,2).map(i=>row(i,'queue'))}{!items.some(i=>i.kind==='Mock test'&&!i.done)&&<button className="addrow" onClick={()=>add("Mock test")}>Schedule a mock</button>}</section></div></div></>}
 function timetable(){
 const scheduledWeek=items.filter(i=>scheduled(i)&&days.includes(i.date))
 return <section className="panel schedule"><div className="between wrap">{weekNav}<button className="btn" disabled={!scheduledWeek.length} onClick={()=>setModal('copy')}><Copy/>Copy week</button></div>
 {days.map(d=>{
 const list=scheduledWeek.filter(i=>i.date===d).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
 return <div key={d} className="dayline"><button className={'daytitle '+(d===today?'orange':'')} onClick={()=>jump(d)}><b>{dayName(d)} {dd(d)}</b><small>{duration(sum(list.map(i=>i.minutes)))}</small></button><div className="blocks">{list.map(i=><button key={i.id} className={'block c'+i.track} onClick={()=>show(i)}><small>{timeText(i.time)||short[i.track]} · {minutes(i.minutes)}</small><strong>{i.done?'✓ ':''}{i.title}</strong></button>)}<button className="icon" aria-label={'Add task on '+longDate(d)} onClick={()=>add('Topic',d)}><Plus/></button></div></div>})}</section>}
 function progress(){
 return <div className="cols"><div className="stack"><section className="panel"><div className="between wrap"><h2>Study log</h2>{!active&&<button className="link" onClick={()=>setDay(today)}>Today</button>}<span className="muted">{fmt(day,{day:'numeric',month:'long',year:'numeric'})}</span></div>{dates}
 {logged.map(i=>row(i,'log'))}{!logged.length&&<div className="empty">Complete a task or log a study session to see it here.</div>}
 {day<=today&&<button className="addrow" onClick={()=>add('Session')}><Plus/>Log session</button>}</section>
 {dailySummary}
 <section className="panel"><h2>Study streak</h2><div className="graphsum">{count} {count===1?'day':'days'}</div><p className="muted">Complete a task or log a session each day to build your streak. Days reset at midnight IST.</p></section></div>
 <div className="stack">{bars}{balance}</div></div>}
 function collection(){
 const notes=page===3,topics=isTrackPage(page)
 const all=items.filter(i=>notes?i.kind==='Goal'||i.kind==='Note':topics?i.kind==='Topic'&&i.track===track:i.kind===defaultKind)
 const subjectNames=Array.from(new Set(all.map(i=>i.group||'Other')))
 const filtered=all.filter(i=>(filter==='All'||(notes?i.kind===filter:filter==='Completed'?!!i.done:filter==='Pending'?!i.done:!i.done&&!!i.date&&i.date<=today))&&(!topics||group==='All subjects'||(i.group||'Other')===group)&&[i.title,i.notes,i.group].join(' ').toLowerCase().includes(query.toLowerCase()))
 .sort((a,b)=>Number(!!a.done)-Number(!!b.done)||priority(a)-priority(b)||(a.deadline||a.date||'z').localeCompare(b.deadline||b.date||'z')||order(a,b))
 return <>{page===7&&<MockCharts items={all} show={show}/>}<section className="panel list"><div className="between wrap"><h2>{notes?'My goals & notes':topics?categories[track]:page===7?'Test schedule & scores':'Revision schedule'}</h2>
 <span className="muted">{notes?all.filter(i=>i.kind==='Goal'&&!i.done).length+' open goals':all.filter(i=>i.done).length+' of '+all.length+' completed'}</span></div>
 {page===8&&<div className="series-info"><span>Review after 1, 3, 7 and 21 days, or choose your own dates.</span><button className="link" onClick={()=>{add('Revision',today);suggest(today)}}><RotateCcw/>Plan a series</button></div>}
 <div className="filters"><label className="search"><Search/><input placeholder="Search by title, subject or notes" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 {topics&&<Select value={group} label="Subject" options={['All subjects',...subjectNames]} change={setGroup}/>}
 <Select value={filter} options={notes?['All','Goal','Note']:['All','Pending','Due today or earlier','Completed']} label="Filter" change={setFilter}/></div>
 {topics?[...new Set(filtered.map(i=>i.group||'Other'))].map(g=>{
 const batch=filtered.filter(i=>(i.group||'Other')===g)
 return <div key={g} className="subject"><div className="between"><h3>{g}</h3><button className="icon" aria-label={'Add topic in '+g} onClick={()=>show({...blank('Topic',track,day,newId()),group:g})}><Plus/></button></div>{batch.map(i=>row(i))}</div>
 }):filtered.map(i=>row(i))}
 {!filtered.length&&<div className="empty">{all.length?'No matches. Try changing your filters.':'Nothing added yet.'}<button className="link" onClick={()=>add()}>Add {defaultKind.toLowerCase()}</button></div>}</section></>}
 const isLog=edit?.kind==='Session',isNote=edit?.kind==='Note',isGoal=edit?.kind==='Goal'
 const currentWeek=items.filter(i=>scheduled(i)&&days.includes(i.date))
 const addTitle=page===3?'Add goal':page===7?'Add mock':page===8?'Add revision':page>=4?'Add topic':'Add task'
 const Mood=hour<6||hour>=20?Moon:hour>=17?Sunset:Sun
 return <div className="app">
 {menu&&<button className="shade" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
 <aside className={menu?'open':''}>
 <div className="side-brand"><Brand onHome={()=>go(0)}/><ThemeToggle/></div>
 <nav><small>Workspace</small>{[0,9,1,2,3].map(navBtn)}
 <small>Preparation</small>{(showOther?[4,5,6,10,7,8]:[4,5,6,7,8]).map(navBtn)}</nav>
 <div className="asidefoot">
 <button className="streak" onClick={()=>{setDay(today);go(2)}}><div><Flame fill="#ff7d36" stroke="#ff682a"/><strong>{count} day study streak</strong></div>
 <span>{count?'Aise hi chalte raho!':'Aaj se shuru karo!'}</span>
 <div className="dots">{week(today).map(d=><span key={d} className={items.some(i=>studied(i)&&i.done===d)?'hit':d===today?'now':''}>{dayName(d)[0]}</span>)}</div></button>
 <button className="profile" onClick={()=>{setMenu(false);setModal('settings')}}><span className="avatar">{plan.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()}</span><span><b>{plan.name}</b><small>B.Tech CSE</small></span><Settings/></button></div></aside>
 <main><div className="inner">
 <div className="mobile"><button className="icon" aria-label="Menu" onClick={()=>setMenu(true)}><Menu/></button><Brand onHome={()=>go(0)}/><div className="mobile-tools"><button className="mobilecount" aria-label="Study streak" onClick={()=>go(2)}><Flame fill="#ff8c44"/>{count}</button><ThemeToggle/></div></div>
 {page===9?<Habits plan={plan} today={today} saving={saving} save={save} error={error}/>:<>
 <header><div><h1>{page===0?<>Good {hour<12?'morning':hour<17?'afternoon':'evening'}, {plan.name.split(' ')[0]}! <Mood className="sun"/></>:nav[page]}</h1>
 <div className="date"><CalendarDays/>{longDate(today)}</div></div>
 <div className="actions">{page===3?<button className="btn" onClick={()=>add('Note')}><NotebookPen/>Add note</button>:<button className="btn" onClick={()=>add('Session',page===2?day:today)}><Timer/>Log session</button>}<button className="btn primary" onClick={()=>add()}><Plus/>{addTitle}</button></div></header>
 {page===0?overview():page===1?timetable():page===2?progress():collection()}</>}
 </div></main>
 {notice&&<div className="toast" role="status"><CheckCircle2/>{notice}</div>}
 {error&&!modal&&<div className="toast error" role="alert">{error}<button onClick={()=>setError('')}><X/></button></div>}
 <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!saving)close()}} onClick={e=>{if(e.target===dialog.current&&!saving)close()}}>
 <form className={prompt?"review-offer":undefined} key={modal+edit?.id} onSubmit={submit}>
 <div className="between"><h2>{modal==='delete-account'?'Delete my account':modal==='alerts'?'Reminders':modal==='exam'?goalTitle(activeGoal)+' countdown':prompt?'Plan your revisions':modal==='settings'?'Settings':modal==='copy'?'Copy week':remove?'Delete item?':isNew?isLog?'Log session':'Add '+(edit?.kind.toLowerCase()||'task'):'Edit '+edit?.kind.toLowerCase()}</h2><button type="button" className="icon" onClick={close} disabled={saving} aria-label="Close"><X/></button></div>
 {modal==='alerts'?<Alerts today={today} events={events} show={show}/>:modal==='exam'?<>
 <label>Target date<input type="date" required name="examDate" defaultValue={targetOf(plan)}/></label>
 <p className="muted">Choose your target date. Verify any official exam dates yourself. The countdown uses India Standard Time.</p>
 </>:modal==='delete-account'?<div className="account-danger"><p>This permanently deletes your login, saved plan, progress, habits, notes and journal photos. It cannot be undone.</p><label>Type DELETE to confirm<input name="confirmation" required pattern="DELETE" autoComplete="off" placeholder="DELETE" disabled={saving}/></label></div>:modal==='settings'?<>
 <AppearanceSettings/>
 <SignOut disabled={saving}/>
 <label>Name<input required maxLength={45} defaultValue={plan.name} name="name"/></label>
 <GoalFields goal={activeGoal} date={targetOf(plan)} settings/>
 <label>Daily study goal (hours)<input type="number" required name="goal" min=".5" max="24" step=".5" defaultValue={plan.goal}/></label><p className="muted">Your plan uses India Standard Time. Completed tasks log their planned duration unless you edit the actual minutes.</p><div className="account-danger"><a className="link" href="/privacy">Privacy notice</a><button type="button" className="btn danger" disabled={saving} onClick={()=>{setError('');setModal('delete-account')}}><Trash2/>Delete my account</button></div></>:modal==='copy'?<p>Copy {currentWeek.length} tasks to {fmt(shift(days[0],7))} – {fmt(shift(days[6],7))}? These will be new, pending items. Existing tasks stay in place.</p>:remove?<p>Delete “{edit?.title}” and its recorded progress? This cannot be undone.</p>:edit&&<>
 {prompt&&<div className="review-intro"><strong>{edit.title}</strong><p className="muted">Study logged. Pick dates for 30-minute reviews. You can edit each one in the queue.</p></div>}
 {!prompt&&<>
 <div className="pair">{isNew&&!reviews.length&&<label>Type<Select label="Type" value={edit.kind} options={[...kinds]} change={v=>{const kind=v as Kind;patch({kind,score:'',mistakes:undefined,minutes:edit.minutes||30,date:kind==='Session'?today:edit.date||day,done:'',actual:0})}}/></label>}
 <label>Track<Select label="Track" value={categories[edit.track]} options={availableCategories} change={s=>patch({track:categories.indexOf(s),group:''})}/></label></div>
 <label>Title<input required autoFocus maxLength={140} placeholder={isLog?'What did you study?':isGoal?'e.g. Solve 20 graph problems':'e.g. Deadlock prevention'} value={edit.title} onChange={e=>patch({title:e.target.value})}/></label>
 <div className="pair">
 <label>Subject or skill<input list="groups" placeholder="Choose or type" maxLength={85} value={edit.group} onChange={e=>patch({group:e.target.value})}/><datalist id="groups">{Array.from(new Set([...groups[edit.track],...items.filter(i=>i.track===edit.track&&i.group).map(i=>i.group)])).map(g=><option key={g}>{g}</option>)}</datalist></label>
 {!isLog&&!isNote&&<label>Priority<Select label="Priority" value={edit.priority} options={["High","Normal","Low"]} change={v=>patch({priority:v as Item["priority"]})}/></label>}</div>
 </>}
 {edit.kind==='Revision'&&isNew&&<>
 {!prompt&&<label className="checklabel"><input type="checkbox" checked={!!reviews.length} onChange={()=>{setError('');if(reviews.length){patch({date:reviews.find(Boolean)||edit.date});setReviews([])}else{suggest(today);patch({done:'',deadline:'',actual:0})}}}/>Use spaced revision dates</label>}
 {!!reviews.length&&<Dates base={base} setBase={suggest} dates={reviews} update={ds=>{setError('');setReviews(ds)}}/>}</>}
 {!prompt&&<>
 {studied(edit)&&<div className="pair">
 {!reviews.length&&<label>{isLog?'Session date':edit.kind==='Revision'?'Review date':'Planned date'}<input type="date" max={isLog?today:undefined} required={edit.kind!=='Topic'} value={edit.date} onChange={e=>patch({date:e.target.value})}/></label>}
 <label>Duration (min)<input type="number" min="1" max="1440" required value={edit.minutes||''} onChange={e=>patch({minutes:+e.target.value})}/></label></div>}
 {!isNote&&!isLog&&<div className="pair">{!isGoal&&<label>Start time<input type="time" value={edit.time} onChange={e=>patch({time:e.target.value})}/></label>}
 {!reviews.length&&<label>Deadline<input type="date" value={edit.deadline} onChange={e=>patch({deadline:e.target.value})}/></label>}</div>}
 {edit.kind==='Mock test'&&<MockFields item={edit} patch={patch} today={today} subjects={items.filter(i=>i.track===edit.track&&i.group).map(i=>i.group)}/>}
 <label>Notes<textarea rows={3} maxLength={5000} placeholder="Key points, doubts or links…" value={edit.notes} onChange={e=>patch({notes:e.target.value})}/></label>
 {!isLog&&!isNote&&!reviews.length&&<label className="checklabel"><input type="checkbox" checked={!!edit.done} onChange={e=>patch({done:e.target.checked?today:'',actual:e.target.checked?edit.minutes:0})}/>Completed</label>}
 {edit.done&&!isLog&&<div className="pair"><label>Completed on<input type="date" max={today} required value={edit.done} onChange={e=>patch({done:e.target.value})}/></label>{!isGoal&&<label>Actual minutes<input type="number" required min={1} max={1440} value={edit.actual||''} onChange={e=>patch({actual:+e.target.value})}/></label>}</div>}
 </>}
 </>}
 {error&&<p className="err" role="alert">{error}</p>}
 {modal!=='alerts'&&<footer>
 {modal==='item'&&!isNew&&!remove&&<button disabled={saving} className="icon red" type="button" aria-label="Delete item" onClick={()=>setRemove(true)}><Trash2/></button>}
 {remove?<><button type="button" className="btn" onClick={()=>setRemove(false)}>Cancel</button><button className="btn danger" type="button" disabled={saving} onClick={()=>save({...plan,items:items.filter(i=>i.id!==edit?.id)},'Deleted')}>Delete</button></>:modal==='copy'?<button className="btn primary" type="button" disabled={saving} onClick={()=>{const copies=currentWeek.map(i=>({...i,date:shift(i.date,7),id:newId(),done:'',score:'',mistakes:undefined,actual:0,deadline:i.deadline?shift(i.deadline,7):''}));save({...plan,items:[...items,...copies]},'Week copied',()=>changeWeek(1))}}>Copy to next week</button>:<>
 <button className="btn" type="button" onClick={close} disabled={saving}>{prompt?'Skip':'Cancel'}</button>
 <button className={"btn "+(modal==='delete-account'?'danger':'primary')} type="submit" disabled={saving}>{modal==='delete-account'?(saving?'Deleting…':'Permanently delete account'):saving?'Saving…':reviews.length?'Add revisions':isLog&&isNew?'Log session':'Save'}</button></>}
 </footer>}</form></dialog></div>
}
