'use client'
import {useEffect,useState} from 'react'
import {z} from 'zod'
import {blank,duration,entry,goalItems,planner,scheduled,selectedGoal,type UniversalPlan,type Item} from '../model'
import {initial,minute,pieces,preferences,rewards,total,type Session,type Snapshot} from './core'
import {embed,library,mediaKey,musicList} from './media'
import {guest,storageKey} from './sync'
import type {ReportProps} from './stats'
import type {Actions} from './records'
const time=z.number().int().min(946684800000).max(8640000000000000)
const session=z.object({
 id:z.string().uuid(),start:time,end:time,mode:z.enum(['Focus','Stopwatch']),
 title:z.string().min(1).max(140),task:z.string().max(100),topic:z.string().max(100),group:z.string().max(85),notes:z.string().max(2000),
 spans:z.array(z.tuple([time,time])).min(1).max(1001)
}).refine(s=>s.end<=Date.now()&&s.start<s.end&&total(s.spans)<=1440*minute&&s.spans.every(([a,b],i)=>a>=(i?s.spans[i-1][1]:s.start)&&a<b&&b<=s.end))
const backup=z.object({format:z.literal('s108-focus-1'),track:z.number().int().nonnegative(),name:z.string().min(1).max(60),
 items:z.array(entry).max(20000),rows:z.array(session).max(30000),prefs:preferences,links:musicList,order:z.array(z.string().max(100)).max(10000).default([])})
