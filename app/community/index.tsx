'use client'
import {useEffect,useRef,useState,useCallback} from 'react'
import {Users,Settings2,RefreshCw} from 'lucide-react'
import {browserClient} from '../../lib/supabase/client'
import type {PreparationGoal} from '../model'
import type {Focus} from '../focus/sync'
import {badges,defaults,type Snapshot,type Filters,type Context} from './model'
import {ProfileEditor} from './common'
import {Widget,Ranking,Overview,Challenges} from './board'
import {Buddies,Circles} from './circles'
import Live from './live'

type Props={markInvited?:(value:boolean)=>void,owner:string,goal:PreparationGoal,page:number,go:(n:number)=>void,focus:Focus,open:()=>void}
const inviteKey='s108.circle-invitation'
async function call<T>(owner:string,goal:number,payload:Record<string,unknown>):Promise<T>{
 const res=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner,goal,payload}),signal:AbortSignal.timeout(15000),cache:'no-store'})
 const result=await res.json()
 if(!res.ok)throw Error(typeof result==='string'?result:'Connection unavailable.')
 return result
}
const message=(e:unknown)=>e instanceof Error?e.message:'Community unavailable. Please retry.'
export default function Community({owner,goal,page,go,focus,open,markInvited}:Props){
 const [edit,editing]=useState(false),[busy,saving]=useState(false),[error,fail]=useState(''),[note,notify]=useState(''),[code,invite]=useState('')
 const [filters,set]=useState<Filters>(defaults),[chosen,pick]=useState(''),[search,find]=useState({page:0,q:''})
 const [result,show]=useState<{key:string,data:Snapshot,offset:number}>()
 const [version,reload]=useState(0),serial=useRef(0),awards=useRef<string[]|null>(null)
 const compact=page<13,previous=result?.data,entry=previous?.entry,pool=entry?.pool,track=goal.id
 const active=!!entry||!compact||page===0||page===2
 const scope=page===15?filters.scope:page===17?'friends':[14,16,18].includes(page)?'circle':'exam'
 const joined=previous?.circles?.filter(c=>c.role)||[]
 const circle=scope==='circle'?chosen||joined[0]?.id:undefined
 const query=page===search.page?search.q:''
 const key=JSON.stringify({op:'read',scope:scope==='circle'&&!circle?'exam':scope,period:page===15?filters.period:'week',metric:page===15?filters.metric:'time',circle,query,compact,checklist:page===0&&!!markInvited,overview:page===13})
 const data=key===result?.key?result.data:undefined
 const refresh=useCallback(()=>reload(v=>v+1),[])
 const revision=focus.confirmed.revision
 useEffect(()=>{
  if(!active)return
  let alive=true
  async function load(){
   const id=++serial.current,before=Date.now()
   try{
    const snapshot=await call<Snapshot>(owner,track,JSON.parse(key))
    if(!alive||id!==serial.current)return
    if(snapshot.invited!==undefined||snapshot.friends)markInvited?.(snapshot.invited??snapshot.friends.some(f=>f.accepted))
    show({data:snapshot,key,offset:snapshot.now-Math.round((before+Date.now())/2)})
    fail('')
    if(snapshot.board?.mine&&snapshot.profile?.alerts){
     const list=badges(snapshot.board.mine)
     if(awards.current){
      const fresh=list.filter(x=>!awards.current?.includes(x))
      if(fresh.length)notify('Achievement earned · '+fresh.join(' · '))
     }
     awards.current=list
    }
   }catch(e){
    if(!alive||id!==serial.current)return
    fail(message(e));show(undefined)
    if(message(e)==='Members only.'){pick('');set(defaults)}
   }
  }
  void load()
  const check=()=>{if(!document.hidden)void load()}
  const timer=setInterval(check,page===16?8000:compact?30000:20000)
  window.addEventListener('online',check);document.addEventListener('visibilitychange',check)
  return ()=>{alive=false;clearInterval(timer);window.removeEventListener('online',check);document.removeEventListener('visibilitychange',check)}
 },[owner,track,key,version,page,active,revision,compact,markInvited])
 useEffect(()=>{
  if(!pool)return
  const client=browserClient()
  let timer:ReturnType<typeof setTimeout>|undefined
  const channel=client.channel('sc-'+pool).on('postgres_changes',{event:'UPDATE',schema:'public',table:'sc_signal',filter:'id=eq.'+pool},()=>{
   if(document.hidden||timer)return
   timer=setTimeout(()=>{refresh();timer=undefined},450)
  }).subscribe()
  return ()=>{clearTimeout(timer);void client.removeChannel(channel)}
 },[pool,refresh])
 useEffect(()=>{
  const id=setTimeout(()=>{invite(sessionStorage.getItem(inviteKey)||'');editing(false);notify('')},0)
  return ()=>clearTimeout(id)
 },[page])
 useEffect(()=>{
  if(!note)return
  const id=setTimeout(()=>notify(''),6000);return ()=>clearTimeout(id)
 },[note])
 if(compact)return page===0||page===2?<div className="sc"><Widget data={data} go={go}/>{page===2&&<p className="sc-caption">Personal progress includes manual and imported logs. Rank Board hours use eligible timer records only.</p>}</div>:null
 function select(id:string,destination=14){
  pick(id)
  if(destination===15)set(f=>({...f,scope:'circle'}))
  if(page!==destination)go(destination)
 }
 async function change(payload:Record<string,unknown>){
  if(busy)return false
  saving(true);notify('')
  try{
   const reply=await call<{circle?:string}>(owner,track,payload)

   if(reply.circle)pick(reply.circle)
   if(['leave','hide'].includes(String(payload.op))&&circle===payload.circle)pick('')
   notify(payload.op==='report'?'Report received for review.':payload.op==='schedule'?'Scheduled. Choose Join to start with your circle.':'Saved.')
   refresh();return true
  }catch(e){notify(message(e));return false}
  finally{saving(false)}
 }
 const room=data?.circles?.find(c=>c.id===circle)
 const ctx:Context|undefined=data?.entry?{data,change,go,select,circle:room,busy}:undefined
 const searchProps={query,update:(q:string)=>find({q,page})}
 return <div className="fw sc fw-stack">
 <CommunityHeader overview={page===13} label={data?.label?.replaceAll('/',' · ').toUpperCase()||goal.name}
  profile={entry?()=>editing(!edit):undefined} refresh={refresh}/>
 {error&&<section role="alert" className="panel">{error}<button className="btn" onClick={refresh}>Retry</button></section>}
 {note&&<div className="toast" role="status">{note}</div>}
 {!data&&!error&&<p role="status">Loading your community…</p>}
 {data&&(!ctx||edit)&&<ProfileEditor data={data} goal={goal} change={change} close={()=>editing(false)} busy={busy}/>}
 {ctx&&!edit&&<>
 {scope==='circle'&&joined.length>0&&<div className="fw-line"><label>Active circle<select value={circle||''} onChange={e=>pick(e.target.value)}>{joined.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 {page!==14&&<button className="link" onClick={()=>go(14)}>Manage circles</button>}</div>}
 {!data!.entry?.ranked||!data!.profile?.share_hours?<p className="sc-info">Your Rank Board participation is off. To appear, enable rankings and study hours in Profile & privacy.</p>:null}
 {page===13?<Overview {...ctx}/>:page===14?<Circles ctx={ctx} code={code} clear={()=>{sessionStorage.removeItem(inviteKey);invite('')}} {...searchProps}/>:page===15?<Ranking ctx={ctx} filters={filters} filter={patch=>set({...filters,...patch})}/>:page===16?<Live key={circle} ctx={ctx} focus={focus} open={open} offset={result?.offset||0}/>:page===17?<Buddies ctx={ctx} {...searchProps}/>:<Challenges {...ctx} run={focus.data.state.run}/>}
 <p>Manual entries and imports stay in your personal Progress. Competitive totals exclude pauses, breaks, duplicate intervals and sessions without a timely server start. Rank Board counts up to 16 hours per IST day and requires 15 minutes for a study day. Extra time stays in personal progress. Rankings measure timer activity and do not prove attention. Rest when you need to.</p>
 </>}
 </div>
}

export function CommunityHeader({overview,label,profile,refresh}:{overview:boolean,label:string,profile?:()=>void,refresh:()=>void}){
 return <div className={overview?'sc-hero':'fw-line sc-toolbar'}>
  <div>{overview&&<><span className="sc-brand"><Users/>Sopaan Community</span><h2>Study Together. Stay Consistent. Rise Together.</h2></>}
   <p>{label} · IST</p>
  </div>
  <div className="sc-actions">
   {profile&&<button onClick={profile}><Settings2/>Profile & privacy</button>}
   <button aria-label="Refresh community" onClick={refresh}><RefreshCw/></button>
  </div>
 </div>
}
