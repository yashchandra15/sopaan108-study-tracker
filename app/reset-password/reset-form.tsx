'use client'
import {useRef,useState,type FormEvent} from 'react'
import {PasswordInput} from '../password-input'
export default function ResetForm({tokenHash,codeMode=false}:{tokenHash?:string,codeMode?:boolean}){
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[email,setEmail]=useState(''),[code,setCode]=useState('')
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[expired,setExpired]=useState(false),[verified,setVerified]=useState(!tokenHash&&!codeMode),[success,setSuccess]=useState(false)
 const lock=useRef(false)
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(lock.current||expired||success)return
  setError('')
  if(password!==confirm)return setError('Passwords do not match.')
  if(password.length<8)return setError('Use at least 8 characters.')
  lock.current=true;setBusy(true)
  try{
   const proof=verified?{}:codeMode?{email:email.trim(),code:code.trim()}:{tokenHash}
   const r=await fetch('/api/auth/password',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({password,...proof})})
   if(r.status===204){
    setPassword('');setConfirm('');setCode('');setSuccess(true)
    // Show success here first; a navigation or sign-in failure cannot turn
    // a completed password change into another recovery request.
    return
   }
   const result=await r.json().catch(()=>null)
   if(result?.verified){setVerified(true);setCode('')}
   if(r.status===401)setExpired(true)
   setError(result?.message||'Could not update your password. Try again.')
  }catch{setError('Unable to connect. Check your internet connection and try again.')}
  finally{lock.current=false;setBusy(false)}
 }
 if(success)return <><h1>Password updated</h1><p role="status" className="auth-message">Your new password is saved. Sign in with your new password.</p><a className="btn primary" href="/login?reset=1">Go to sign in</a></>
 return <><h1>{codeMode&&!verified?'Verify code and reset password':'Choose a new password'}</h1>
 {codeMode&&!verified&&<p>Enter the verification code from your latest password reset email and choose a new password.</p>}
 {tokenHash&&!verified&&<p>Set your new password to complete this one-time reset.</p>}
 <form className="auth-form" onSubmit={submit} aria-busy={busy}><fieldset className="auth-fields" disabled={busy||expired}>
 {codeMode&&!verified&&<><label>Email<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <label>Verification code<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required maxLength={10} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label></>}
 <PasswordInput label="New password" minLength={8} autoComplete="new-password" value={password} onChange={setPassword} disabled={busy||expired}/>
 <PasswordInput label="Confirm password" minLength={8} autoComplete="new-password" value={confirm} onChange={setConfirm} disabled={busy||expired}/>
 <small className="muted">Use at least 8 characters.</small>
 {error&&<p role="alert" className="auth-error">{error}</p>}
 <button type="submit" className="btn primary" disabled={busy||expired}>{busy?'Saving…':'Save password'}</button>
 </fieldset></form>
 {!codeMode&&<a className="link" href="/reset-password/code">Use email verification code instead</a>}
 <a className="link" href="/login?mode=forgot">Request a new email</a>
 </>
}
