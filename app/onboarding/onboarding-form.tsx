'use client'
import {useRef,useState,type FormEvent} from 'react'
import {GoalFields} from '../goal-fields'
import {newGoalDraft,universalOnboardingSchema,type GoalDraft} from '../model'
import {SignOut} from '../login/auth-form'
import {Plus,Trash2} from 'lucide-react'
export function OnboardingForm(){
 const [goals,setGoals]=useState<GoalDraft[]>(()=>[newGoalDraft('gate-cse')]),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const lock=useRef(false)
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return
  const result=universalOnboardingSchema.safeParse({goals})
  if(!result.success)return setError('Enter a valid name, target date and daily study target for every goal. Subjects must be unique.')
  lock.current=true;setBusy(true);setError('')
  try{
   const r=await fetch('/api/planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(result.data)})
   if(r.status===401){window.location.replace('/login');return}
   if(!r.ok)throw Error()
   window.location.replace('/')
  }catch{setError('Could not save your plan. Check your connection and try again.');lock.current=false;setBusy(false)}
 }
 return <><div className="auth-heading"><h1>Plan your journey</h1><p>Choose your goals and subjects. Your first goal opens by default; switch any time.</p></div>
 <form className="auth-form universal-onboarding" onSubmit={submit}><fieldset disabled={busy} className="auth-fields">
 {goals.map((g,index)=><section className="goal-editor" key={index}><div className="between"><h2>{index===0?'Primary goal':'Additional goal '+index}</h2>{index>0&&<button type="button" className="icon" aria-label={'Remove additional goal '+index} onClick={()=>setGoals(v=>v.filter((_,i)=>i!==index))}><Trash2/></button>}</div><GoalFields draft={g} change={next=>setGoals(v=>v.map((d,i)=>i===index?next:d))}/></section>)}
 <button type="button" className="btn auth-secondary" disabled={goals.length>=20} onClick={()=>setGoals(v=>[...v,newGoalDraft('custom')])}><Plus/> Add another goal</button>
 {error&&<p role="alert" className="auth-error">{error}</p>}
 <button type="submit" className="btn primary" disabled={busy}>{busy?'Creating your plan…':'Start my plan'}</button></fieldset></form>
 <SignOut disabled={busy}/></>
}
