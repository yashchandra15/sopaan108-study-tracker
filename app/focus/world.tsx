'use client'
import {useEffect,useRef,useState,type RefObject} from 'react'
import {Timer,Brain,Watch,ListChecks,Mountain,SlidersHorizontal,Trophy,ChartColumn,History as Past,Settings2,Maximize,Minimize,PictureInPicture2,RotateCcw,SkipForward,Play,Pause,Volume2,VolumeX,Eye,EyeOff,Check} from 'lucide-react'
import {appearance,AppearancePanel,Effects,MoreSettings,Range,useReminders} from './customize'
import {Media} from './media'
import {Backup,Diagnostics} from './backup'
import {translate} from './locale'
import {duration} from '../model'
import {elapsed,isWork,lengthFor,linkOf,minute,modes,rewards,rooms,sounds,type Link,type Mode,type Run,type Settings} from './core'
import {mixer,unlock} from './audio'
import {History,Picker,Tasks,type Actions} from './records'
import {Analytics,Challenges,details,Grid,Meter,type ReportProps} from './stats'
import {type Focus} from './sync'

const tabs=['Focus Timer','Deep Work','Stopwatch','Focus Tasks','Focus Rooms','Sound Studio','Challenges','Focus Analytics','Session History','Settings']
const icons=[Timer,Brain,Watch,ListChecks,Mountain,SlidersHorizontal,Trophy,ChartColumn,Past,Settings2]
const preset=[['Quick Focus',15,5],['Classic Pomodoro',25,5],['Extended Focus',50,10],['Deep Work',90,15]] as const
export type Destination={link:Link,tab:number}
type Props=ReportProps&Actions&{visible:boolean,destination:Destination,together?:()=>void}
const roomSound=[3,9,1,3,7,2,5,4,11,0,4,3,11,1]
const src=(k:number)=>'url(/focus/room'+k+'.svg)'
function digits(ms:number,hours=false){
 const sec=Math.ceil(ms/1000)
 return (hours?[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60]:[Math.floor(sec/60),sec%60]).map(n=>String(n).padStart(2,'0')).join(':')
}
function useClock(run:Run|null){
 const [now,set]=useState(0)
 useEffect(()=>{if(!run?.since)return
  const update=()=>set(Date.now());update()
  const id=setInterval(update,250);return ()=>clearInterval(id)
 },[run?.since])
 return run?elapsed(run,now):0
}
function Float({focus,open,pipRef}:{focus:Focus,open:()=>void,pipRef:RefObject<Window|null>}){
 const r=focus.data.state.run,n=useClock(r)
 useEffect(()=>{
  if(r&&pipRef.current&&!pipRef.current.closed)pipRef.current.document.body.textContent=r.mode+' · '+digits(r.planned?r.planned-n:n)
 },[r,n,pipRef])
 if(!r)return null
 return <div className="fw-float" ><button onClick={open}><Timer/>{r.mode} · {digits(r.planned?r.planned-n:n)}</button><button aria-label={r.since?'Pause timer':'Resume timer'} onClick={()=>focus.send({type:'control',action:r.since?'pause':'resume'})}>{r.since?<Pause/>:<Play/>}</button></div>
}
function closeWindow(ref:RefObject<Window|null>){ref.current?.close()}
type PiP=Window&{documentPictureInPicture?:{requestWindow:(o:{width:number,height:number})=>Promise<Window>}}
function Clock({focus,mode,link,panel,pipRef}:{focus:Focus,mode:Mode,link:Link,panel:RefObject<HTMLDivElement|null>,pipRef:RefObject<Window|null>}){
 const {run:r,round,prefs}=focus.data.state,n=useClock(r),planned=r?.planned??lengthFor(mode,prefs)
 const t=translate(prefs),cycles=prefs.rounds??4
 const text=digits(planned?planned-n:n,prefs.clockHours),progress=planned?n/planned:(n/minute)%1
 const [full,expand]=useState(false)
 const [supported,setSupported]=useState(false)
 useEffect(()=>{const id=setTimeout(()=>setSupported('documentPictureInPicture' in window),0);return ()=>clearTimeout(id)},[])
 function toggle(){
  try{unlock()}catch{/* no audio */}
  void focus.send(r?{type:'control',action:r.since?'pause':'resume'}:{type:'start',mode,link})
 }
 function reset(){if(r&&(!isWork(mode)||confirm('Discard this session without saving time?')))void focus.send({type:'control',action:'reset'})}
 const fullscreen=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else if(!full&&panel.current?.requestFullscreen){try{await panel.current.requestFullscreen();expand(true)}catch{expand(true)}}
  else expand(!full)
 }
 useEffect(()=>{
  const change=()=>expand(!!document.fullscreenElement)
  document.addEventListener('fullscreenchange',change)
  return ()=>document.removeEventListener('fullscreenchange',change)
 },[])
 useEffect(()=>{
  panel.current?.classList.toggle('fw-expanded',full)
 },[full,panel])
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(prefs.shortcuts===false||e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||(e.target as HTMLElement)?.closest('input,textarea,button,select,[contenteditable]'))return
   if(e.code==='Space'){e.preventDefault();toggle()}
   if(e.code==='KeyR')reset()
   if(e.code==='KeyF')void fullscreen()
   if(e.code==='Escape')expand(false)
  }
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 useEffect(()=>{
  if(pipRef.current&&!pipRef.current.closed)pipRef.current.document.body.textContent=mode+' · '+text
 },[mode,text,pipRef])
 useEffect(()=>{
  if(!r)return
  const old=document.title;document.title=text+' · '+mode+' | Sopaan108'
  return ()=>{document.title=old}
 },[text,r,mode])
 async function pop(){
  try{
   const w=await (window as PiP).documentPictureInPicture!.requestWindow({width:320,height:118})
   pipRef.current=w;w.document.body.style.cssText='margin:0;display:grid;place-items:center;background:#15191f;color:#fff;font:600 1.6rem system-ui;height:100vh'
   w.document.body.textContent=mode+' · '+text
  }catch{focus.tell('Picture-in-Picture is unavailable in this window.')}
 }
 return <>
 <div className="fw-tools">
 <button title="Show or hide timer" aria-label="Toggle clock visibility" onClick={()=>focus.send({type:'settings',patch:{hide:!prefs.hide}})}>{prefs.hide?<EyeOff/>:<Eye/>}</button>
 {supported&&<button aria-label="Picture in Picture" onClick={pop}><PictureInPicture2/></button>}
 <button aria-label="Fullscreen" onClick={fullscreen}>{full?<Minimize/>:<Maximize/>}</button></div>
 <div className={'fw-clock '+(prefs.hide?'fw-invisible':'')}>
 <svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="115" fill="none" stroke="#ffffff45" strokeWidth="3"/><circle cx="120" cy="120" r="115" pathLength="100" fill="none" stroke="var(--pw-light)" strokeWidth="4" strokeLinecap="round" strokeDasharray="100" strokeDashoffset={100*progress} transform="rotate(-90 120 120)"/></svg>
 <small>{t(r&&!r.since?'Paused':mode)}</small><strong role="timer" className={prefs.clockHours?'pw-hours':''}>{text}</strong>
 {mode!=='Stopwatch'&&<div className="fw-rounds" aria-label={round+' of '+cycles+' completed'}>{Array.from({length:cycles},(_,i)=><i key={i} className={i<round?'filled':''}/>)}</div>}</div>
 <div className="fw-controls"><button aria-label="Reset" title="Reset and discard" disabled={!r} onClick={reset}><RotateCcw/></button>
 <button className="fw-start" onClick={toggle}>{r?.since?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}{t(r?r.since?'Pause':'Resume':'Start')}</button>
 <button title="Skip phase and save elapsed focus" aria-label="Skip" disabled={!r} onClick={()=>focus.send({type:'control',action:'skip'})}><SkipForward/></button></div>
 {r&&isWork(mode)?<button className="fw-finish" onClick={()=>focus.send({type:'control',action:'finish'})}><Check/>{t('Finish & save')}</button>:<small>{mode==='Stopwatch'?'Count up · 24 h limit':round+' completed · '+(cycles-round)+' to long break'}</small>}
 </>
}
function Options({focus}:{focus:Focus}){
 const prefs=focus.data.state.prefs,t=translate(prefs)
 const names={focus:'Focus',short:'Short break',long:'Long break'}
 return <section className="panel"><h2>{t('Timer settings')}</h2><MoreSettings focus={focus}/>
 <form className="fw-stack" onSubmit={e=>{
  e.preventDefault();const f=new FormData(e.currentTarget)
  void focus.send({type:'settings',patch:{focus:Number(f.get('focus')),short:Number(f.get('short')),long:Number(f.get('long'))}});focus.tell('Durations saved for the next timer.')
 }}><div className="fw-picker">{(['focus','short','long'] as const).map(k=><label key={k}>{t(names[k])} (min)<input type="number" min={1} max={240} defaultValue={prefs[k]} required name={k}/></label>)}</div><button className="btn primary">{t('Save durations')}</button></form>
 {([['autoBreak','Start breaks automatically'],['autoFocus','Start next focus automatically'],['bell','Completion chime'],['notify','Browser notifications'],['motion','Animate rooms'],['lite','Low power mode']] as const).map(([key,name])=><label className="fw-check" key={key}><input type="checkbox" checked={prefs[key]} onChange={async e=>{
  const value=e.target.checked
  if(key==='notify'&&value&&(!('Notification' in window)||await Notification.requestPermission()!=='granted'))return focus.tell('Using in-app alerts. Browser notifications are unavailable.')
  void focus.send({type:'settings',patch:{[key]:value}})
 }}/>{name}</label>)}
 <p>Space starts or pauses. R resets. F toggles fullscreen. Shortcuts work on the timer outside form controls.</p><p>After {prefs.rounds??4} completed rounds, take a long break. Sleeping devices can delay alerts. If more than 15 seconds have passed, start the next interval manually.</p></section>
}
function Studio({prefs,change,mute,play}:{prefs:Settings,change:(p:Partial<Settings>)=>void,mute:boolean,play:(ensureDefault?:boolean)=>void}){
 return <section className="panel"><div className="fw-line"><h2>Sound Studio</h2><button className="btn" onClick={()=>play()}>{mute?<Volume2/>:<VolumeX/>}{mute?'Play mix':'Mute all'}</button></div>
 <div className="fw-pair"><label>Lo-fi station<select value={prefs.station??'Midnight'} onChange={e=>change({station:e.target.value as Settings['station']})}><option>Midnight</option><option>Terrace</option></select></label><Range prefs={prefs} change={change} title="Master volume" name="master" base={100}/></div>
 <p>Layer sounds with the sliders. Use headphones for binaural tones.</p><div className="fw-pair">
 {sounds.map((s,k)=><label key={s} className="fw-volume">{s} · {prefs.volumes[k]}%<input type="range" value={prefs.volumes[k]} onChange={e=>{
  const volumes=[...prefs.volumes];volumes[k]=Number(e.target.value);change({volumes});if(mute&&volumes[k])play(false)
 }}/></label>)}</div>
 <form className="fw-line" onSubmit={e=>{e.preventDefault();const name=String(new FormData(e.currentTarget).get('mix')).trim()
  if(name)change({mixes:[{name,volumes:prefs.volumes},...prefs.mixes.filter(m=>m.name!==name)].slice(0,12)})
  e.currentTarget.reset()
 }}><input required name="mix" maxLength={40} placeholder="Mix name" aria-label="Mix name"/><button className="btn" disabled={!prefs.volumes.some(Boolean)}>Save mix</button></form>
 {prefs.mixes.map(m=><div className="fw-line" key={m.name}><button className="link" onClick={()=>{change({volumes:m.volumes});if(mute)play(false)}}><Play/>{m.name}</button><button onClick={()=>change({mixes:prefs.mixes.filter(x=>x.name!==m.name)})}>Remove</button></div>)}</section>
}
export default function World(props:Props){
 const {focus,visible,destination,plan,today}=props,{state}=focus.data,{run,prefs}=state
 const {goal,target,stats,items}=details(props)
 const t=translate(prefs)
 const [revealed,reveal]=useState(''),[drawer,show]=useState(false),[night,dim]=useState(false)
 const quiet=!!run&&isWork(run.mode)&&!!run.since&&prefs.zen!==false&&revealed!==run.id
 const mutedBreak=!!run&&!isWork(run.mode)&&!!prefs.pauseBreak
 useReminders(focus,items,today,target-stats.today,goal.id)
 useEffect(()=>{
  const update=()=>{const hour=new Date(Date.now()+19800000).getUTCHours();dim(hour<6||hour>=18)}
  update();const id=setInterval(update,60000);return ()=>clearInterval(id)
 },[])
 const [section,choose]=useState(destination.tab),[selection,pick]=useState(destination.link)
 const [chosen,setPhase]=useState<{mode:Mode|null,token:string}>({mode:null,token:state.token}),[mute,silence]=useState(true),[custom,background]=useState('')
 const audio=useRef<ReturnType<typeof mixer>|null>(null),panel=useRef<HTMLDivElement>(null),pipRef=useRef<Window|null>(null)
 const imageKey='s108.room.'+focus.owner
 const link=run?linkOf(run):selection
 const {task,topic,group,track}=link
 useEffect(()=>{
  if(!run||track!==plan.activeGoalId)return
  const handle=setTimeout(()=>pick({task,topic,group,track}),0)
  return ()=>clearTimeout(handle)
 },[run,task,topic,group,track,plan.activeGoalId])

 const phase=chosen.token===state.token?chosen.mode:null
 const select=(mode:Mode|null)=>setPhase({mode,token:state.token})
 const mode=run?.mode??phase??(section===2?'Stopwatch':state.track===goal.id&&state.phase!=='Stopwatch'?state.phase:'Focus')
 const change=(patch:Partial<Settings>)=>void focus.send({type:'settings',patch})
 const {tell,confirmed,ready}=focus
 const previous=useRef<string[]|null>(null)
 useEffect(()=>{
  const earned=rewards(confirmed.rows.filter(r=>r.track===plan.activeGoalId),today).badges.filter(b=>b[2]).map(b=>b[0])
  if(previous.current&&confirmed.revision>1){const added=earned.filter(b=>!previous.current!.includes(b));if(added.length)tell('Achievement unlocked · '+added.join(' + '))}
  if(ready&&confirmed.revision>0)previous.current=earned
 },[confirmed,tell,ready,plan.activeGoalId,today])
 useEffect(()=>{
  const id=setTimeout(()=>background(localStorage.getItem(imageKey)||''),0)
  return ()=>{clearTimeout(id);audio.current?.stop();closeWindow(pipRef)}
 },[imageKey,pipRef])
 useEffect(()=>{
  if(mute||mutedBreak){audio.current?.stop();return}
  audio.current??=mixer()
  audio.current.update(prefs.volumes,()=>tell('Audio unavailable. Check your connection and retry.'),prefs)
 },[mute,mutedBreak,prefs,tell])
 function play(ensureDefault=true){
  if(mute){
   try{unlock()}catch{return focus.tell('Audio is unavailable in this browser.')}
   if(ensureDefault&&!prefs.volumes.some(Boolean))change({volumes:sounds.map((_,i)=>i===roomSound[prefs.room]?32:0)})
  }
  silence(!mute)
 }
 function room(k:number){
  background('');localStorage.removeItem(imageKey)
  change({room:k,volumes:sounds.map((_,i)=>i===roomSound[k]?32:0)})
 }
 function tab(k:number){
  if(run&&k<3&&(k===1&&run.planned!==90*minute||(k===2)!==(run.mode==='Stopwatch')))return focus.tell('Finish or reset the current timer first.')
  if(!run&&k===1){change({focus:90,short:15});select('Focus')}
  else if(k<3)select(k===2?'Stopwatch':null)
  choose(k)
 }
 function open(l:Link){
  try{unlock()}catch{/* silent timer */}
  pick(l);select('Focus');choose(0);window.scrollTo(0,0)
  void focus.send({type:'start',mode:'Focus',link:l},state.token)
 }
 useEffect(()=>{if(!run&&(!visible||section>=3))closeWindow(pipRef)},[run,visible,section])
 const timer=section<3
 const presetIndex=preset.findIndex(p=>p[1]===prefs.focus&&p[2]===prefs.short)
 return <>
 {focus.message&&<div className="toast" role="status"><Check/>{focus.message}</div>}
 {run&&(!visible||!timer)&&<Float pipRef={pipRef} focus={focus} open={()=>{choose(run.mode==='Stopwatch'?2:0);if(!visible)props.open(link)}}/>}
 {visible&&<div lang={prefs.language||'en'} className={'fw pw-world '+(quiet&&timer?'pw-zen':'')} style={appearance(prefs)}>
 <div className="fw-nav">{tabs.map((name,k)=>{const Icon=icons[k];return <button key={name} aria-pressed={section===k} onClick={()=>tab(k)}><Icon/>{t(name)}</button>})}</div>
 <div className="fw-line fw-status"><small>{goal.name} · {duration(target)} daily · {stats.todayCycles} Pomodoros</small>{props.together&&<button className="link" onClick={props.together}>Focus Together</button>}<small role="status">{focus.status}</small></div>
 {!focus.ready?<p>{focus.status}</p>:timer?<div className="fw-layout">
 <div className="fw-stack">
 <div ref={panel} className={'fw-scene '+(prefs.motion&&!prefs.lite?'fw-motion':'')}>
 <div className="fw-art" style={{backgroundImage:custom?'url('+custom+')':src(prefs.room),opacity:(prefs.opacity??100)/100,filter:'blur('+(prefs.blur??0)*.16+'px) brightness('+((prefs.brightness??70)/70*(prefs.daylight&&night?.68:1))+')'}}/>
 <Effects prefs={prefs}/>
 <div className="fw-roomname"><Mountain/>{custom?'My room':rooms[prefs.room]}</div>
 {mode!=='Stopwatch'?<div className="fw-phases">{modes.slice(0,3).map(m=><button key={m} disabled={!!run} aria-pressed={mode===m} onClick={()=>select(m)}>{t(m)}{m==='Focus'?' · '+stats.todayCycles:''}</button>)}</div>:<b>Stopwatch</b>}
 {run&&<b className="pw-running">{run.title}</b>}
 <Clock focus={focus} mode={mode} link={link} panel={panel} pipRef={pipRef}/>
 {prefs.quotes!==false&&!quiet&&<small className="pw-quote">{t(['One small step is enough to begin.','Give this task your next few minutes.','Take a breath. Begin again.'][stats.todayCycles%3])}</small>}
 {run&&prefs.zen!==false&&isWork(run.mode)&&!!run.since&&<button className="pw-reveal" onClick={()=>reveal(quiet?run.id:'')}>{t(quiet?'Show controls':'Hide controls')}</button>}
 <div className="fw-foot"><button onClick={()=>play()}>{mute?<VolumeX/>:<Volume2/>}{t(mute?'Play ambience':'Mute mix')}</button><button onClick={()=>tab(4)}>{t('Change room')}</button></div>
 </div>
 <div className="pw-options"><button className="btn" aria-expanded={drawer} onClick={()=>show(!drawer)}><SlidersHorizontal/>{t('Sound Studio')}</button><AppearancePanel prefs={prefs} change={change}/></div>
 {drawer&&<Studio prefs={prefs} change={change} mute={mute} play={play}/>}
 <section className="panel"><div className="fw-line"><h2>{run?run.title:t('Study plan')}</h2>{mode!=='Stopwatch'&&<select aria-label="Presets" disabled={!!run} value={presetIndex} onChange={e=>{
 const k=Number(e.target.value);if(k<0)return tab(9)
 change({focus:preset[k][1],short:preset[k][2]});choose(k===3?1:0);select('Focus')
 }}>{preset.map(([name,f,b],k)=><option value={k} key={name}>{name} · {f}/{b}</option>)}<option value={-1}>Custom</option></select>}</div>
 {link.track===goal.id?<Picker prefs={prefs} plan={plan} value={link} onChange={pick} disabled={!!run}/>:<p>This timer belongs to {plan.goals.find(g=>g.id===link.track)?.name}. Finish or reset it before starting here.</p>}</section>
 </div>
 <div className="fw-stack">
 <section className="panel"><div className="fw-line"><h2>{t('Today’s focus')}</h2><button className="link" onClick={()=>tab(7)}>{t('Analytics')}</button></div><Grid values={{Pomodoros:stats.todayCycles,'Study time':duration(stats.today)}}/><Meter name={t('Daily goal')} value={stats.today} max={target}/></section>
 <details className="pw-drawer" open><summary>{t('Focus Tasks')}</summary><Tasks {...props} open={open} link={link} small/><button className="link" onClick={()=>tab(3)}>{t('Manage focus tasks')}</button></details>
 <History {...props} small/></div>
 </div>:section===3?<Tasks {...props} link={selection} open={open}/>:section===4?<section className="panel"><h2>Focus Rooms</h2><p>Choosing a room loads its matching sound mix. Audio stays muted until you play it.</p>
 <AppearancePanel prefs={prefs} change={change}/>
 {custom&&<button className="btn" onClick={()=>{background('');localStorage.removeItem(imageKey)}}>Remove my photo</button>}
 <div className="fw-rooms">{rooms.map((name,k)=>({name,k,star:prefs.favouriteRooms?.includes(k)})).sort((a,b)=>Number(!!b.star)-Number(!!a.star)).map(({name,k,star})=><div key={name}><button aria-pressed={prefs.room===k&&!custom} style={{backgroundImage:src(k)}} onClick={()=>{room(k);choose(0)}}><b>{name}</b></button><button className="pw-star" aria-pressed={!!star} aria-label={'Favourite '+name} onClick={()=>change({favouriteRooms:star?prefs.favouriteRooms?.filter(i=>i!==k):[...prefs.favouriteRooms||[],k]})}>{star?'★':'☆'}</button></div>)}</div>
 <label>Use your own background on this device (JPEG, WebP or PNG, up to 1 MB)<input type="file" accept="image/png,image/webp,image/jpeg" onChange={e=>{
 const file=e.target.files?.[0];if(!file)return
 if(file.size>1000000||!['image/jpeg','image/png','image/webp'].includes(file.type))return focus.tell('Choose a supported image up to 1 MB.')
 const reader=new FileReader();reader.onload=()=>{try{localStorage.setItem(imageKey,String(reader.result));background(String(reader.result));choose(0)}catch{focus.tell('Storage full. Try a smaller image.')}};reader.readAsDataURL(file)
 }}/></label></section>:section===5?<Studio prefs={prefs} change={change} mute={mute} play={play}/>:section===6?<Challenges {...props}/>:section===7?<Analytics {...props}/>:section===8?<History {...props}/>:<><Options focus={focus}/><Backup key={goal.id} {...props}/></>}
 </div>}
 <Diagnostics owner={focus.owner} visible={visible&&section===9}/>
 <Media focus={focus} visible={visible&&section===5} paused={mutedBreak}/>
 </>
}
