'use client'
import {useRef,useState,type FormEvent} from 'react'
import {GoalFields,readGoal} from '../goal-fields'
import {SignOut} from '../login/auth-form'

export function OnboardingForm(){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const lock=useRef(false)
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(lock.current)return
  const result=readGoal(new FormData(e.currentTarget))
  if(!result.success)return setError('Choose a goal, enter an exam name if needed, and select a valid date.')
  lock.current=true;setBusy(true);setError('')
  try{
   const r=await fetch('/api/planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(result.data)})
   if(r.status===401){window.location.replace('/login');return}
   if(!r.ok)throw Error()
   window.location.replace('/')
  }catch{setError('Could not save your plan. Check your connection and try again.');lock.current=false;setBusy(false)}
 }
 return <><div className="auth-heading"><h1>Plan your journey</h1><p>What are you preparing for?</p></div>
 <form className="auth-form" onSubmit={submit}><fieldset disabled={busy} className="auth-fields">
 <GoalFields date=""/>
 {error&&<p role="alert" className="auth-error">{error}</p>}
 <button type="submit" className="btn primary" disabled={busy}>{busy?'Creating your plan…':'Start my plan'}</button></fieldset></form>
 <SignOut disabled={busy}/></>
}
