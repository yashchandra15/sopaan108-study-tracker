'use client'
import {useState,type FormEvent} from 'react'
import {browserClient} from '../../lib/supabase/client'
export default function ResetForm(){
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setError('')
  if(password!==confirm)return setError('Passwords do not match.')
  setBusy(true)
  try{
   const {error}=await browserClient().auth.updateUser({password})
   if(error)throw error
   window.location.replace('/')
  }catch(e){setError(e instanceof Error?e.message:'Could not reset password.');setBusy(false)}
 }
 return <><h1>Choose a new password</h1><form className="auth-form" onSubmit={submit}>
 <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
 <label>Confirm password<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
 {error&&<p role="alert" className="auth-error">{error}</p>}
 <button type="submit" className="btn primary" disabled={busy}>{busy?'Saving…':'Save password'}</button>
 </form></>
}
