'use client'
import {useState,useEffect} from 'react'
import {Timer,Radio} from 'lucide-react'
import {emptyLink,minute} from '../focus/core'
import {RoomBackdrop,RoomPicker,usePhoto} from '../focus/gallery'
import {unlock} from '../focus/audio'
import type {Focus} from '../focus/sync'
import {Identity,time,when} from './common'
import type {Context} from './model'

export default function Live({ctx,focus,offset,open}:{ctx:Context,focus:Focus,offset:number,open:()=>void}){
 const {data,circle,change,go}=ctx
 const photo=usePhoto(focus)
 const [armed,arm]=useState(0),[clock,tick]=useState(data.now)
 const starts=circle?.starts||0,run=focus.data.state.run,goal=data.entry!.goal
 const send=focus.send,tell=focus.tell
 useEffect(()=>{
  function update(){tick(Date.now()+offset)}
  const t=setInterval(update,1000);return ()=>clearInterval(t)
 },[offset])
 useEffect(()=>{
  if(!armed||armed!==starts||run)return
  const t=setTimeout(()=>{
   arm(0)
   if(!navigator.onLine||Math.abs(Date.now()+offset-armed)>5000){tell('The synchronized start was missed. Start your own timer when ready.');return}
   void send({type:'start',mode:'Focus',link:emptyLink(goal),roomMinutes:25},focus.data.state.token)
  },Math.max(0,armed-Date.now()-offset))
  return ()=>clearTimeout(t)
 },[armed,starts,goal,send,offset,run,tell,focus.data.state.token])
 if(!circle||!data.room)return <section className="panel"><h2>Join a study room</h2><p>Every circle has a live room. Only members can see the room or join a round.</p><button className="btn primary" onClick={()=>go(14)}>Choose a Study Circle</button></section>
 const members=data.room.members.filter(m=>m.role!=='banned'),active=members.filter(m=>m.live&&!m.live.paused)
 const wait=Math.ceil((starts-clock)/1000),ongoing=starts+25*minute>clock&&wait<=0
 return <section className="panel"><div className="fw-line"><h2><Radio/> {circle.name}</h2><b>{active.length} focusing now</b></div>
 <div className="fw-values"><div><small>Online</small><strong>{members.filter(m=>m.online).length}</strong></div><div><small>Shared group time this week</small><strong>{time(data.board.weekly)}</strong></div><div><small>Your focus this week</small><strong>{time(data.board.mine?.week||0)}</strong></div></div>
 <p>Counts reflect shared status. A session is credited individually when your timer saves. You can pause or finish at any time. A timer cannot verify attention.</p>
 <div className="sc-tile sc-room">
 <RoomBackdrop prefs={focus.data.state.prefs} custom={photo.active}/>
 <div className="fw-line"><h2><Timer/> Synchronized 25-minute focus</h2><RoomPicker focus={focus} photo={photo}/></div>
 {wait>0?<><b>Starts in {wait}s · {when(starts)} IST</b><p>Stay on this screen until the timer starts. Joining a round is optional.</p>
 <button disabled={!!run||!focus.ready} className="btn primary" onClick={()=>{try{unlock()}catch{}arm(armed===starts?0:starts)}}>{armed===starts?'Cancel my start':'Join scheduled round'}</button></>:ongoing?<p>Round in progress · {time(starts+25*minute-clock)} remaining. A late start only counts your own time.</p>:
 <button disabled={ctx.busy||!!run} className="btn primary" onClick={()=>change({op:'schedule',circle:circle.id})}>Schedule a round in 30 seconds</button>}
 <small>Each person must choose Join before the start. The scheduled time alone earns no minutes.</small>
 <div className="fw-line"><button className="btn" onClick={open}>{run?'Open my timer':'Start independently in Pomodoro World'}</button><button className="link" onClick={()=>ctx.select(circle.id,18)}>Focus Challenges</button></div></div>
 <div className="sc-grid">{members.map(m=>{
 const r=m.live,n=r?.ms==null?0:Math.min(r.planned||86400000,r.ms+(r.paused?0:Math.max(0,clock-data.now)))
 return <div key={m.handle} className="sc-tile"><Identity person={m} online={m.online}/>
 {r?<><b className={r.paused?'':'sc-live'}>{r.paused?'Paused':r.mode==='Focus'?'Pomodoro':'Stopwatch'} {r.ms!==null&&time(n)}</b>
 {r.subject&&<p>{r.subject}</p>}{r.task&&<p>{r.task}</p>}</>:<small>{m.online?'Between sessions':'No shared live status'}</small>}</div>
 })}</div></section>
}
