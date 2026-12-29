'use client'
import {useRef,useState,type FormEvent} from 'react'
import {PasswordInput} from '../password-input'
export default function ResetForm(){
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[expired,setExpired]=useState(false)
 const lock=useRef(false)
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(lock.current||expired)return
  setError('')
  if(password!==confirm)return setError('Passwords do not match.')
  if(password.length<8)return setError('Use at least 8 characters.')
  lock.current=true;setBusy(true)
  let navigating=false
  try{
   const r=await fetch('/api/auth/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})})
   if(r.ok){navigating=true;window.location.replace('/login?reset=1');return}
   const result=await r.json().catch(()=>null)
   if(r.status===401)setExpired(true)
   setError(result?.message||'Could not update your password. Try again.')
  }catch{setError('Unable to connect. Check your internet connection and try again.')}
  finally{if(!navigating){lock.current=false;setBusy(false)}}
 }
 return <><h1>Choose a new password</h1><form className="auth-form" onSubmit={submit} aria-busy={busy}><fieldset className="auth-fields" disabled={busy||expired}>
 <PasswordInput label="New password" minLength={8} autoComplete="new-password" value={password} onChange={setPassword} disabled={busy||expired}/>
 <PasswordInput label="Confirm password" minLength={8} autoComplete="new-password" value={confirm} onChange={setConfirm} disabled={busy||expired}/>
 <small className="muted">Use at least 8 characters.</small>
 {error&&<p role="alert" className="auth-error">{error}</p>}
 <button type="submit" className="btn primary" disabled={busy||expired}>{busy?'Saving…':'Save password'}</button>
 </fieldset></form>{expired&&<a className="btn" href="/login?mode=forgot">Request a new link</a>}</>
}
