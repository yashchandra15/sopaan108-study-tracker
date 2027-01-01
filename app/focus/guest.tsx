'use client'
import {useEffect,useState} from 'react'
import {createUniversalPlan,normalizePlan,planner,stamp,type Item,type UniversalPlan} from '../model'
import {emptyLink,projection} from './core'
import World from './world'
import {guest,useFocus} from './sync'
import {LabelTools,nextOccurrence} from './labels'
export const guestPlanKey='s108.plan.guest'
function startPlan(){
 return createUniversalPlan('2027-01-01',[{name:'Personal focus',kind:'custom',targetDate:'2099-12-31',dailyHours:2,subjects:[]}],'Guest')
}
export default function Guest({preset,watch=false}:{preset?:number,watch?:boolean}){
 const [raw,setPlan]=useState(startPlan),[today,day]=useState(''),[edit,show]=useState<Item|null>(null)
 const focus=useFocus(guest,raw,preset)
 useEffect(()=>{
  function load(){
   day(stamp())
   try{
    const saved=planner.safeParse(JSON.parse(localStorage.getItem(guestPlanKey)||'null'))
    if(saved.success)setPlan(normalizePlan(saved.data,stamp()))
   }catch{/* timer storage status is reported by useFocus */}
  }
  const changed=(e:StorageEvent)=>{if(e.key===guestPlanKey)load()}
  const init=setTimeout(load,0),id=setInterval(()=>day(stamp()),20000)
  window.addEventListener('storage',changed)
  return ()=>{clearTimeout(init);clearInterval(id);window.removeEventListener('storage',changed)}
 },[])
 function savePlan(value:UniversalPlan,message:string,after?:()=>void){
  const parsed=planner.safeParse({...value,items:value.items.filter(i=>!i.id.startsWith('focus:'))})
  if(!parsed.success)return focus.tell('Check the task fields and try again.')
  try{
   const next=normalizePlan(parsed.data,today)
   localStorage.setItem(guestPlanKey,JSON.stringify(next));setPlan(next);show(null);focus.tell(message);after?.()
  }catch{focus.tell('Your device could not save the changes.')}
 }
 function store(i:Item,msg='Task saved'){
  const old=raw.items.find(x=>x.id===i.id)
  const next=old?raw.items.map(x=>x.id===i.id?i:x):[...raw.items,i]
  const repeat=!old?.done?nextOccurrence(i,today,crypto.randomUUID()):null
  if(repeat)next.push(repeat)
  savePlan({...raw,items:next},msg)
 }
 if(!today)return <p role="status">Opening timer…</p>
 const plan={...raw,items:[...raw.items,...projection(focus.data.rows,today)]}
 return <>
 {edit&&<form className="panel fw fw-stack" onSubmit={e=>{e.preventDefault();store(edit)}}>
 <label>Task<input required value={edit.title} maxLength={140} onChange={e=>show({...edit,title:e.target.value})}/></label>
 <div className="fw-pair"><label>Planned day<input type="date" value={edit.date} onChange={e=>show({...edit,date:e.target.value})}/></label>
 <label>Time (IST)<input type="time" value={edit.time} onChange={e=>show({...edit,time:e.target.value})}/></label></div>
 <label>Subject<input value={edit.group} maxLength={85} onChange={e=>show({...edit,group:e.target.value})}/></label>
 <label>Deadline<input type="date" value={edit.deadline} onChange={e=>show({...edit,deadline:e.target.value})}/></label>
 <label>Notes<textarea value={edit.notes} maxLength={5000} onChange={e=>show({...edit,notes:e.target.value})}/></label>
 <LabelTools item={edit} items={raw.items} patch={patch=>show({...edit,...patch})}/>
 <div className="fw-line"><button className="btn primary">Save changes</button><button type="button" onClick={()=>show(null)}>Cancel</button><button type="button" onClick={()=>{if(confirm('Remove this task?'))savePlan({...raw,items:raw.items.filter(i=>i.id!==edit.id)},'Task removed')}}>Delete task</button></div></form>}
 <World visible={!edit} plan={plan} today={today} focus={focus} saving={false} show={i=>{show(i);window.scrollTo(0,0)}} store={store} toggle={i=>store({...i,done:i.done?'':today})} savePlan={savePlan} open={()=>show(null)} destination={{link:emptyLink(raw.activeGoalId),tab:watch?2:0}}/>
 </>
}
