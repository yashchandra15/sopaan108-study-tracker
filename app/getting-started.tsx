'use client'
import {CheckCircle2,Circle,X} from 'lucide-react'
import {duration} from './model'

type Props={dailyHours:number,finished:boolean,invited:boolean,edit:()=>void,start:()=>void,invite:()=>void,dismiss:()=>void}
export function GettingStarted({dailyHours,finished,invited,edit,start,invite,dismiss}:Props){
 const steps=[
  {label:'Set a daily goal',done:dailyHours>0,action:edit,hint:dailyHours>0?duration(dailyHours*60)+' · Edit':'Manage goals'},
  {label:'Finish one Pomodoro',done:finished,action:start,hint:finished?'Completed':'Open timer'},
  {label:'Invite a buddy',done:invited,action:invite,hint:invited?'Invitation sent':'Find study buddies'}
 ]
 const count=steps.filter(s=>s.done).length
 if(count===steps.length)return null
 return <section className="panel start-list" aria-label="Getting started">
  <div className="between"><h2>Getting started · {count} of {steps.length}</h2>
   <button className="icon" onClick={dismiss} aria-label="Dismiss getting started checklist"><X/></button></div>
  <div>{steps.map(({label,done,action,hint})=><button key={label} onClick={action}>
   {done?<CheckCircle2 aria-label="Done"/>:<Circle aria-label="To do"/>}
   <span>{label}<small>{hint}</small></span>
  </button>)}</div>
 </section>
}