type Data=z.infer<typeof backup>
function bundle(plan:UniversalPlan,snapshot:Snapshot,owner:string,today:string){
 const {id,name,taskOrder}=selectedGoal(plan),{prefs,breaks}=snapshot.state
 const rows=snapshot.rows.filter(r=>r.track===id)
 const items=goalItems(plan).filter(i=>!i.id.startsWith('focus:')&&(scheduled(i)||i.kind==='Session'))
 return {format:'s108-focus-1',track:id,name,items,rows,order:taskOrder,links:library(owner),rewards:rewards(rows,today,plan.streakMinutes,plan.studyZone),
 breaks:Object.fromEntries(Object.entries(breaks||{}).filter(([k])=>k.startsWith(id+'|'))),
 prefs:{...prefs,targets:prefs.targets[id]?{[id]:prefs.targets[id]}:{},weeklyFreeze:prefs.weeklyFreeze?.filter(k=>k===id),challenges:prefs.challenges?.filter(c=>c.track===id)}}
}
export function preview(input:unknown,plan:UniversalPlan,rows:Session[],today:string){
 const data=backup.parse(input),track=plan.activeGoalId,added:Item[]=[]
 const ids=new Set(plan.items.map(i=>i.id)),known=new Set(rows.map(r=>r.id))
 const dates=z.string().date()
 let skipped=0
 for(const i of data.items){
  if(!i.id||i.track!==data.track||i.id.startsWith('focus:')||!scheduled(i)&&i.kind!=='Session'||i.done>today||i.done&&scheduled(i)&&i.date>today||
   [i.done,i.date,i.deadline].some(d=>d&&!dates.safeParse(d).success))throw Error('Invalid backup item')
  if(ids.has(i.id)){skipped++;continue}
  ids.add(i.id);added.push({...i,track})
 }
 const recorded=rows.slice().sort((a,b)=>a.start-b.start)
 let previous=0,index=0
 for(const s of data.rows.sort((a,b)=>a.start-b.start)){
  while(index<recorded.length&&recorded[index].end<=s.start)index++
  if(known.has(s.id)||s.start<previous||recorded[index]?.start<s.end){skipped++;continue}
  previous=s.end;known.add(s.id)
  for(const [d,ms] of pieces(s,plan.studyZone)){
   const id='import:'+s.id+':'+d
   if(ids.has(id)){skipped++;continue}
   if(d>today)throw Error('Future session')
   ids.add(id)
   added.push({...blank('Session',track,d,id),title:s.title,group:s.group,notes:s.notes,relatedTopicId:s.task||s.topic||undefined,done:d,minutes:0,actual:ms/minute})
  }
 }
 const newIds=new Set(added.map(i=>i.id))
 const goals=plan.goals.map(g=>g.id===track?{...g,taskOrder:[...new Set([...(g.taskOrder||[]),...data.order.filter(id=>newIds.has(id))])]}:g)
 const next={...plan,goals,items:[...plan.items.filter(i=>!i.id.startsWith('focus:')),...added]}
 planner.parse(next)
 return {data,next,skipped,count:added.length,minutes:added.reduce((n,i)=>n+(i.done?i.actual:0),0)}
}
function download(name:string,text:string){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:name.endsWith('.csv')?'text/csv':'application/json'}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function csv(items:Item[]){
 const escape=(s:unknown)=>'"'+String(s).replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"'
 return ['id,title,subject,kind,due,completed,labels,plannedMinutes,manualMinutes,notes',...items.map(i=>[i.id,i.title,i.group,i.kind,i.deadline,i.done,i.labels?.map(l=>l.name).join(' | ')||'',i.minutes,i.actual,i.notes].map(escape).join(','))].join('\r\n')
}
export function Backup({plan,focus,today,savePlan,saving}:ReportProps&Actions){
 const {owner,data,tell}=focus,goal=selectedGoal(plan),prefs=data.state.prefs
 const [pending,stage]=useState<ReturnType<typeof preview>>(),[restore,settings]=useState(false),[music,links]=useState(false)
 const build=()=>bundle(plan,data,owner,today)
 function inspect(input:unknown){
  const result=preview(input,plan,data.rows,today)
  stage(result);settings(false);links(false)
 }
 function readGuest(){
  try{
   const local=JSON.parse(localStorage.getItem(storageKey(guest))||'null')?.base||initial()
   const saved=JSON.parse(localStorage.getItem('s108.plan.guest')||'null')
   if(!saved&&!local.rows.length)return tell('No guest tasks or sessions on this device.')
   inspect({format:'s108-focus-1',name:'Local guest',track:4,items:saved?.items||[],order:saved?.goals?.[0]?.taskOrder,rows:local.rows,prefs:local.state.prefs,links:library(guest)})
  }catch{stage(undefined);tell('Unable to validate guest records.')}
 }
 function merge(){
  if(!pending||pending.next.activeGoalId!==goal.id)return
  try{
   const result=preview(pending.data,plan,data.rows,today),source=result.data
   if(result.count!==pending.count||result.minutes!==pending.minutes){stage(result);return tell('The plan changed. Check the updated preview.')}
   const seen=new Set<string>()
   const merged=music?musicList.parse([...library(owner),...source.links].filter(l=>{
    const key=embed(l.url)!.src
    if(seen.has(key))return false
    seen.add(key);return true
   })):null
   const patch=restore?restoreSettings(source,prefs,goal.id):null
   function finish(){
    stage(undefined)
    if(patch)void focus.send({type:'settings',patch})
    if(merged)try{localStorage.setItem(mediaKey(owner),JSON.stringify(merged));window.dispatchEvent(new Event('s108-library'))}catch{tell('Could not save the music links on this device.')}
   }
   if(result.count)savePlan(result.next,'Imported study records',finish)
   else finish()
  }catch{tell('Cannot merge these records. Check the file, challenge and music limits.')}
 }
 return <section className="panel pw-data"><h2>Your data · {goal.name}</h2>
 <p>Back up tasks, labels, sessions, timer settings, challenges, rewards and local music links for this goal. The file may include private notes. Photos and player permissions stay on this device.</p>
 <div className="fw-line"><button className="btn" onClick={()=>download('Sopaan108-focus-backup.json',JSON.stringify(build()))}>Export JSON backup</button>
 <button className="btn" onClick={()=>download('Sopaan108-tasks.csv',csv(build().items.filter(scheduled)))}>Tasks CSV</button>
 {owner!==guest&&<button className="btn" onClick={readGuest}>Preview guest import</button>}</div>
 <label>Preview a JSON backup<input type="file" accept=".json,application/json" onChange={async e=>{
  const f=e.target.files?.[0];e.target.value='';stage(undefined)
  if(!f)return
  if(f.size>16000000)return tell('Choose a backup under 16 MB.')
  try{inspect(JSON.parse(await f.text()))}catch{tell('Invalid Sopaan108 focus backup. No changes made.')}
 }}/></label>
 {pending&&<div className="fw-stack"><b>Import {pending.data.name} into {goal.name}?</b>
 <p>{pending.count} new records · {duration(pending.minutes)} · {pending.skipped} duplicates or overlaps skipped. Existing tasks are preserved. Timer minutes become manual study logs. Verified history, breaks and rewards cannot be restored from a file.</p>
 <label className="fw-check"><input type="checkbox" checked={restore} onChange={e=>settings(e.target.checked)}/>Replace timer preferences and add missing challenges</label>
 <label className="fw-check"><input type="checkbox" checked={music} onChange={e=>links(e.target.checked)}/>Merge {pending.data.links.length} music links on this device</label>
 <div className="fw-line"><button className="btn primary" disabled={saving||!!data.state.run||!pending.count&&!restore&&!music} onClick={merge}>Confirm import</button><button className="btn" onClick={()=>stage(undefined)}>Cancel</button></div>
 {data.state.run&&<p>Finish the timer before importing.</p>}</div>}
 <div className="fw-line"><button className="link" onClick={()=>{if(confirm('Clear the saved music links and player permission on this device?')){
 localStorage.removeItem(mediaKey(owner));localStorage.removeItem('s108.consent.'+owner);window.dispatchEvent(new Event('s108-library'));tell('Music links cleared.')
 }}}>Clear music links</button>
 <button className="link" onClick={()=>{if(confirm('Remove all saved sound mixes?'))void focus.send({type:'settings',patch:{mixes:[]}})}}>Clear saved mixes</button></div>
 </section>
}
function restoreSettings(source:Data,prefs:Data['prefs'],track:number){
 const current=prefs.challenges||[],extra=(source.prefs.challenges||[]).filter(c=>c.track===source.track&&!current.some(x=>x.id===c.id))
 const weekly=(prefs.weeklyFreeze||[]).filter(t=>t!==track)
 if(source.prefs.weeklyFreeze?.includes(source.track))weekly.push(track)
 const target=source.prefs.targets[source.track]
 return preferences.parse({...source.prefs,notify:prefs.notify,weeklyFreeze:weekly,
 targets:target?{...prefs.targets,[track]:target}:prefs.targets,challenges:[...current,...extra.map(c=>({...c,track}))]})
}

