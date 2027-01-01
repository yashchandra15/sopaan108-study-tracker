'use client'
import {useCallback,useEffect,useRef,useState} from 'react'
import {browserClient} from '../../lib/supabase/client'
import {apply,deadline,elapsed,initial,type Snapshot,type Command,type Event} from './core'
import {type UniversalPlan} from '../model'
import {chime} from './audio'

type Local={base:Snapshot,pending:Event[],warning?:string}
const fresh=():Local=>({base:initial(),pending:[]})
export const storageKey=(owner:string)=>'s108.focus.'+owner
export function replay(local:Local,plan:UniversalPlan){
 let value=local.base
 for(const event of local.pending)value=apply(value,event,plan)
 return value
}
function read(key:string):Local{return JSON.parse(localStorage.getItem(key)||'null')||fresh()}
function exclusive<T>(key:string,fn:()=>T){
 return navigator.locks?navigator.locks.request(key,fn):Promise.resolve(fn())
}
export const queuedPlan=(owner:string)=>'s108.plan.queue.'+owner
export const guest='guest'
export function useFocus(owner:string,plan:UniversalPlan,preset?:number){
 const key=storageKey(owner)
 const [data,set]=useState(initial),[confirmed,verify]=useState<Snapshot>(initial)
 const [ready,loaded]=useState(false),[status,report]=useState('Loading focus history…'),[message,tell]=useState('')
 const current=useRef(plan),trigger=useRef(()=>{})
 useEffect(()=>{current.current=plan},[plan])
 const display=useCallback((local:Local)=>{
  try{set(replay(local,current.current))}
  catch{set(local.base);verify(local.base);loaded(true);report('Checking queued changes against your current plan…');return}
  verify(local.base);loaded(true)
  report(owner===guest?'Guest · saved on this device':local.warning||(local.pending.length?'Saved on device · syncing…':'Synced'))
 },[owner])
 const persist=useCallback((local:Local)=>{
  const next=replay(local,current.current)
  localStorage.setItem(key,JSON.stringify(local))
  try{
   const r=next.state.run
   if(owner!==guest)localStorage.setItem('s108.clock',JSON.stringify(r?{until:r.since?deadline(r):0,paused:!r.since,watch:!r.planned,elapsed:elapsed(r,Date.now()),saved:Date.now()}:null))
  }catch{/* optional offline clock */}
  display(local)
 },[key,display,owner])
 const send=useCallback(async(command:Command,expected?:string)=>{
  try{
   await exclusive(key,()=>{
    const local=read(key),view=replay(local,current.current)
    if(expected!==undefined&&view.state.token!==expected)return
    const e={command,expected:view.state.token,id:crypto.randomUUID(),at:Date.now()}
    const next=apply(view,e,current.current)
    const tail=local.pending.at(-1)
    if(local.pending.length>1&&command.type==='settings'&&tail?.command.type==='settings'&&Object.keys(command.patch).join()==='volumes'&&Object.keys(tail.command.patch).join()==='volumes')local.pending.pop()
    if(owner===guest)local.base=next
    else local.pending.push(e)
    delete local.warning;persist(local)
    if(command.type==='control'&&view.state.run?.since&&e.at>=deadline(view.state.run)){
     const label=view.state.run.mode+' complete · '+next.state.phase+' next'
     tell(label)
     if(view.state.prefs.bell)chime(view.state.prefs)
     if(view.state.prefs.notify&&(view.state.run.mode==='Focus'||view.state.prefs.breakReminder!==false)&&'Notification' in window&&Notification.permission==='granted'){
      try{new Notification('Sopaan108',{body:label})}catch{void navigator.serviceWorker?.ready.then(w=>w.showNotification('Sopaan108',{body:label}))}
     }
    }
   })
   trigger.current()
  }catch(error){tell(error instanceof Error?error.message:'Storage unavailable. Check your browser settings.')}
 },[key,persist,owner])
 useEffect(()=>{
  if('serviceWorker' in navigator&&process.env.NODE_ENV==='production')void navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(w=>{
   if(owner===guest)w.active?.postMessage('cache-guest')
  }).catch(()=>{})
  if(owner===guest){
   const refresh=()=>display(read(key))
   const changed=(e:StorageEvent)=>{if(e.key===key)refresh()}
   const timer=setTimeout(()=>{try{
    const local=read(key)
    if(preset&&!local.base.state.run){local.base.state.prefs.focus=preset;local.base.state.phase='Focus';persist(local)}
    else refresh()
   }catch{report('Guest storage unavailable. Allow site storage and reload.')}},0)
   window.addEventListener('storage',changed)
   return ()=>{clearTimeout(timer);window.removeEventListener('storage',changed)}
  }
  let alive=true,busy=false,again=false
  const abort=new AbortController()
  async function sync(){
   if(busy){again=true;return}
   busy=true
   try{
    while(alive){
     again=false
     const local=read(key),event=local.pending[0]
     if(!navigator.onLine){report('Offline · saved on this device');break}
     if(localStorage.getItem(queuedPlan(owner))){report('Waiting for offline tasks to sync');break}
     const signal=AbortSignal.any([abort.signal,AbortSignal.timeout(15000)])
     const revision=local.base.revision
     let refresh=!event,accepted=false,rejected=false
     if(event){
      const res=await fetch('/api/focus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner,revision,event}),signal})
      if(res.status===401||res.status===403)throw Error('Sign in to sync this account.')
      rejected=[400,422].includes(res.status)
      if(!res.ok&&!rejected&&res.status!==409)throw Error('Saved locally · server unavailable, retrying')
      accepted=res.ok
      refresh=!accepted||(await res.json())==='duplicate'
     }
     let remote:Snapshot|undefined
     if(refresh){
      const res=await fetch('/api/focus?owner='+owner+'&since='+(event?-1:revision),{cache:'no-store',signal})
      if(res.status===204){if(alive)display(read(key));break}
      if(!res.ok)throw Error(res.status===401||res.status===403?'Sign in again to sync.':'Server unavailable · retrying')
      remote=await res.json()
     }
     if(!alive)break
     await exclusive(key,()=>{
      const latest=read(key)
      if(!alive||latest.base.revision!==revision||event&&event.id!==latest.pending[0]?.id)return
      if(remote)latest.base=remote
      else if(accepted){
       // Refresh if the planner changed while the event was in flight.
       try{latest.base=apply(latest.base,event,current.current)}catch{return}
      }
      if(accepted||rejected)latest.pending.shift()
      if(rejected)latest.warning='A conflicting change was rejected. Review session history.'
      let rebased=latest.base
      latest.pending=latest.pending.filter(e=>{
       try{rebased=apply(rebased,e,current.current);return true}
       catch{latest.warning='Another device changed this timer. Conflicting actions were skipped.';return false}
      })
      persist(latest)
     })
     if(!read(key).pending.length)break
    }
   }catch(error){if(alive)report(error instanceof Error&&error.name==='Error'?error.message:'Offline or unavailable · retrying')}
   finally{busy=false;if(alive&&again)void sync()}
  }
  trigger.current=sync
  const changed=(e:StorageEvent)=>{if(e.key===key&&e.newValue)display(read(key))}
  const visible=()=>{if(!document.hidden)void sync()}
  window.addEventListener('storage',changed);window.addEventListener('online',sync);window.addEventListener('offline',sync)
  document.addEventListener('visibilitychange',visible)
  const poll=setInterval(visible,30000)
  Promise.resolve().then(()=>{if(alive){display(read(key));void sync()}}).catch(()=>report('Browser storage unavailable'))
  const db=browserClient()
  const channel=db.channel('focus-'+owner).on('postgres_changes',{event:'*',schema:'public',table:'focus_state',filter:'owner=eq.'+owner},visible).subscribe()
  window.addEventListener('s108-plan-synced',sync)
  return ()=>{alive=false;abort.abort();window.removeEventListener("s108-plan-synced",sync);clearInterval(poll);window.removeEventListener('storage',changed);window.removeEventListener('online',sync);window.removeEventListener('offline',sync);document.removeEventListener('visibilitychange',visible);void db.removeChannel(channel)}
 },[owner,key,display,persist,preset])
 const {run,token}=data.state
 useEffect(()=>{
  if(!run?.since)return
  const tick=()=>{if(Date.now()>=deadline(run))void send({type:'control',action:'expire'},token)}
  let worker:Worker|undefined
  try{worker=new Worker('/focus/tick.js');worker.onmessage=tick}catch{/* interval fallback */}
  const interval=setInterval(tick,worker?5000:500)
  document.addEventListener('visibilitychange',tick);tick()
  return ()=>{worker?.terminate();clearInterval(interval);document.removeEventListener('visibilitychange',tick)}
 },[run,token,send])
 useEffect(()=>{if(message){const id=setTimeout(()=>tell(''),5000);return ()=>clearTimeout(id)}},[message])
 return {data,confirmed,ready,status,message,tell,send,owner}
}
export type Focus=ReturnType<typeof useFocus>
