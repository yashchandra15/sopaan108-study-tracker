"use client"
import {useState,useEffect,useRef,type CSSProperties,type FormEvent} from 'react'
import {BookOpen,CodeXml,BriefcaseBusiness,RotateCcw,Sun,Dumbbell,GlassWater,Brain,Headphones,Moon,Heart,PenLine,Check,Plus,ChevronLeft,ChevronRight,Flame,NotebookPen,LayoutGrid,TableProperties,Trash2,X,Pencil,Link2,CalendarDays,ChartNoAxesColumn,Minus,CheckCheck,Target,ImagePlus} from 'lucide-react'
import {compactTime,percentage} from './metrics'
import {type UniversalPlan,type Habit,type DailyLog,habitData,visibleHabits,fmt,at,shift,week} from './model'

const icons=[BookOpen,CodeXml,BriefcaseBusiness,RotateCcw,Sun,Dumbbell,GlassWater,Brain,Headphones,Moon,Heart,PenLine]
const names=['Study','Code','Work','Revise','Sun','Gym','Water','Mind','Listen','Sleep','Health','Write']
const colors=['#ffdb43','#b69bff','#41dbc1','#ff8267','#61bcff','#ff729e','#a1da66','#ffa657']
const colorNames=['Yellow','Purple','Teal','Coral','Blue','Pink','Green','Orange']
const links={gate:'GATE',coding:'DSA & Coding',placement:'Placements',exam:'Exam study',study:'Selected goal',revision:'Revision',none:'Manual'}
const style=(h:Habit)=>({'--hc':colors[h.color]} as CSSProperties)
type Data=ReturnType<typeof habitData>
type Save=(data:UniversalPlan,msg:string,after?:()=>void)=>Promise<void>
const photoUrl=(id:string)=>'/api/journal?id='+encodeURIComponent(id)
const discard=(id:string)=>fetch(photoUrl(id),{method:'DELETE'}).catch(()=>{})
const asDate=(d:string)=>fmt(d,{day:'numeric',month:'short',year:'numeric'})
const score=(a:Data[],d:string)=>a.length?percentage(a.filter(x=>x.complete(d)).length,a.length):0
function Glyph({h}:{h:Habit}){const Icon=icons[h.icon];return <span className="hglyph"><Icon/></span>}
function Ring({pct,children}:{pct:number,children:React.ReactNode}){return <span className="hring" style={{background:'conic-gradient(var(--ring) '+pct+'%,var(--railbg) 0)'}}><b>{children}</b></span>}
export function HabitStrip({plan,today,open}:{plan:UniversalPlan,today:string,open:()=>void}){
 const all=visibleHabits(plan).map(h=>habitData(h,plan.items,today))
 return <button className="hstrip" onClick={open}>
 <Ring pct={score(all,today)}><Flame/></Ring>
 <span><strong>Daily habits</strong><small>{all.filter(x=>x.complete(today)).length} of {all.length} done today</small></span>
 <span className="hpreviews">{all.slice(0,4).map(x=><span key={x.h.id} style={style(x.h)}><Glyph h={x.h}/><span>{x.h.name}</span>{x.complete(today)&&<Check/>}</span>)}</span>
 <b>Track habits</b></button>
}
async function upload(file:File){
 const img=await createImageBitmap(file)
 const ratio=Math.min(1,1600/Math.max(img.width,img.height))
 const canvas=document.createElement("canvas")
 canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio))
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close()
 const blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/jpeg',.82))
 if(!blob)throw Error()
 const res=await fetch('/api/journal',{method:'POST',headers:{'content-type':'image/jpeg'},body:blob})
 if(!res.ok)throw Error()
 return ((await res.json()) as {id:string}).id
}
export function Habits({plan,today,save,saving,error}:{plan:UniversalPlan,today:string,save:Save,saving:boolean,error:string}){
 const habits=visibleHabits(plan)
 const [date,setDate]=useState(today),[matrix,setMatrix]=useState(false),[due,setDue]=useState(false)
 const [modal,setModal]=useState(''),[draft,setDraft]=useState<Habit|null>(null),[focus,setFocus]=useState(''),[log,setLog]=useState<DailyLog>({})
 const [photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(''),[working,setWorking]=useState(false),[problem,setProblem]=useState('')
 const ref=useRef<HTMLDialogElement>(null),prev=useRef(today)
 useEffect(()=>{const former=prev.current;prev.current=today;if(!modal&&date===former&&today!==former){const task=setTimeout(()=>setDate(d=>d===former?today:d),0);return ()=>clearTimeout(task)}},[today,modal,date])
 useEffect(()=>{if(modal){ref.current?.showModal();ref.current?.scrollTo(0,0)}else ref.current?.close()},[modal])
 useEffect(()=>{if(!photo)return;const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')setPreview(reader.result)};reader.readAsDataURL(photo);return ()=>{reader.onload=null;reader.abort()}},[photo])
 const days=week(date),locked=saving||working
 const data=habits.map(h=>habitData(h,plan.items,today))
 const active=data.find(x=>x.h.id===focus)
 const pending=data.filter(x=>!x.complete(date)),visible=due?pending:data
 const pct=score(data,date)
 const create=!!draft&&!habits.some(h=>h.id===draft.id)
 const isCheck=draft?.kind==='Check'
 const back=(days:number)=>{const d=shift(date,days);setDate(d>today?today:d)}
 function close(){setModal('');setDraft(null);setPhoto(null);setProblem('')}
 function edit(h?:Habit){
  setDraft(h||{id:crypto.randomUUID(),name:'',start:date,color:habits.length%8,icon:4,link:'none',track:plan.activeGoalId,kind:'Check',unit:'',target:1,logs:{}})
  setModal('edit')
 }
 function open(x:Data,d=date,mode='log'){
  if(d>today)return
  setDate(d);setFocus(x.h.id);setProblem('');setPhoto(null)
  setLog({...x.h.logs[d],value:x.value(d)})
  setModal(mode)
 }
 function update(h:Habit,msg:string,after?:()=>void){
  const next=plan.habits.some(v=>v.id===h.id)?plan.habits.map(v=>v.id===h.id?h:v):[...plan.habits,h]
  return save({...plan,habits:next},msg,after)
 }
 function change(x:Data,d:string,record:DailyLog,msg:string,after?:()=>void){
  const h=x.h, logs={...h.logs,[d]:record}
  if(!record.note&&!record.photo&&record.value===undefined)delete logs[d]
  return update({...h,logs},msg,after)
 }
 function tick(x:Data,d:string){
  if(locked||d>today)return
  const was=x.complete(d)
  if(x.h.kind==='Measure'||(was&&x.h.kind==='Count'))return open(x,d)
  const n=was?0:x.value(d)+1
  change(x,d,{...x.h.logs[d],value:n},was?'Check-in undone':n>=x.h.target?'Shabash! Target reached':'Progress saved')
 }
 async function submit(e:FormEvent){
  e.preventDefault();setProblem('')
  if(modal==='edit'&&draft){
   if(!draft.name.trim())return setProblem("Give this habit a name.")
   const unit=draft.kind==='Check'?'':draft.unit.trim()||(draft.kind==='Measure'?'min':'times')
   await update({...draft,name:draft.name.trim(),unit},create?'Habit added':'Changes saved',()=>{setDue(false);close()})
  }else if(modal==='delete'&&draft){
   await save({...plan,habits:plan.habits.filter(h=>h.id!==draft.id)},'Habit removed',()=>{Object.values(draft.logs).forEach(v=>{if(v.photo)discard(v.photo)});close()})
  }else if(modal==='log'&&active){
   const prevPhoto=active.h.logs[date]?.photo
   let uploaded='',saved=false
   setWorking(true)
   try{
    if(photo)uploaded=await upload(photo)
    const record={...log,photo:uploaded||log.photo,note:log.note?.trim()||undefined}
    if(record.value===(active.auto[date]||0))record.value=undefined
    await change(active,date,record,'Check-in saved',()=>{saved=true;if(prevPhoto&&prevPhoto!==record.photo)discard(prevPhoto);close()})
   }catch{setProblem('Could not save the picture. Try a smaller JPG or PNG.')}
   finally{setWorking(false);if(!saved&&uploaded)discard(uploaded)}
  }
 }
 function headerDay(d:string){
  const p=score(data,d)
  return <button key={d} disabled={d>today} onClick={()=>setDate(d)} aria-label={asDate(d)+' · '+p+'%'} className={d===date?'selected':''}>
  <small>{fmt(d,{weekday:'short'})}</small><Ring pct={p}>{at(d).getUTCDate()}</Ring></button>
 }
 function heatmap(x:Data){
  const start=shift(days[0],-7*19)
  return <div className="hheat">{Array.from({length:140},(_,idx)=>{
   const d=shift(start,idx),v=x.fraction(d)
   return <button type="button" key={d} className={(d===date?'picked ':'')+(v===1?'full':v?'partial':'')} disabled={d>today} title={asDate(d)+' · '+Math.round(v*100)+'%'} aria-label={x.h.name+' · '+asDate(d)+' · '+Math.round(v*100)+'%'} onClick={()=>open(x,d)}/>
  })}</div>
 }
 function tile(x:Data){
  const h=x.h,done=x.complete(date)
  return <article className="hcard" key={h.id} style={style(h)}>
   <div className="htop"><button className="hname" onClick={()=>open(x,date,'stats')}><Glyph h={h}/><span><strong>{h.name}</strong><small><Flame/>{x.current} day streak</small></span></button>
   <button className={'hnote '+(h.logs[date]?.note||h.logs[date]?.photo?'written':'')} aria-label={'Journal for '+h.name} onClick={()=>open(x)}><NotebookPen/></button>
   <button className={'htick '+(done?'done':'')} aria-label={(done?'Review or undo ':'Check in ')+h.name} onClick={()=>tick(x,date)} disabled={locked}>{done||h.kind==='Check'?<Check/>:<Plus/>}</button></div>
   <div className="hmeta"><button disabled={locked} onClick={()=>h.kind==='Check'&&!done?tick(x,date):open(x)}>{h.kind==='Check'?(done?'Completed':'Mark done'):/^(min|minutes?)$/i.test(h.unit)?compactTime(x.value(date))+' / '+compactTime(h.target):x.value(date)+' / '+h.target+' '+h.unit}</button><button onClick={()=>open(x,date,'stats')}>Best · {x.best} {x.best===1?'day':'days'}</button></div>
   {heatmap(x)}
   <div className="hfoot"><small>{fmt(shift(days[0],-7*19))} – {fmt(date)}</small><button onClick={()=>open(x,date,'stats')}><ChartNoAxesColumn/>Stats & journal</button></div>
  </article>
 }
 function entry(x:Data){
  const h=x.h,src=(photo?preview:'')||(log.photo?photoUrl(log.photo):'')
  return <><div className="hidentity" style={style(h)}><Glyph h={h}/><div><h3>{h.name}</h3><small>{asDate(date)}</small></div></div>
   {h.kind==='Check'?<label className="checklabel"><input type="checkbox" checked={!!log.value} onChange={e=>setLog({...log,value:e.target.checked?1:0})}/>Completed</label>:<label>Daily total · target {h.target} {h.unit}<div className="hnumber">
   <button type="button" className="btn" onClick={()=>setLog({...log,value:Math.max(0,(log.value||0)-1)})} aria-label="Decrease"><Minus/></button>
   <input type="number" required aria-label="Daily total" min={0} step={h.kind==='Count'?1:'any'} value={log.value??''} onChange={e=>setLog({...log,value:e.target.value===''?undefined:Number(e.target.value)})}/>
   <button type="button" className="btn" onClick={()=>setLog({...log,value:(log.value||0)+1})} aria-label="Increase"><Plus/></button>
   </div></label>}
   {h.link!=='none'&&<div className="hsync"><Link2/>From {links[h.link]} · {h.kind==='Check'?(x.auto[date]?'Done':'Pending'):Number((x.auto[date]||0).toFixed(2))+' min'}<button type="button" className="link" onClick={()=>setLog({...log,value:x.auto[date]||0})}>Use study log</button></div>}
   <label>Journal note<textarea rows={4} maxLength={3500} placeholder="Aaj kya seekha? What will you try tomorrow?" value={log.note||''} onChange={e=>setLog({...log,note:e.target.value})}/></label>
   {src&&<img className="hphoto" src={src} alt="Journal attachment"/>}
   <div className="between"><label className="btn hfile"><ImagePlus/>{src?'Change photo':'Add photo'}<input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f){setPreview('');setPhoto(f);setProblem('')}e.target.value=''}}/></label>{src&&<button type="button" className="link" onClick={()=>{setPhoto(null);setLog({...log,photo:undefined})}}>Remove photo</button>}</div>
   {h.link!=='none'&&<small className="muted">Manual entries override this day’s habit only. Your study log stays unchanged.</small>}</>
 }
 function stats(x:Data){
  const h=x.h,notes=Object.keys(h.logs).filter(d=>h.logs[d].note||h.logs[d].photo).sort().reverse()
  return <div style={style(h)} className="hdetails">
   <div className="hidentity"><Glyph h={h}/><h3>{h.name}</h3><button className="icon" type="button" aria-label="Edit habit" onClick={()=>edit(h)}><Pencil/></button></div>
   <div className="hstats"><div><b>{x.current}</b>Current streak</div><div><b>{x.best}</b>Best streak</div><div><b>{x.efficiency}%</b>Efficiency</div></div>
   <p className="muted">{x.completed.length} {x.completed.length===1?'day':'days'} completed since {asDate(x.start)}. Streaks count consecutive days through today or yesterday.</p>
   <button type="button" className="btn primary" onClick={()=>open(x)}><NotebookPen/> Check in · {fmt(date)}</button>
   <h3>Journal</h3>
   {!notes.length&&<p className="muted">Your notes and photos will appear here.</p>}
   {notes.map(d=><button type="button" key={d} className="hpast" onClick={()=>open(x,d)}><small>{asDate(d)} · {x.complete(d)?'Completed':'In progress'}</small><p>{h.logs[d].note}</p>{h.logs[d].photo&&<img loading="lazy" src={photoUrl(h.logs[d].photo!)} alt={'Journal · '+asDate(d)}/>}</button>)}
  </div>
 }
 function settings(h:Habit){
  return <>
  <label>Habit name<input required maxLength={50} placeholder="e.g. Solve previous year questions" value={h.name} onChange={e=>setDraft({...h,name:e.target.value})}/></label>
  <label>Tracking method<select disabled={!create} value={h.kind} onChange={e=>{const kind=e.target.value as Habit['kind'];setDraft({...h,kind,target:kind==='Check'?1:kind==='Count'?3:30,unit:kind==='Check'?'':kind==='Count'?'times':'min'})}}>
  <option value="Check">Check off once a day</option><option value="Count">Count repetitions</option><option value="Measure">Measure an amount</option></select></label>
  {!isCheck&&<div className="pair"><label>Daily target<input required type="number" min={h.kind==='Measure'?0.01:1} step={h.kind==='Measure'?'any':1} value={h.target||''} onChange={e=>setDraft({...h,target:Number(e.target.value)})}/></label>
  <label>Unit<input maxLength={18} required disabled={h.link!=='none'} value={h.unit} onChange={e=>setDraft({...h,unit:e.target.value})}/></label></div>}
  {h.link!=='none'&&<div className="hsync"><Link2/>Automatically linked to {links[h.link]}</div>}
  {!create&&!isCheck&&<small className="muted">Changing the target recalculates previous streaks.</small>}
  <h3>Icon</h3><div className="hchoices">{icons.map((Icon,k)=><button key={k} type="button" aria-label={names[k]} aria-pressed={k===h.icon} onClick={()=>setDraft({...h,icon:k})}><Icon/></button>)}</div>
  <h3>Colour</h3><div className="hchoices color">{colors.map((c,k)=><button key={k} aria-label={colorNames[k]} aria-pressed={k===h.color} style={{background:c}} type="button" onClick={()=>setDraft({...h,color:k})}>{k===h.color&&<Check/>}</button>)}</div>
  </>
 }
 return <div className="habits">
 <header><div><h1>Habit tracker</h1><div className="date"><CalendarDays/>{date===today?'Today · ':''}{asDate(date)}</div></div>
 <div className="actions"><button className="btn" onClick={()=>setMatrix(!matrix)}>{matrix?<><LayoutGrid/>Card view</>:<><TableProperties/>List view</>}</button><button className="btn primary" onClick={()=>edit()}><Plus/>Add habit</button></div></header>
 <section className="hboard">
 <div className="hsummary"><div><small>{date===today?'Aaj ka progress':'Day’s progress'}</small><h2>{data.length-pending.length} of {data.length} habits done</h2></div>
 <div className="hscore"><Ring pct={pct}><Target/></Ring><span><small>Habit score</small><strong>{pct}%</strong></span></div></div>
 <div className="hweeks"><button aria-label="Previous week" onClick={()=>back(-7)}><ChevronLeft/></button><b>{fmt(days[0])} – {asDate(days[6])}</b><button aria-label="Next week" disabled={days[6]>=today} onClick={()=>back(7)}><ChevronRight/></button>
 <button className="htoday" disabled={today===date} onClick={()=>setDate(today)}>Today</button></div>
 <div className={'hweek '+(matrix?'hmatrix':'')}>{matrix&&<b>Habits</b>}{days.map(headerDay)}</div>
 </section>
 <div className="hfilters"><div>{[false,true].map(f=><button key={String(f)} onClick={()=>setDue(f)} aria-pressed={due===f}>{f?'Due':'All'} ({f?pending.length:data.length})</button>)}</div>
 <small>{matrix?'Tap a cell to check in':'Last 20 weeks · tap a square to edit'}</small></div>
 {!visible.length?<div className="panel hempty"><CheckCheck/><h2>{data.length?'All done for this day!':'Start your first streak'}</h2><button className="link" onClick={()=>data.length?setDue(false):edit()}>{data.length?'Show all habits':'Add a habit'}</button></div>:
 matrix?<section className="hrows">{visible.map(x=><div className="hmatrix" style={style(x.h)} key={x.h.id}>
 <button className="hname" onClick={()=>open(x,date,'stats')}><Glyph h={x.h}/><span><strong>{x.h.name}</strong><small><Flame/>{x.current} {x.current===1?'day':'days'}</small></span></button>
 {days.map(d=><button key={d} disabled={d>today||locked} className={'hcell '+(x.complete(d)?'done':'')} aria-label={x.h.name+' '+asDate(d)+' '+(x.complete(d)?'done':'pending')} onClick={()=>tick(x,d)}>{d>today?'':x.complete(d)?<Check/>:x.h.kind==='Check'?<Plus/>:Number(x.value(d).toFixed(2))||<Plus/>}</button>)}
 </div>)}</section>:<div className="hcards">{visible.map(tile)}</div>}
 <p className="hhelp">Each habit counts equally towards the daily score. Only completed targets count toward the score. Tap a habit’s name to see your streaks and journal. Days reset at midnight IST.</p>
 <dialog className="hdialog" ref={ref} onCancel={e=>{e.preventDefault();if(!locked)close()}} onClick={e=>{if(e.target===ref.current&&!locked)close()}}>
 <form onSubmit={submit}><div className="between"><h2>{modal==='stats'?'Habit details':modal==='edit'?create?'Add habit':'Edit habit':modal==='delete'?'Remove habit?':'Daily check-in'}</h2><button type="button" className="icon" disabled={locked} onClick={close} aria-label="Close"><X/></button></div>
 {modal==='edit'&&draft&&settings(draft)}
 {modal==='delete'&&draft&&<p>Remove “{draft.name}” and all its check-ins, notes and photos? Study tasks and sessions will stay in your plan.</p>}
 {modal==='log'&&active&&entry(active)}
 {modal==='stats'&&active&&stats(active)}
 {(problem||error)&&<p className="err" role="alert">{problem||error}</p>}
 {modal!=='stats'&&<footer>
 {modal==='edit'&&!create&&<button className="icon red" type="button" aria-label="Remove habit" disabled={locked} onClick={()=>setModal('delete')}><Trash2/></button>}
 <button className="btn" type="button" disabled={locked} onClick={close}>Cancel</button>
 <button className={'btn '+(modal==='delete'?'danger':'primary')} disabled={locked} type="submit">{locked?'Saving…':modal==='delete'?'Remove':modal==='edit'?'Save habit':'Save check-in'}</button></footer>}</form></dialog>
 </div>
}