const defaults={analytics:false,errors:false,visits:0,failures:0}
export function Diagnostics({owner,visible}:{owner:string,visible:boolean}){
 const key='s108.privacy.'+owner
 const [value,set]=useState(defaults)
 useEffect(()=>{
  function update(field?:'visits'|'failures'){
   try{
    const current={...defaults,...JSON.parse(localStorage.getItem(key)||'{}')}
    if(field&&current[field==='visits'?'analytics':'errors']){
     current[field]++;localStorage.setItem(key,JSON.stringify(current))
    }
    set(current)
   }catch{/* optional local statistics */}
  }
  const id=setTimeout(()=>update('visits'),0),error=()=>update('failures')
  window.addEventListener('error',error);window.addEventListener('unhandledrejection',error)
  return ()=>{clearTimeout(id);window.removeEventListener('error',error);window.removeEventListener('unhandledrejection',error)}
 },[key])
 if(!visible)return null
 return <section className="panel pw-data"><h2>Device privacy</h2><p>Optional counters stay in this browser. No usage or error reports are transmitted. Switching off a counter clears it.</p>
 {(['analytics','errors'] as const).map(k=>{
 const field=k==='analytics'?'visits':'failures'
 return <label key={k} className="fw-check"><input type="checkbox" checked={!!value[k]} onChange={e=>{
 const next={...value,[k]:e.target.checked,[field]:e.target.checked?value[field]:0}
 localStorage.setItem(key,JSON.stringify(next));set(next)
 }}/>{k==='analytics'?'Usage analytics · app opens':'Error reports · count only'} ({value[field]})</label>
 })}</section>
}
