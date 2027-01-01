'use client'
import Link from 'next/link'
import {useRef,useState,type FormEvent} from 'react'
import {browserClient} from '../../lib/supabase/client'
import {Mail,ArrowRight,LogOut} from 'lucide-react'
import {PasswordInput} from '../password-input'
import {authMessage} from '../auth-errors'

type Mode='login'|'signup'|'forgot'
export function AuthForm({callbackError,signedIn=false,initialMode='login',statusMessage=''}:{callbackError:boolean,signedIn?:boolean,initialMode?:Mode,statusMessage?:string}){
 const [mode,setMode]=useState<Mode>(initialMode),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('')
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(statusMessage),[error,setError]=useState(callbackError?'This sign-in link could not be completed. Please request a new link or sign in again.':'')
 const lock=useRef(false)
 function change(mode:Mode){if(lock.current)return;setMode(mode);setMessage('');setError('');setPassword('')}
 function begin(){if(lock.current)return false;lock.current=true;setError('');setMessage('');setBusy(true);return true}
 function finish(){lock.current=false;setBusy(false)}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(!begin())return
  let navigating=false
  try{
   const auth=browserClient().auth
   const callback=window.location.origin+'/auth/callback'
   if(mode==='forgot'){
    const {error}=await auth.resetPasswordForEmail(email.trim(),{redirectTo:callback+'?next=/reset-password'})
    if(error)throw error
    setMessage('If an account exists for this email, check your inbox (including spam) for the latest reset email. Open its link in the same browser or enter its verification code below.')
   }else if(mode==='signup'){
    if(password.length<8){setError('Use a password with at least 8 characters.');return}
    const {data,error}=await auth.signUp({email:email.trim(),password,options:{emailRedirectTo:callback,data:{full_name:name.trim()}}})
    if(error)throw error
    if(data.session){navigating=true;window.location.replace('/');return}
    // Supabase may deliberately return an obfuscated user for duplicate emails.
    setMessage('If this is a new account, check your email for a confirmation link. If the email is already registered, sign in or reset your password.')
   }else{
    const {error}=await auth.signInWithPassword({email:email.trim(),password})
    if(error)throw error
    navigating=true;window.location.replace('/');return
   }
  }catch(e){setError(authMessage(e,mode))}
  finally{if(!navigating)finish()}
 }
 async function google(){
  if(!begin())return
  try{
   const {data,error}=await browserClient().auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/auth/callback',skipBrowserRedirect:true}})
   if(error||!data.url)throw error||Error()
   window.location.assign(data.url)
  }catch(e){setError(authMessage(e,'google'));finish()}
 }
 if(signedIn)return <><h1>You&apos;re signed in</h1>{statusMessage&&<p role="status" className="auth-message">{statusMessage}</p>}<Link className="btn primary" href="/">Open dashboard</Link><SignOut/><a className="link auth-privacy" href="/privacy">Privacy notice</a></>
 return <>
 <div className="auth-heading"><h1>{mode==='login'?'Sign in to Sopaan108':mode==='signup'?'Create your account':'Reset password'}</h1><p>{mode==='login'?'Sign in to continue your preparation.':mode==='signup'?'Create an account to keep your study progress synced.':'We’ll send a password reset email.'}</p></div>
 {mode!=='forgot'&&<>
 <button type="button" className="btn auth-google" disabled={busy} onClick={google}><span aria-hidden="true" className="google-letter">G</span>{busy?'Please wait…':'Continue with Google'}</button>
 <div className="auth-or"><span>or use email</span></div></>}
 <form className="auth-form" onSubmit={submit} aria-busy={busy}>
 <fieldset className="auth-fields" disabled={busy}>
 {mode==='signup'&&<label>Name<input value={name} autoComplete="name" onChange={e=>setName(e.target.value)} required maxLength={45}/></label>}
 <label>Email<input type="email" value={email} autoComplete="email" onChange={e=>setEmail(e.target.value)} required maxLength={254} placeholder="you@example.com"/></label>
 {mode!=='forgot'&&<PasswordInput key={mode} label="Password" autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={setPassword} minLength={mode==='signup'?8:undefined} disabled={busy}/>}
 {mode==='signup'&&<small className="muted">Use at least 8 characters.</small>}
 {mode==='login'&&<button type="button" className="link" disabled={busy} onClick={()=>change('forgot')}>Forgot password?</button>}
 {error&&<p className="auth-error" role="alert">{error}</p>}
 {message&&<p className="auth-message" role="status">{message}</p>}
 <button disabled={busy} className="btn primary" type="submit">{busy?'Please wait…':mode==='login'?'Sign in':mode==='signup'?'Create account':'Send reset link'}{mode==='forgot'?<Mail/>:<ArrowRight/>}</button>
 </fieldset>
 </form>
 {mode==='forgot'&&<a className="btn auth-secondary" href="/reset-password/code">Enter email verification code</a>}
 <Link className="link auth-privacy" href="/timer" prefetch={false}>Try the guest timer</Link>
 <a className="link auth-privacy" href="/privacy">Privacy notice</a>
 <div className="auth-switch">{mode==='login'?<>New to Sopaan108? <button type="button" className="btn auth-secondary" disabled={busy} onClick={()=>change('signup')}>Create account</button></>:<button type="button" className="link" disabled={busy} onClick={()=>change('login')}>Back to sign in</button>}</div>
 </>
}
export function SignOut({disabled=false}:{disabled?:boolean}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 async function signout(){
  if(busy)return
  setBusy(true);setError('')
  try{
   const {error}=await browserClient().auth.signOut({scope:'local'})
   if(error)throw error
   localStorage.removeItem('s108.clock');window.location.replace('/login')
  }catch{setError('Could not sign out. Please try again.');setBusy(false)}
 }
 return <div className="sign-out"><button type="button" className="btn" disabled={disabled||busy} onClick={signout}><LogOut/>{busy?'Signing out…':'Sign out'}</button>{error&&<p role="alert" className="auth-error">{error}</p>}</div>
}
