"use client"
import dynamic from 'next/dynamic'
import {Backlog,Recovery} from "./recovery-panel"
import {GettingStarted} from './getting-started'
import {SidebarSection,useDeviceFlag} from './sidebar'
import Community from './community'
import {routes,sections} from './community/model'
import {Users,UsersRound,Trophy,Radio,UserRoundPlus,Medal} from 'lucide-react'
import {LabelTools,nextOccurrence} from './focus/labels'
import {unlock} from './focus/audio'
import World,{type Destination} from './focus/world'
import {planner,normalizePlan} from './model'
import {useFocus,storageKey,queuedPlan} from './focus/sync'
import {context,linkOf,pomodoro,emptyLink,projection,taskLink,percentage,type Link} from './focus/core'
import {Analytics,details,taskMinutes} from './focus/stats'
import {useEffect,useState,useRef,useMemo,type FormEvent} from 'react'
import {LayoutDashboard,CalendarDays,ChartNoAxesColumn,Target,BookOpen,CodeXml,BriefcaseBusiness,ClipboardList,RotateCcw,Settings,Plus,Clock3,ChevronLeft,ChevronRight,ChevronDown,Flame,Menu,X,Check,Ellipsis,Trash2,Timer,Search,Flag,NotebookPen,CheckCircle2,Sun,Sunset,Moon,Copy} from 'lucide-react'
import {examFor,firstPhase,phaseLabel,examDateNote} from './exams'
import {ExamOverview,ExamDetails,ExamPYQs} from './exam-panels'
import {SyllabusWorkspace,TopicFields,PYQFields,PYQSummary,StructuredMockFields,SmartPreparation,ExamAnalytics} from './exam-workspace'
import {autoRevisions,topicWeakScore,weakScore} from './exam-tools'
import {Habits,HabitStrip} from './habits'
import {ThemeToggle, AppearanceSettings} from './appearance'
import {FocusBar,Alerts,Dates,MockFields,MockCharts} from './insights'
import {suggested,scorePercent,reminders} from './study'
import {Daily,Due,Subjects,WeekSummary} from './dashboard'
import Brand from './brand'
import {ManageGoals} from './manage-goals'
import {SignOut} from './login/auth-form'
import {mockSummary,pyqStatsSchema,kinds,blank,stamp,fmt,shift,week,duration,scheduled,order,priority,at,targetDateSchema,selectedGoal,goalItems,goalColor,selectPreparationGoal,addSubject,updatePreparationGoal,type UniversalPlan,type PreparationGoal,type Kind,type Item} from './model'
const Reports=dynamic(()=>import('./reports').then(m=>m.Reports))
const Notebook=dynamic(()=>import('./notebook').then(m=>m.Notebook))
const allRoutes=[...routes,'backlog','weekly-report','readiness','heatmap','mistakes']
const nav=["Dashboard","Weekly timetable","Progress","Goals & notes","All topics","Topic preparation","PYQs","Mock tests","Revision queue","Habit tracker","Exam details","High-priority topics","Pomodoro World",...sections,"Study backlog","Weekly reports","Exam readiness","Study heatmap","Mistake notebook"]
const icons=[LayoutDashboard,CalendarDays,ChartNoAxesColumn,Target,BookOpen,BookOpen,ClipboardList,ClipboardList,RotateCcw,Flame,BookOpen,Flag,Timer,Users,UsersRound,Trophy,Radio,UserRoundPlus,Medal,ClipboardList,ChartNoAxesColumn,Target,CalendarDays,NotebookPen]
const sum=(ns:number[])=>ns.reduce((s,n)=>s+n,0)
const dayName=(s:string)=>fmt(s,{weekday:'short'})
const longDate=(s:string)=>fmt(s,{weekday:'long'})+', '+fmt(s,{day:'numeric',month:'long',year:'numeric'})
const dd=(s:string)=>at(s).getUTCDate()
const newId=()=>crypto.randomUUID()
const studied=(i:Item)=>scheduled(i)||i.kind==='Session'
const isTrackPage=(p:number)=>p===4||p===5||p===6
const minutes=duration
const timeText=(t:string)=>t?((+t.slice(0,2)%12)||12)+t.slice(2)+(+t.slice(0,2)>=12?' PM':' AM'):''
function Select({value,options,change,label}:{value:string,options:string[],change:(s:string)=>void,label:string}){return <div className="select"><select value={value} onChange={e=>change(e.target.value)} aria-label={label}>{options.map(s=><option key={s}>{s}</option>)}</select><ChevronDown size={15}/></div>}
function Chart({days,items,open,goal}:{days:string[],items:Item[],open:(d:string)=>void,goal:PreparationGoal}){
 const [mode,setMode]=useState("Actual")
 const planned=days.map(d=>sum(items.filter(i=>scheduled(i)&&i.date===d).map(i=>i.minutes)))
 const actual=days.map(d=>sum(items.filter(i=>studied(i)&&i.done===d).map(i=>i.actual)))
 const compare=mode==='Comparison',values=mode==='Planned'?planned:actual
 const step=Math.max(1,Math.ceil(Math.max(...(compare?[...planned,...actual]:values))/240))
 return <section className="panel graph"><div className="between"><h2>Study hours</h2><Select label="Study hours view" options={['Actual','Planned','Comparison']} value={mode} change={setMode}/></div>
 <div className="graphsum">{duration(sum(values))} <span>{mode==='Planned'?'planned':'actual'} · {fmt(days[0])} – {fmt(days[6])}</span></div>
 {compare&&<p className="muted">{duration(sum(actual))} actual · {duration(sum(planned))} planned</p>}
 <div className="chart">
 {[4,3,2,1,0].map(n=><div key={n} className="gridline" style={{bottom:n*25+'%'}}><small>{n*step}h</small></div>)}
 {days.map((d,k)=><button key={d} className={'bar '+(compare?'bar-compare':'')} onClick={()=>open(d)} aria-label={longDate(d)+': '+duration(actual[k])+' actual, '+duration(planned[k])+' planned'}>
 <span className="tooltip">{dayName(d)} · {duration(actual[k])} actual · {duration(planned[k])} planned</span>
 <i className={'bg'+goalColor(goal)} style={{height:100*values[k]/(240*step)+'%'}}/>{compare&&<i className="planned-bar" style={{height:100*planned[k]/(240*step)+'%'}}/>}<small>{dayName(d)}</small></button>)}
 {!sum(values)&&!compare&&<span className="nochart">No hours {mode==='Planned'?'planned':'logged'} yet</span>}
 </div><div className="legend"><span><b className={'bg'+goalColor(goal)}/>{mode==='Planned'?'Planned':goal.name+' · Actual'}</span>{compare&&<span><b className="planned-bar"/>Planned</span>}</div></section>
}
function Compare({items,days,goal,plan}:{items:Item[],days:string[],goal:PreparationGoal,plan:UniversalPlan}){
 const [mode,setMode]=useState("Actual")
 const [scope,setScope]=useState('Subjects')
 const compareGoals=scope==='Goals'&&plan.goals.filter(g=>!g.archived).length>1
 const planned=mode==='Planned'
 const values=new Map<string,number>()
 for(const i of (compareGoals?plan.items.filter(i=>plan.goals.some(g=>g.id===i.track&&!g.archived)):items)){
  if(!(planned?scheduled(i)&&days.includes(i.date):studied(i)&&days.includes(i.done)))continue
  const name=compareGoals?plan.goals.find(g=>g.id===i.track)!.name:goal.subjects.find(s=>s.toLowerCase()===i.group.toLowerCase())??'Other / archived subjects'
  values.set(name,(values.get(name)||0)+(planned?i.minutes:i.actual))
 }
 const tracks=[...values.entries()].filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]),total=sum(tracks.map(([,v])=>v))
 return <section className="panel balance"><div className="between"><h2>Prep balance</h2><Select label="Compare preparation" value={mode} change={setMode} options={["Actual","Planned"]}/></div>
 {plan.goals.filter(g=>!g.archived).length>1&&<Select label="Comparison scope" value={scope} change={setScope} options={["Subjects","Goals"]}/>}<p className="muted">{compareGoals?"Weekly split across unarchived goals":"Weekly subject split · "+goal.name}</p>
 {tracks.length?<><div className="split split-four">{tracks.map(([label,value],k)=><div key={label}><span><b className={'bg'+(k%4)}/>{label}</span><strong>{duration(value)} <small>{percentage(value,total)}%</small></strong></div>)}</div><div className="meter">{tracks.map(([label,value],k)=><i key={label} className={'bg'+(k%4)} style={{width:value/total*100+'%'}}/>)}</div></>:<div className="empty">No {planned?'planned':'logged'} study time this week.</div>}</section>
}
export default function Planner({owner,initial,version,todayKey,hour}:{owner:string,initial:UniversalPlan,version:number,todayKey:string,hour:number}){
 const [raw,setPlan]=useState(initial),[today,setToday]=useState(todayKey),[day,setDay]=useState(todayKey)
 const [page,setPage]=useState(0),[menu,setMenu]=useState(false),[edit,setEdit]=useState<Item|null>(null),[modal,setModal]=useState(''),[remove,setRemove]=useState(false)
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('All'),[group,setGroup]=useState('All subjects')
 const [saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reauth,setReauth]=useState(false)
 const saveLock=useRef(false),rev=useRef(version),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const [base,setBase]=useState(todayKey),[reviews,setReviews]=useState<string[]>([])
 const [prompt,setPrompt]=useState(false)
 const pendingKey=queuedPlan(owner)
 const [offline,setOffline]=useState(''),[conflict,conflicted]=useState(false)
 const focus=useFocus(owner,raw)
 const [minimal,setMinimal]=useDeviceFlag(owner,'focus-mode')
 const quietHome=minimal&&page===0
 const [dismissed,dismiss,loadedDismissal]=useDeviceFlag(owner,'getting-started.dismissed')
 const [invited,markInvited]=useState(false)
 const checklist=loadedDismissal&&!dismissed
 useEffect(()=>{
  let busy=false,alive=true
  async function flush(){
   if(!alive||busy||saveLock.current)return
   const stored=localStorage.getItem(pendingKey)
   if(!stored)return
   const queued=JSON.parse(stored)
   if(queued.owner!==owner||!planner.safeParse(queued.data).success){
    conflicted(true);setOffline('The local changes could not be validated. Download a copy before restoring the online plan.');return
   }
   if(queued.version!==rev.current){
    conflicted(true);setOffline('A newer plan exists. Review your offline backup before discarding local changes.');return
   }
   setPlan(queued.data);setOffline('Changes saved on this device · waiting to sync')
   if(!navigator.onLine)return
   busy=true;saveLock.current=true;setSaving(true)
   try{
    const r=await fetch('/api/planner',{method:'PUT',headers:{'Content-Type':'application/json'},body:stored,signal:AbortSignal.timeout(15000)})
    if(!alive)return
    if(r.status===409){conflicted(true);setOffline('Plan conflict. Download your offline copy before resolving.');return}
    if(!r.ok){setOffline('Changes are still on this device. Check your account and connection.');return}
    rev.current++
    if(localStorage.getItem(pendingKey)===stored){
     localStorage.removeItem(pendingKey);setOffline('');window.dispatchEvent(new Event('s108-plan-synced'))
    }
   }catch{/* retry when connectivity returns */}
   finally{busy=false;saveLock.current=false;if(alive)setSaving(false)}
  }
  const start=setTimeout(flush,0),retry=setInterval(flush,15000)
  window.addEventListener('online',flush);window.addEventListener('s108-queued',flush)
  return ()=>{alive=false;clearTimeout(start);clearInterval(retry);window.removeEventListener('online',flush);window.removeEventListener('s108-queued',flush)}
 },[pendingKey,owner])

 // Refresh idle views only. Never replace a local draft or a pending offline save.
 useEffect(()=>{
  if(modal||offline||conflict||saving||![0,2,20,21,22].includes(page))return
  let busy=false,disposed=false
  const safe=()=>!disposed&&navigator.onLine&&document.visibilityState==='visible'&&!saveLock.current&&
    !localStorage.getItem(pendingKey)&&!document.querySelector('.recovery fieldset,dialog[open],input:focus,textarea:focus,select:focus')
  async function refresh(){
   try{
    if(busy||!safe())return
   }catch{return}
   busy=true
   const since=rev.current
   try{
    const r=await fetch('/api/planner?'+new URLSearchParams({owner,since:String(since)}),{cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(r.status!==200)return
    const row=await r.json()
    const result=planner.safeParse(row.data)
    if(!safe()||rev.current!==since||!result.success||!Number.isSafeInteger(row.version)||row.version<=since)return
    const date=stamp(new Date(),result.data.studyZone)
    rev.current=row.version
    setPlan(normalizePlan(result.data,date))
    setToday(date)
    setDay(d=>d===today?date:d)
   }catch{/* Keep the current plan during network failures. */}
   finally{busy=false}
  }
  const poll=setInterval(refresh,60000)
  window.addEventListener('focus',refresh)
  window.addEventListener('online',refresh)
  return ()=>{disposed=true;clearInterval(poll);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh)}
 },[owner,page,pendingKey,modal,offline,conflict,saving,today])
 const plan=useMemo(()=>({...raw,items:[...raw.items,...projection(focus.data.rows,today,raw.studyZone)]}),[raw,focus.data.rows,today])
 const report={focus,plan,today}
 const [destination,target]=useState<Destination&{key:number}>({link:emptyLink(raw.activeGoalId),tab:0,key:0})
 function openWorld(link:Link,tab=0){
  target(prev=>({key:prev.key+1,link,tab:focus.data.state.run?.mode==='Stopwatch'&&!tab?2:tab}))
  go(12)
 }
 function launchFocus(link:Link){
  if(focus.data.state.run){focus.tell('Finish or reset the active timer before changing tasks.');go(12);return}
  try{unlock()}catch{/* silent timer */}
  void focus.send({type:'start',mode:'Focus',link},focus.data.state.token)
  openWorld(link)
 }
 function begin(i:Item){launchFocus(taskLink(i))}
 const activeGoal=selectedGoal(plan),track=activeGoal.id,color=goalColor(activeGoal),allItems=plan.items,items=goalItems(plan),days=week(day),studyStats=details(report).stats,count=studyStats.current
 const subjects=activeGoal.subjects,exam=examFor(activeGoal.kind),supportsPYQ=activeGoal.kind==='gate'||!!exam
 const dialog=useRef<HTMLDialogElement>(null)
 const selected=items.filter(i=>i.date===day&&scheduled(i)).sort(order)
 const logged=items.filter(i=>studied(i)&&i.done===day)
 const total=sum(logged.map(i=>i.actual))
 const queue=items.filter(i=>i.kind==='Revision'&&!i.done).sort((a,b)=>Number(b.date<=today)-Number(a.date<=today)||(exam?.tools?.autoRevision?(weakScore(items,b.group)+topicWeakScore(items,b.revisionOf??b.id))-(weakScore(items,a.group)+topicWeakScore(items,a.revisionOf??a.id)):0)||a.date.localeCompare(b.date)||order(a,b))
 const events=reminders(items)
 const active=day===today
 const isNew=!items.some(i=>i.id===edit?.id)
 const defaultKind:Kind=page===7?'Mock test':page===8?'Revision':page===3?'Goal':page===6?'PYQ':'Topic'
 useEffect(()=>{const id=setInterval(()=>{const d=stamp(new Date(),raw.studyZone);if(d!==today){if(active)setDay(d);setToday(d)}},30000);return ()=>clearInterval(id)},[today,active,raw.studyZone])
 useEffect(()=>{if(modal){if(!dialog.current?.open)dialog.current?.showModal();dialog.current?.scrollTo(0,0)}else dialog.current?.close()},[modal,edit?.id])
 useEffect(()=>{
  const route=()=>{
   const community=allRoutes.indexOf(location.hash.slice(1))
   if(community>=0)setPage(13+community)
   else if(location.hash==='#habits')setPage(9)
   else if(sessionStorage.getItem('s108.circle-invitation'))setPage(14)
   else setPage(p=>p===9||p>=13?0:p)
  }
  route();window.addEventListener('hashchange',route);return ()=>window.removeEventListener('hashchange',route)
 },[])
 function go(p:number,subject='All subjects'){if(p===9||page===9||p>=13||page>=13)history.replaceState(null,'',p===9?'#habits':p>=13?'#'+allRoutes[p-13]:location.pathname+location.search);setPage(p);setMenu(false);setQuery('');setGroup(subject);setFilter('All');window.scrollTo(0,0)}
 function close(){setPrompt(false);setReviews([]);setModal('');setEdit(null);setError('');setRemove(false)}
 function show(i:Item){setError('');setReviews([]);setPrompt(false);setRemove(false);setEdit(i);setModal('item')}
 function add(kind:Kind=defaultKind,date=day,t=track){
  const i=blank(kind,t,kind==='Session'&&date>today?today:date,newId())
  if(kind==='Mock test'&&exam?.tools?.structuredMocks)i.minutes=180
  if(kind==='PYQ'&&exam?.tools?.pyqTracking)i.pyq={year:Math.min(2026,Number(today.slice(0,4))),paper:'',correct:0,incorrect:0,skipped:0,bookmarks:'',mistakeNotes:''}
  if(kind==='Note'||kind==='Goal'){i.date='';i.minutes=0}
  if(group!=='All subjects'&&['Topic','PYQ','Session','Mock test','Revision'].includes(kind))i.group=group
  show(i)
 }
 function patch(o:Partial<Item>){setError('');if(edit)setEdit({...edit,...o})}
 function suggest(d:string){setBase(d);setReviews(exam?exam.studyPlan.revisionIntervalsDays.map(n=>shift(d,n)):suggested(d))}
 function series(i:Item,auto=false){
  const d=i.done||(!i.done&&i.date>today?i.date:today)
  show({...blank('Revision',i.track,shift(d,1),newId()),title:i.title,notes:i.notes,group:i.group,revisionOf:i.kind==='Topic'?i.id:i.revisionOf})
  setPrompt(auto);suggest(d)
 }
 async function deleteAccount(confirmation:string){
  if(saveLock.current)return
  saveLock.current=true;setSaving(true);setError('');setReauth(false)
  try{
   const r=await fetch('/api/account',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirmation})})
   if(!r.ok){const result=await r.json().catch(()=>null);setReauth(r.status===401||r.status===428);setError((result?.message||'Could not delete the account. Try again.')+(result?.reference?' Reference: '+result.reference:''));return}
   try{localStorage.removeItem('preppath-theme');localStorage.removeItem(storageKey(owner));localStorage.removeItem('s108.room.'+owner);localStorage.removeItem('s108.clock');localStorage.removeItem(pendingKey);for(const part of ['media','consent','privacy'])localStorage.removeItem('s108.'+part+'.'+owner)}catch{/* local preference only */}
   window.location.replace('/login?deleted=1')
  }catch{setError('Could not confirm deletion. Check your connection and try signing in again or retry.')}finally{saveLock.current=false;setSaving(false)}
 }
 async function save(data:UniversalPlan,msg:string,after?:()=>void){
  if(saveLock.current)return
  if(conflict){setError('Resolve the offline conflict first.');return}
  saveLock.current=true;setError('');setSaving(true)
  data={...data,items:data.items.filter(i=>!i.id.startsWith('focus:'))}
  const body=JSON.stringify({version:rev.current,data,owner})
  function queue(){
   if(modal==='delete-account'||modal==='manage'||page===9){setError('Reconnect before changing account settings, goals or journals.');return}
   try{
    const prior=localStorage.getItem(pendingKey)
    if(prior&&(!offline||JSON.parse(prior).version!==rev.current))return setError('Another tab has pending changes. Reopen the planner before editing.')
    localStorage.setItem(pendingKey,body);setPlan(data);if(modal)close()
    setOffline('Changes saved on this device · waiting to sync');after?.()
    setTimeout(()=>window.dispatchEvent(new Event('s108-queued')),0)
   }catch{setError('Device storage is full. Reconnect before saving.')}
  }
  try{
   if(!navigator.onLine||localStorage.getItem(pendingKey))return queue()
   const r=await fetch('/api/planner',{method:'PUT',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(15000)})
   if(!r.ok){setError(r.status===409?'Changes were made in another tab. Reload before editing.':r.status===400?'Check the form values and try again.':'Could not save. Check your connection and try again.');return}
   rev.current++;setPlan(data);if(modal)close();after?.();setNotice(msg);clearTimeout(timer.current);timer.current=setTimeout(()=>setNotice(''),2500)
  }catch{queue()}finally{saveLock.current=false;setSaving(false)}
 }
 function store(i:Item,msg="Saved"){
  const found=allItems.find(x=>x.id===i.id)
  const automatic=!!(exam?.tools?.autoRevision&&i.kind==='Topic'&&i.done&&!found?.done)
  const offer=!automatic&&i.done&&!found?.done&&['Topic','Session'].includes(i.kind)
  const withSubject=i.group.trim()&&(!found||found.group!==i.group)&&!subjects.some(s=>s.toLowerCase()===i.group.trim().toLowerCase())?addSubject(plan,i.track,i.group):plan
  const next={...withSubject,items:found?withSubject.items.map(x=>x.id===i.id?i:x):[...withSubject.items,i]}
  const repeat=!found?.done?nextOccurrence(i,today,newId()):null
  if(repeat)next.items.push(repeat)
  const result=automatic?autoRevisions(next,activeGoal,i):next
  save(result,result.items.length>next.items.length?msg+' · Revision schedule added':msg,offer?()=>series(i,true):undefined)
 }
 function tracked(i:Item){return taskMinutes(i,focus.data.rows.filter(s=>s.track===i.track))>0||focus.data.state.run?.task===i.id||focus.data.state.run?.topic===i.id}
 function toggle(i:Item){
  if(!i.done&&scheduled(i)&&i.date>today)return setError('Future tasks are still pending. Reschedule to today first.')
  if(i.kind==='Mock test'&&i.mockRows&&!i.done&&!mockSummary(i.mockRows).valid){show(i);return}
  const done=i.done?'':today
  store({...i,done,actual:done&&studied(i)&&!tracked(i)&&!i.syllabusTopicId&&i.kind!=='Task'?i.minutes:0},done?'Marked as complete':'Marked as pending')
 }
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=new FormData(e.currentTarget)
  if(modal==='delete-account'){void deleteAccount(String(form.get('confirmation')));return}
  if(modal==='exam'){
   const date=targetDateSchema.safeParse(form.get('examDate'));if(!date.success)return setError('Choose a valid target date.')
   save(updatePreparationGoal(plan,track,{...activeGoal,targetDate:date.data}),'Countdown updated');return
  }
  if(modal==='alerts')return
  if(modal==='manage')return
  if(modal==='subject'){
   const name=String(form.get('subject')).trim()
   if(!name||name.length>85||subjects.length>=100)return setError('Enter a subject name (up to 85 characters).')
   if(subjects.some(s=>s.toLowerCase()===name.toLowerCase()))return setError('This subject already exists.')
   save(addSubject(plan,track,name),'Subject added',()=>go(4,name));return
  }
  if(modal==='settings'){
   const name=String(form.get('name')).trim()
   if(!name)return setError('Enter a name.')
   const studyZone=String(form.get('zone'))
   const streakMinutes=Number(form.get('minimum'))
   save({...plan,name,studyZone,streakMinutes},"Settings saved",()=>{const d=stamp(new Date(),studyZone);setToday(d);setDay(d)});return
  }
  if(!edit)return
  if(edit.track!==track)return setError('Switch to the original preparation goal before saving.')
  if(!edit.title.trim())return setError("Enter a title.")
  const i={...edit,title:edit.title.trim(),group:edit.group.trim()}
  if(i.done&&scheduled(i)&&i.date>today)return setError('Reschedule future tasks before completing them.')
  if(i.kind==='Mock test'){
   i.score=i.score.trim()
   if(i.mockRows){const result=mockSummary(i.mockRows);if(!result.valid)return setError('Full mock must contain 65 questions, 100 marks and the official 15/13/72 section split.');i.score=result.score+'/100';i.done=i.done||today;i.actual=tracked(i)?0:i.actual||180}
   if(!i.mockRows&&i.score&&scorePercent(i.score)===null&&items.find(x=>x.id===i.id)?.score!==i.score)return setError('Use a score like 42/60 or 70%, between zero and the maximum.')
   if(i.mistakes?.some(m=>!m.subject.trim()))return setError('Add a subject for each mistake.')
   i.mistakes=i.mistakes?.map(m=>({...m,subject:m.subject.trim()}))
  }
  if(i.kind==='PYQ'&&exam?.tools?.pyqTracking&&!i.pyq)i.pyq={year:Math.min(2026,Number(today.slice(0,4))),paper:'',correct:0,incorrect:0,skipped:0,bookmarks:'',mistakeNotes:''}
  if(i.kind==='PYQ'&&i.pyq&&!pyqStatsSchema.safeParse(i.pyq).success)return setError('Enter valid PYQ counts and paper year.')
  if(i.kind==='Revision'&&reviews.length){
   const chosen=reviews.filter(Boolean)
   if(!chosen.length)return setError('Select at least one review date.')
   if(new Set(chosen).size!==chosen.length)return setError('Choose a different date for each revision.')
   const fresh=chosen.filter(d=>!items.some(x=>x.kind==='Revision'&&x.track===i.track&&x.title.toLowerCase()===i.title.toLowerCase()&&x.group===i.group&&x.date===d))
   if(!fresh.length)return setError('These reviews are already in your queue or completed. Pick another date.')
   const batch=fresh.map(date=>({...i,id:newId(),date,done:'',actual:0,deadline:''}))
   save({...plan,items:[...allItems,...batch]},batch.length+' revision'+(batch.length===1?'':'s')+' added'+(fresh.length<chosen.length?' · Existing dates skipped':''));return
  }
  if(i.kind==='Session'){i.done=i.date;i.actual=i.minutes;i.deadline='';i.time=''}
  if(i.kind==='Note'){i.deadline='';i.done=''}
  if(!studied(i)){i.date='';i.time='';i.minutes=i.actual=0}
  if(!i.done)i.actual=0
  if(i.done>today||i.done&&scheduled(i)&&i.date>today)return setError('Future tasks cannot be marked complete.')
  store(i,i.kind==='Session'?'Session saved':i.kind+' saved')
 }
 function revise(i:Item){series(i)}
 function jump(d:string){setDay(d);go(0)}
 function navBtn(n:number){const Icon=icons[n];return <button key={n} title={nav[n]} aria-current={page===n?'page':undefined} className={'navbtn '+(page===n?'active':'')} onClick={()=>{if(n===12&&page===12)openWorld(emptyLink(track));else go(n)}}><Icon/>{n===4?(activeGoal.kind==='gate'?'GATE subjects':exam?'Syllabus':'All topics'):nav[n]}{n===8&&!!queue.filter(i=>i.date<=today).length&&<b>{queue.filter(i=>i.date<=today).length}</b>}</button>}
 function row(i:Item,context="list"){
 if(i.id.startsWith('focus:'))return <button key={i.id} className="row fw-log" onClick={()=>openWorld(emptyLink(track),8)}><Timer/><span>{i.title}</span><b>{duration(i.actual)}</b></button>
 const compact=context==='queue',daily=context==='daily',log=context==='log',checkable=!['Session','Note'].includes(i.kind)&&!log
 const detail=[i.kind==='Goal'||i.kind==='Note'?i.kind:'',i.group,!daily&&i.date&&!log?(i.date===today?'Today':fmt(i.date)):'',!compact&&!log?timeText(i.time):'',daily?(i.done?'Completed':i.priority+' priority'):'',i.deadline?'Due '+fmt(i.deadline):'',i.score?'Score '+i.score:'',i.pyq?i.pyq.year+' · '+(i.pyq.correct+i.pyq.incorrect)+' attempted · '+(i.pyq.correct+i.pyq.incorrect?percentage(i.pyq.correct,i.pyq.correct+i.pyq.incorrect)+'% accuracy':'no attempts'):'',...(i.mistakes||[]).map(m=>m.subject+' · '+m.tag+' × '+m.count)].filter(Boolean).join(' · ')
 return <div key={i.id} className={'row '+(i.done&&!log?'finished ':'')+context}>
 {compact?<span className={'tile c'+color}>{activeGoal.kind==='coding'?<CodeXml/>:activeGoal.kind==='placements'?<BriefcaseBusiness/>:<BookOpen/>}</span>:checkable?<button className="checkbox" disabled={saving||!!(!i.done&&scheduled(i)&&i.date>today)} role="checkbox" aria-checked={!!i.done} aria-label={'Complete '+i.title} onClick={()=>toggle(i)}>{i.done&&<Check size={15} strokeWidth={3}/>}</button>:<span className={'tile c'+color}>{i.kind==="Note"?<NotebookPen/>:<Clock3/>}</span>}
 <button className="rowtext" onClick={()=>show(i)}><strong>{i.title}</strong>
 {!compact&&<div className="extra"><span className={'tag c'+color}>{activeGoal.name}</span>{i.priority==='High'&&<Flag size={14} color="#e15428" fill="#ffac87"/>}{daily&&i.kind!=='Topic'&&<small>{i.kind}</small>}{detail&&<small>{detail}</small>}</div>}
 {compact&&<small>{i.group||activeGoal.name}</small>}
 {!daily&&!compact&&!log&&i.notes&&<p>{i.notes}</p>}
 </button>
 {scheduled(i)&&!log&&<button className="icon" aria-label={'Focus on '+i.title} onClick={()=>begin(i)}><Timer/></button>}
 {compact?<button className={'due '+(i.date<=today?'urgent':'')} onClick={()=>show(i)}>{i.date===today?'Today':i.date===shift(today,1)?'Tomorrow':fmt(i.date)}</button>:<>
 {studied(i)&&(!i.syllabusTopicId||i.minutes>0||i.actual>0)&&<span className="duration"><Clock3/>{minutes(i.done?i.actual+taskMinutes(i,focus.data.rows):i.minutes)}</span>}
 {(!daily&&!log&&studied(i))&&<button className="icon revive" onClick={()=>revise(i)} title="Schedule revision" aria-label={'Schedule revision for '+i.title}><RotateCcw/></button>}
 <button className="icon" onClick={()=>show(i)} aria-label={'Edit '+i.title}><Ellipsis/></button></>}
 </div>}
 const changeWeek=(n:number)=>setDay(shift(day,7*n))
 const dates=<div className="datebar"><button aria-label="Previous week" className="icon" onClick={()=>changeWeek(-1)}><ChevronLeft/></button>{days.map(d=><button key={d} aria-label={longDate(d)} onClick={()=>setDay(d)} className={(d===day?'chosen ':'')+(d===today?'current':'')}><small>{dayName(d)}</small><strong>{dd(d)}</strong></button>)}<button aria-label="Next week" className="icon" onClick={()=>changeWeek(1)}><ChevronRight/></button></div>
 const weekNav=<div className="weeknav"><button aria-label="Previous week" className="icon" onClick={()=>changeWeek(-1)}><ChevronLeft/></button><b>{fmt(days[0])} – {fmt(days[6],{month:"short",day:"numeric",year:"numeric"})}</b><button aria-label="Next week" className="icon" onClick={()=>changeWeek(1)}><ChevronRight/></button><button className="link" onClick={()=>setDay(today)}>Today</button></div>
 const bars=<Chart days={days} items={items} open={jump} goal={activeGoal}/>
 const balance=<Compare items={items} days={days} goal={activeGoal} plan={plan}/>
 const dailySummary=<section className="panel summary"><div className="between"><h2>Daily study time · {percentage(total,activeGoal.dailyHours*60)}%</h2><button className="link" onClick={()=>setModal("manage")}>Edit goal</button></div><div className="graphsum">{duration(total)} <span>of {duration(Math.round(activeGoal.dailyHours*60))} studied · {active?'Today':fmt(day)}</span></div><div className="meter"><i className="bg0" style={{width:Math.min(100,total/(activeGoal.dailyHours*60)*100)+'%'}}/></div></section>
 const agenda=<section className="panel agenda"><div className="between"><h2>{active?"Today’s plan":fmt(day,{weekday:"short",day:"numeric",month:"short"})}{!active&&<button className="link return" onClick={()=>setDay(today)}>Today</button>}</h2><span className="counter">{selected.filter(i=>i.done).length} of {selected.length} done</span></div>{dates}
 {selected.filter(i=>!quietHome||!i.done).map(i=>row(i,"daily"))}
 {(!selected.length||quietHome&&selected.every(i=>i.done))&&<div className="empty">No pending tasks for this day.</div>}
 <button className="addrow" onClick={()=>add()}><Plus size={18}/> Add task</button></section>
 const revision=<section className="panel revisions"><div className="between"><h2>Revision queue</h2><button className="link" onClick={()=>go(8)}>View all</button></div>{queue.slice(0,3).map(i=>row(i,"queue"))}{!queue.length&&<button className="addrow" onClick={()=>add("Revision")}><Plus/> Add revision</button>}</section>
 function overview(){
 const tasks=items.filter(i=>scheduled(i)&&i.date===today).sort(order)
 const next=tasks.find(i=>!i.done)??queue.find(i=>i.date&&i.date<=today)??items.filter(i=>scheduled(i)&&!i.done&&i.date&&i.date<today).sort(order)[0]
 const run=focus.data.state.run
 const last=focus.data.rows.filter(r=>r.track===track).sort((a,b)=>b.end-a.end).find(r=>{
  try{context(plan,r);return true}catch{return false}
 })
 function resume(){
  if(!last||run)return
  const link=linkOf(last)
  try{unlock()}catch{}
  void focus.send({type:'start',link,mode:last.mode,restore:last.restore,deep:last.deep},focus.data.state.token)
  openWorld(link,last.mode==='Stopwatch'?2:last.deep?1:0)
 }
 return <div className="companion">
 {!quietHome&&<FocusBar title={exam?activeGoal.name+' · '+phaseLabel(firstPhase(exam)??'target'):activeGoal.name} date={activeGoal.targetDate} today={today} events={events} open={setModal}/>}
 <div className="pairing">
 {focus.ready?<Daily stats={studyStats} target={activeGoal.dailyHours*60} items={items} today={today}/>:<div className="placeholder" role="status">Loading study time…</div>}
 <section className="panel next"><div className="flexline"><b>{run?'Timer in progress':'Next task'}</b><small>{run?.group||next?.group} {next?.minutes&&!run?' · '+duration(next.minutes):''}</small></div>
  {quietHome&&!run&&<p>Focus timer · {focus.data.state.prefs.focus} min</p>}
 <h3>{run?.title||next?.title||'Ready for a focus session?'}</h3>
 <div className="flexline"><button className="btn primary" disabled={!focus.ready} onClick={()=>run?go(12):next?begin(next):launchFocus(emptyLink(track))}><Timer/>{run?'Open timer':'Start Focus'}</button>
 {last&&!run&&<button className="link" title={last.title} onClick={resume}>Continue studying</button>}
 {next&&!run&&<button className="link" onClick={()=>show(next)}>View task</button>}
 <button className="link" onClick={()=>queue.length?begin(queue[0]):add('Revision',today)}>{queue.length?'Start revision':'Plan revision'}</button></div></section>
 </div>
 <div className="pairing work"><div className="pile">{agenda}</div><div className="pile">{revision}{!quietHome&&<Due items={items} today={today} show={show}/>}</div></div>
 {!quietHome&&<Recovery key={track} plan={plan} today={today} saving={saving} save={save}/>}
 {!quietHome&&<>
 {checklist&&focus.ready&&<GettingStarted dailyHours={activeGoal.dailyHours} finished={focus.data.rows.some(pomodoro)} invited={invited}
 edit={()=>setModal('manage')} start={()=>openWorld(emptyLink(track))} invite={()=>go(17)} dismiss={()=>dismiss(true)}/>}
 <div className="pairing work"><Chart days={week(today)} items={items} open={jump} goal={activeGoal}/><WeekSummary stats={studyStats} subjects={subjects} target={activeGoal.dailyHours*60} items={items} today={today}/></div>
 {exam&&<ExamOverview compact exam={exam} plan={plan} goal={activeGoal} today={today} open={()=>go(10)} topics={()=>go(4)}/>}
 <Subjects key={'subjects'+track} owner={owner} plan={plan} open={s=>go(4,s)} add={()=>setModal('subject')}/>
 <HabitStrip plan={plan} today={today} open={()=>go(9)}/>
 <div className="pairing work">{balance}<section className="panel"><div className="between"><h2>Mock tests</h2><button className="link" onClick={()=>go(7)}>View all</button></div>{items.filter(i=>i.kind==='Mock test'&&!i.done).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,2).map(i=>row(i,'queue'))}{!items.some(i=>i.kind==='Mock test'&&!i.done)&&<button className="addrow" onClick={()=>add("Mock test")}>Schedule a mock</button>}</section></div>
 </>}
 </div>}
 function timetable(){
 const scheduledWeek=items.filter(i=>scheduled(i)&&days.includes(i.date))
 return <section className="panel schedule"><div className="between wrap">{weekNav}<button className="btn" disabled={!scheduledWeek.length} onClick={()=>setModal('copy')}><Copy/>Copy week</button></div>
 {days.map(d=>{
 const list=scheduledWeek.filter(i=>i.date===d).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
 return <div key={d} className="dayline"><button className={'daytitle '+(d===today?'orange':'')} onClick={()=>jump(d)}><b>{dayName(d)} {dd(d)}</b><small>{duration(sum(list.map(i=>i.minutes)))}</small></button><div className="blocks">{list.map(i=><button key={i.id} className={'block c'+color} onClick={()=>show(i)}><small>{timeText(i.time)||i.group||activeGoal.name} · {minutes(i.minutes)}</small><strong>{i.done?'✓ ':''}{i.title}</strong></button>)}<button className="icon" aria-label={'Add task on '+longDate(d)} onClick={()=>add('Topic',d)}><Plus/></button></div></div>})}</section>}
 function progress(){
 return <><Analytics {...report}/>{exam?.tools?.analytics&&<ExamAnalytics exam={exam} plan={plan} goal={activeGoal} today={today} saving={saving} save={save}/>} {exam?.tools?.analytics&&<MockCharts items={items.filter(i=>i.kind==='Mock test')} show={show}/>}<div className="cols"><div className="stack"><section className="panel"><div className="between wrap"><h2>Study log</h2>{!active&&<button className="link" onClick={()=>setDay(today)}>Today</button>}<span className="muted">{fmt(day,{day:'numeric',month:'long',year:'numeric'})}</span></div>{dates}
 {logged.map(i=>row(i,'log'))}{!logged.length&&<div className="empty">Complete a task or log a study session to see it here.</div>}
 {day<=today&&<button className="addrow" onClick={()=>add('Session')}><Plus/>Log session</button>}</section>
 {dailySummary}
 <section id="streaks" className="panel"><h2>Study streak</h2><div className="graphsum">{count} {count===1?'day':'days'}</div><p className="muted">Record study time each day to build your streak. Only timed activity counts. Days reset at midnight in {plan.studyZone||'Asia/Kolkata'}.</p></section></div>
 <div className="stack">{bars}{balance}</div></div></>}
 function collection(){
 if(exam?.tools?.topicDetails&&(page===4||page===11))return <SyllabusWorkspace focus={begin} focusGroup={group=>launchFocus({...emptyLink(track),group})} key={track+':'+page+':'+group} exam={exam} plan={plan} goal={activeGoal} today={today} saving={saving} subject={group} priorityOnly={page===11} show={show} toggle={toggle} add={()=>add('Topic')} revise={revise} log={i=>show({...blank('Session',track,today,newId()),title:'Study: '+i.title.slice(0,130),group:i.group,relatedTopicId:i.id})}/>
 const notes=page===3,topics=isTrackPage(page)
 const all=items.filter(i=>notes?i.kind==='Goal'||i.kind==='Note':topics?i.kind===(page===6?'PYQ':'Topic'):i.kind===defaultKind)
 const subjectNames=Array.from(new Set([...subjects,...all.map(i=>i.group||'Other')]))
 const filtered=all.filter(i=>(filter==='All'||(notes?i.kind===filter:filter==='Completed'?!!i.done:filter==='Pending'?!i.done:!i.done&&!!i.date&&i.date<=today))&&(notes||group==='All subjects'||(i.group||'Other')===group)&&[i.title,i.notes,i.group].join(' ').toLowerCase().includes(query.toLowerCase()))
 .sort((a,b)=>Number(!!a.done)-Number(!!b.done)||(page===8&&exam?.tools?.autoRevision?(weakScore(items,b.group)+topicWeakScore(items,b.revisionOf??b.id))-(weakScore(items,a.group)+topicWeakScore(items,a.revisionOf??a.id)):0)||priority(a)-priority(b)||(a.deadline||a.date||'z').localeCompare(b.deadline||b.date||'z')||order(a,b))
 return <>{page===6&&exam&&<ExamPYQs exam={exam}/>} {page===6&&exam?.tools?.pyqTracking&&<PYQSummary items={all} show={show}/>}  {page===7&&<MockCharts items={all} show={show}/>}<section className="panel list"><div className="between wrap"><h2>{notes?'My goals & notes':topics?(group==='All subjects'?(page===6?'Previous-year questions':activeGoal.name+' topics'):group):page===7?'Test schedule & scores':'Revision schedule'}</h2>
 <span className="muted">{notes?all.filter(i=>i.kind==='Goal'&&!i.done).length+' open goals':all.filter(i=>i.done).length+' of '+all.length+' completed'}</span></div>
 {page===8&&<div className="series-info"><span>{exam?'Suggested revision schedule: '+exam.studyPlan.revisionIntervalsDays.map(n=>n===0?'same day':n+' days').join(', ')+'. Edit any date.':'Review after 1, 3, 7 and 21 days, or choose your own dates.'}</span><button className="link" onClick={()=>{add('Revision',today);suggest(today)}}><RotateCcw/>Plan a series</button></div>}
 <div className="filters"><label className="search"><Search/><input placeholder="Search by title, subject or notes" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 {!notes&&<Select value={group} label="Subject" options={['All subjects',...subjectNames]} change={setGroup}/>}
 <Select value={filter} options={notes?['All','Goal','Note']:['All','Pending','Due today or earlier','Completed']} label="Filter" change={setFilter}/></div>
 {topics&&page!==5?[...new Set([...(!query&&filter==='All'&&page!==6?(group==='All subjects'?subjects:[group]):[]),...filtered.map(i=>i.group||'Other')])].map(g=>{
 const batch=filtered.filter(i=>(i.group||'Other')===g)
 return <div key={g} className="subject"><div className="between"><h3>{g}</h3><button className="link" onClick={()=>launchFocus({...emptyLink(track),group:g==='Other'?'':g})}><Timer/>Focus</button><button className="icon" aria-label={'Add topic in '+g} onClick={()=>show({...blank(page===6?'PYQ':'Topic',track,day,newId()),group:g})}><Plus/></button></div>{batch.map(i=>row(i))}</div>
 }):filtered.map(i=>row(i))}
 {!filtered.length&&<div className="empty">{all.length?'No matches. Try changing your filters.':'Nothing added yet.'}<button className="link" onClick={()=>add()}>Add {defaultKind.toLowerCase()}</button></div>}</section></>}
 const isLog=edit?.kind==='Session',isNote=edit?.kind==='Note',isGoal=edit?.kind==='Goal'
 const currentWeek=items.filter(i=>scheduled(i)&&days.includes(i.date))
 const addTitle=page>=19?'Add task':page===3?'Add goal':page===7?'Add mock':page===8?'Add revision':page===6?'Add PYQ':page>=4?'Add topic':'Add task'
 const Mood=hour<6||hour>=20?Moon:hour>=17?Sunset:Sun
 return <div className={quietHome?"app quiet-home":"app"}>
 {menu&&<button className="shade" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
 <aside className={menu?'open':''}>
 <div className="side-brand"><Brand onHome={()=>go(0)}/><ThemeToggle/></div>
 <div className="goal-switch"><label htmlFor="active-goal">Preparation goal</label><select id="active-goal" value={track} disabled={saving} onChange={e=>{const next=selectPreparationGoal(plan,Number(e.target.value));save(next,'Goal switched',()=>go(0))}}>{plan.goals.filter(g=>!g.archived).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select><button className="link" onClick={()=>{setMenu(false);setModal('manage')}}>Manage goals</button></div>
 <nav aria-label="Study workspace">
 {navBtn(0)}
 <SidebarSection owner={owner} title="Study Planner">
 <button className="navbtn" onClick={()=>{jump(today);requestAnimationFrame(()=>document.querySelector('.agenda')?.scrollIntoView())}}><CalendarDays/>Today’s plan</button>
 {navBtn(4)}{navBtn(1)}
 <button className="navbtn" onClick={()=>openWorld(emptyLink(track),3)}><ClipboardList/>Task manager</button>
 {navBtn(8)}{navBtn(19)}{supportsPYQ&&navBtn(6)}{navBtn(7)}{navBtn(23)}{navBtn(3)}
 {exam&&<>{navBtn(10)}{exam.tools?.priorityTopics&&navBtn(11)}</>}{activeGoal.kind==='gate'&&navBtn(5)}
 <details className="subject-links"><summary>Subjects</summary>{subjects.map(s=><button key={s} className={'navbtn subject-nav '+(page===4&&group===s?'active':'')} onClick={()=>go(4,s)}><BookOpen/>{s}</button>)}
 <button className="navbtn" onClick={()=>{setMenu(false);setModal('subject')}}><Plus/>Add subject</button></details>
 </SidebarSection>
 <SidebarSection owner={owner} title="Pomodoro World">
 {(['Focus Timer','Deep Work','Stopwatch','Study sessions','Focus Rooms','Sound Studio','Challenges','Study analytics','Focus history','Timer settings']).map((name,n)=><button key={name} title={name} className={'navbtn '+(page===12&&destination.tab===n?'active':'')} onClick={()=>openWorld(destination.link.track===track?destination.link:emptyLink(track),n)}><Timer/>{name}</button>)}
 </SidebarSection>
 <SidebarSection owner={owner} title="Progress">{navBtn(2)}{navBtn(22)}{navBtn(20)}{navBtn(21)}{navBtn(9)}
 <button className="navbtn" onClick={()=>{go(2);requestAnimationFrame(()=>document.getElementById('streaks')?.scrollIntoView())}}><Flame/>Streaks</button></SidebarSection>
 <SidebarSection owner={owner} title="Sopaan Community">{[13,14,15,16,17,18].map(navBtn)}</SidebarSection></nav>
 <div className="asidefoot">
 <details className="help"><summary>Help & support</summary><p>Choose a goal, add tasks and use Start Focus to log time. Mark finished topics separately. Open Settings to change your study day or profile.</p><a href="/privacy">Privacy & contact</a></details>
 <SignOut disabled={saving}/>
 <button className="streak" onClick={()=>{setDay(today);go(2)}}><div><Flame fill="#ff7d36" stroke="#ff682a"/><strong>{count}-day study streak</strong></div>
 <span>{count?'Aise hi chalte raho!':'Aaj se shuru karo!'}</span>
 <div className="dots">{week(today).map(d=><span key={d} className={d<=today&&studyStats.dates.has(d)?'hit':d===today?'now':''}>{dayName(d)[0]}</span>)}</div></button>
 <button className="profile" title="Profile and settings" onClick={()=>{setMenu(false);setModal('settings')}}><span className="avatar">{plan.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()}</span><span><b>{plan.name}</b><small>{activeGoal.name}</small></span><Settings/></button></div></aside>
 <main><div className="inner">
 <div className="mobile"><button className="icon" aria-label="Menu" onClick={()=>setMenu(true)}><Menu/></button><Brand onHome={()=>go(0)}/><div className="mobile-tools"><button className="mobilecount" aria-label="Study streak" onClick={()=>go(2)}><Flame fill="#ff8c44"/>{count}</button><ThemeToggle/></div></div>
 {offline&&<div className="panel fw-line" role="status">{offline}{conflict&&<><button className="link" onClick={()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([localStorage.getItem(pendingKey)||''],{type:'application/json'}));a.download='offline-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }}>Download local copy</button><button className="link" onClick={()=>{if(confirm('Discard the unsynced planner changes and reload the online version?')){localStorage.removeItem(pendingKey);location.reload()}}}>Use online plan</button></>}</div>}
 {page===9?<Habits plan={plan} today={today} saving={saving} save={save} error={error}/>:<>
 <header><div><h1>{page===0?<>Good {hour<12?'morning':hour<17?'afternoon':'evening'}, {plan.name.split(' ')[0]}! <Mood className="sun"/></>:page===4?(group!=='All subjects'?group:activeGoal.kind==='gate'?'GATE subjects':exam?'Syllabus':'All topics'):nav[page]}</h1>
 <div className="date"><CalendarDays/>{longDate(today)}</div></div>
 <div className="actions">{page===0&&<button className="btn" aria-pressed={minimal} onClick={()=>{if(!minimal)setDay(today);setMinimal(!minimal)}}>{minimal?'Exit Focus Mode':'Focus Mode'}</button>}{quietHome?null:page>=13&&page<=18?<button className="btn" onClick={()=>openWorld(emptyLink(track))}><Timer/>Pomodoro World</button>:page===12?<button className="btn" onClick={()=>setModal("manage")}><Target/>Edit goal</button>:<>{page===3?<button className="btn" onClick={()=>add('Note')}><NotebookPen/>Add note</button>:<button className="btn" onClick={()=>add('Session',page===2?day:today)}><Timer/>Log session</button>}<button className="btn primary" onClick={()=>(page===0||page>=19)?add('Task',today):add()}><Plus/>{addTitle}</button></>}</div></header>
 {page===23?<Notebook key={track} plan={plan} today={today} saving={saving} save={save}/>:page>=20?<Reports key={track+'-'+page} {...report} page={page}/>:page===19?<Backlog key={track} plan={plan} today={today} saving={saving} save={save} show={show} begin={begin} toggle={toggle}/>:page>=12?null:page===0?overview():page===1?timetable():page===2?progress():page===10&&exam?<>{exam.tools?.smartPlanner&&<SmartPreparation key={'smart-'+track} exam={exam} plan={plan} goal={activeGoal} today={today} saving={saving} save={save}/>}<ExamDetails key={track} exam={exam} plan={plan} goal={activeGoal} today={today} saving={saving} save={save} topics={()=>go(4)} pyqs={()=>go(6)}/></>:collection()}</>}
 {!quietHome&&page<=18&&<Community markInvited={dismissed?undefined:markInvited} key={owner+'-'+track+'-'+activeGoal.kind+'-'+(activeGoal.examSettings?.year||activeGoal.targetDate.slice(0,4))} owner={owner} goal={activeGoal} focus={focus} page={page} go={go} open={()=>openWorld(emptyLink(track))}/>}
 <World {...report} together={()=>go(16)} savePlan={save} key={track+'-'+destination.key} visible={page===12} destination={destination.link.track===track?destination:{link:emptyLink(track),tab:0}} saving={saving} open={()=>go(12)} store={store} toggle={toggle} show={show}/>
 </div></main>
 {notice&&<div className="toast" role="status"><CheckCircle2/>{notice}</div>}
 {error&&!modal&&<div className="toast error" role="alert">{error}<button onClick={()=>setError('')}><X/></button></div>}
 <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!saving)close()}} onClick={e=>{if(e.target===dialog.current&&!saving)close()}}>
 <form className={prompt?"review-offer":undefined} key={modal+edit?.id} onSubmit={submit}>
 <div className="between"><h2>{modal==='delete-account'?'Delete my account':modal==='alerts'?'Reminders':modal==='exam'?activeGoal.name+' countdown':modal==='manage'?'Manage goals':modal==='subject'?'Add subject':prompt?'Plan your revisions':modal==='settings'?'Settings':modal==='copy'?'Copy week':remove?'Delete item?':isNew?isLog?'Log session':'Add '+(edit?.kind.toLowerCase()||'task'):'Edit '+edit?.kind.toLowerCase()}</h2><button type="button" className="icon" onClick={close} disabled={saving} aria-label="Close"><X/></button></div>
 {modal==='alerts'?<Alerts today={today} events={events} show={show}/>:modal==='exam'?<>
 <label>Target date<input type="date" required name="examDate" defaultValue={activeGoal.targetDate}/></label>
 <p className="muted">{exam?examDateNote(exam,activeGoal.examSettings?.year,activeGoal.targetDate):'Choose your target date. Verify official dates yourself.'} Calendar · {plan.studyZone||'Asia/Kolkata'}.</p>
 </>:modal==='delete-account'?<div className="account-danger"><p>This permanently deletes your login, saved plan, progress, habits, notes and journal photos. It cannot be undone.</p><label>Type DELETE to confirm<input name="confirmation" required pattern="DELETE" autoComplete="off" placeholder="DELETE" disabled={saving}/></label>{saving&&<p role="status">Deleting your account…</p>}{reauth&&<a className="btn" href="/login?account=1">Sign in again to verify identity</a>}</div>:modal==='manage'?<ManageGoals plan={plan} today={today} saving={saving} save={(data,msg)=>{void save(data,msg,()=>go(0))}}/>:modal==='subject'?<label>Subject or preparation category<input name="subject" required maxLength={85} autoFocus placeholder="e.g. Current affairs"/></label>:modal==='settings'?<>
 <AppearanceSettings/>
 <label>Personal time zone<select name="zone" defaultValue={plan.studyZone||'Asia/Kolkata'}>{[...new Set(['Asia/Kolkata','UTC',...Intl.supportedValuesOf('timeZone')])].map(z=><option key={z}>{z}</option>)}</select></label>
 <label>Daily streak minimum (minutes)<input type="number" min="1" max="1440" required name="minimum" defaultValue={plan.streakMinutes||15}/></label>
 <small>Changing these settings recalculates personal streaks from saved focus time. Community streaks require 15 minutes.</small>
 <SignOut disabled={saving}/>
 <label>Name<input required maxLength={45} defaultValue={plan.name} name="name"/></label>
 <button type="button" className="btn" onClick={()=>setModal('manage')}><Target/>Manage goals</button><p className="muted">Your personal calendar uses {plan.studyZone||'Asia/Kolkata'}. Community days use IST. Timer sessions log actual study time. Marking a timed task complete does not add its estimate.</p><div className="account-danger"><a className="link" href="/privacy">Privacy notice</a><button type="button" className="btn danger" disabled={saving} onClick={()=>{setError('');setModal('delete-account')}}><Trash2/>Delete my account</button></div></>:modal==='copy'?<p>Copy {currentWeek.length} tasks to {fmt(shift(days[0],7))} – {fmt(shift(days[6],7))}? These will be new, pending items. Existing tasks stay in place.</p>:remove?<p>Delete “{edit?.title}” and its recorded progress? This cannot be undone.</p>:edit&&<>
 {prompt&&<div className="review-intro"><strong>{edit.title}</strong><p className="muted">Study logged. Pick dates for 30-minute reviews. You can edit each one in the queue.</p></div>}
 {!prompt&&<>
 <div className="pair">{isNew&&!reviews.length&&<label>Type<Select label="Type" value={edit.kind} options={kinds.filter(k=>supportsPYQ||k!=='PYQ')} change={v=>{const kind=v as Kind;patch({kind,score:'',mistakes:undefined,pyq:undefined,mockRows:undefined,topicDetails:undefined,relatedTopicId:undefined,minutes:kind==='Mock test'&&exam?.tools?.structuredMocks?180:edit.minutes||30,date:kind==='Session'?today:edit.date||day,done:'',actual:0})}}/></label>}
 <label>Preparation goal<input value={activeGoal.name} readOnly/></label></div>
 <label>Title<input required autoFocus maxLength={140} placeholder={isLog?'What did you study?':isGoal?'What is your milestone?':'Enter a topic or task'} value={edit.title} onChange={e=>patch({title:e.target.value})}/></label>
 <div className="pair">
 <label>Subject or skill<input list="groups" placeholder="Choose or type" maxLength={85} value={edit.group} readOnly={!!edit.syllabusTopicId} onChange={e=>patch({group:e.target.value,relatedTopicId:undefined})}/><datalist id="groups">{Array.from(new Set([...subjects,...items.filter(i=>i.group).map(i=>i.group)])).map(g=><option key={g}>{g}</option>)}</datalist></label>
 {!isLog&&!isNote&&!(edit.kind==='Topic'&&exam?.tools?.topicDetails)&&<label>Priority<Select label="Priority" value={edit.priority} options={["High","Normal","Low"]} change={v=>patch({priority:v as Item["priority"]})}/></label>}</div>
 </>}
 {edit.kind==='Revision'&&isNew&&<>
 {!prompt&&<label className="checklabel"><input type="checkbox" checked={!!reviews.length} onChange={()=>{setError('');if(reviews.length){patch({date:reviews.find(Boolean)||edit.date});setReviews([])}else{suggest(today);patch({done:'',deadline:'',actual:0})}}}/>Use spaced revision dates</label>}
 {!!reviews.length&&<Dates base={base} setBase={suggest} dates={reviews} revisionIntervals={exam?.studyPlan.revisionIntervalsDays} update={ds=>{setError('');setReviews(ds)}}/>}</>}
 {!prompt&&<>
 {studied(edit)&&<div className="pair">
 {!reviews.length&&<label>{isLog?'Session date':edit.kind==='Revision'?'Review date':'Planned date'}<input type="date" max={isLog?today:undefined} required={!['Topic','PYQ'].includes(edit.kind)} value={edit.date} onChange={e=>patch({date:e.target.value})}/></label>}
 <label>Duration (min)<input type="number" min={edit.syllabusTopicId?0:1} max="1440" required value={edit.syllabusTopicId?edit.minutes:edit.minutes||''} onChange={e=>patch({minutes:+e.target.value,pomodoros:undefined})}/></label></div>}
 {!isNote&&!isLog&&<div className="pair">{!isGoal&&<label>Start time<input type="time" value={edit.time} onChange={e=>patch({time:e.target.value})}/></label>}
 {!reviews.length&&<label>Deadline<input type="date" value={edit.deadline} onChange={e=>patch({deadline:e.target.value})}/></label>}</div>}
 {(edit.kind==='PYQ'||edit.kind==='Session')&&exam?.tools?.topicDetails&&<label>Related syllabus topic (optional)<select value={edit.relatedTopicId??''} onChange={e=>patch({relatedTopicId:e.target.value||undefined})}><option value="">No specific topic</option>{items.filter(i=>i.kind==='Topic'&&i.group===edit.group).map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}
 {scheduled(edit)&&!reviews.length&&<LabelTools item={edit} patch={patch} items={items}/>}
 {edit.kind==='Task'&&<label>Estimated Pomodoros · {focus.data.state.prefs.focus} min each<input type="number" min={1} max={Math.floor(1440/focus.data.state.prefs.focus)} value={edit.pomodoros??''} onChange={e=>patch({pomodoros:Number(e.target.value)||undefined,minutes:Number(e.target.value)*focus.data.state.prefs.focus})}/></label>}
 {edit.kind==='Topic'&&exam?.tools?.topicDetails&&<TopicFields item={edit} patch={patch} exam={exam}/>}
 {edit.kind==='PYQ'&&exam?.tools?.pyqTracking&&<PYQFields item={edit} patch={patch} today={today}/>}
 {edit.kind==='Mock test'&&exam?.tools?.structuredMocks&&<StructuredMockFields item={edit} patch={patch} today={today}/>}
 {edit.kind==='Mock test'&&<MockFields item={edit} patch={patch} today={today} subjects={Array.from(new Set([...subjects,...items.filter(i=>i.group).map(i=>i.group)]))} structured={!!edit.mockRows} topics={exam?.tools?.topicDetails?items.filter(i=>i.kind==='Topic'):[]}/>}
 <label>Notes<textarea rows={3} maxLength={5000} placeholder="Key points, doubts or links…" value={edit.notes} onChange={e=>patch({notes:e.target.value})}/></label>
 {!isLog&&!isNote&&!reviews.length&&<label className="checklabel"><input type="checkbox" checked={!!edit.done} onChange={e=>patch({done:e.target.checked?today:'',actual:e.target.checked?(tracked(edit)||edit.syllabusTopicId||edit.kind==='Task'?0:edit.minutes):0})}/>Completed</label>}
 {edit.done&&!isLog&&<div className="pair"><label>Completed on<input type="date" max={today} required value={edit.done} onChange={e=>patch({done:e.target.value})}/></label>{!isGoal&&<label>Additional manual minutes<input type="number" required min={0} max={1440} value={edit.actual} onChange={e=>patch({actual:+e.target.value})}/></label>}</div>}
 </>}
 </>}
 {error&&<p className="err" role="alert">{error}</p>}
 {modal!=='alerts'&&modal!=='manage'&&<footer>
 {modal==='item'&&!isNew&&!remove&&!edit?.syllabusTopicId&&<button disabled={saving} className="icon red" type="button" aria-label="Delete item" onClick={()=>setRemove(true)}><Trash2/></button>}
 {remove?<><button type="button" className="btn" onClick={()=>setRemove(false)}>Cancel</button><button className="btn danger" type="button" disabled={saving} onClick={()=>save({...plan,items:allItems.filter(i=>i.id!==edit?.id)},'Deleted')}>Delete</button></>:modal==='copy'?<button className="btn primary" type="button" disabled={saving} onClick={()=>{const copies=currentWeek.map(i=>({...i,date:shift(i.date,7),id:newId(),syllabusTopicId:undefined,topicDetails:undefined,pyq:undefined,mockRows:undefined,revisionOf:undefined,relatedTopicId:undefined,title:i.syllabusTopicId?'Practice: '+i.title:i.title,minutes:i.syllabusTopicId&&i.minutes===0?30:i.minutes,done:'',score:'',mistakes:undefined,actual:0,deadline:i.deadline?shift(i.deadline,7):''}));save({...plan,items:[...allItems,...copies]},'Week copied',()=>changeWeek(1))}}>Copy to next week</button>:<>
 <button className="btn" type="button" onClick={close} disabled={saving}>{prompt?'Skip':'Cancel'}</button>
 <button className={"btn "+(modal==='delete-account'?'danger':'primary')} type="submit" disabled={saving}>{modal==='delete-account'?(saving?'Deleting your account…':'Permanently delete account'):saving?'Saving…':reviews.length?'Add revisions':isLog&&isNew?'Log session':'Save'}</button></>}
 </footer>}</form></dialog></div>
}
