'use client'
import {useState,type FormEvent} from 'react'
import {browserClient} from '../../lib/supabase/client'
import {Mail,ArrowRight,LogOut} from 'lucide-react'

type Mode='login'|'signup'|'forgot'
export function AuthForm({callbackError,signedIn=false}:{callbackError:boolean,signedIn?:boolean}){
 const [mode,setMode]=useState<Mode>('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('')
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(callbackError?'This sign-in link could not be completed. Please try again from the same browser.':'')
 function change(mode:Mode){setMode(mode);setMessage('');setError('')}
 function begin(){setError('');setMessage('');setBusy(true)}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();begin()
  try{
   const auth=browserClient().auth
   const callback=window.location.origin+'/auth/callback'
   if(mode==='forgot'){
    const {error}=await auth.resetPasswordForEmail(email.trim(),{redirectTo:callback+'?next=/reset-password'})
    if(error)throw error
    setMessage('If an account exists for this email, check your inbox for a password reset link.')
   }else if(mode==='signup'){
    const {data,error}=await auth.signUp({email:email.trim(),password,options:{emailRedirectTo:callback,data:{full_name:name.trim()}}})
    if(error)throw error
    if(data.session){window.location.replace('/');return}
    setMessage('Check your email for a confirmation link. Open it in this browser to finish signing up.')
   }else{
    const {error}=await auth.signInWithPassword({email:email.trim(),password})
    if(error)throw error
    window.location.replace('/');return
   }
  }catch(e){setError(e instanceof Error?e.message:'Unable to connect. Please try again.')}
  finally{setBusy(false)}
 }
 async function google(){
  begin()
  try{
   const {error}=await browserClient().auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/auth/callback'}})
   if(error)throw error
  }catch(e){setError(e instanceof Error?e.message:'Google sign-in failed. Please try email.');setBusy(false)}
 }
 if(signedIn)return <><h1>You're signed in</h1><a className="btn primary" href="/">Open dashboard</a><SignOut/></>
 return <>
 <div className="auth-heading"><h1>{mode==='login'?'Welcome back':mode==='signup'?'Start your journey':'Reset password'}</h1><p>{mode==='login'?'Sign in to continue your preparation.':mode==='signup'?'Create an account to keep your study progress synced.':'We’ll send a reset link to your email.'}</p></div>
 {mode!=='forgot'&&<>
 <button type="button" className="btn auth-google" disabled={busy} onClick={google}><span aria-hidden="true" className="google-letter">G</span>Continue with Google</button>
 <div className="auth-or"><span>or use email</span></div></>}
 <form className="auth-form" onSubmit={submit}>
 {mode==='signup'&&<label>Name<input value={name} autoComplete="name" onChange={e=>setName(e.target.value)} required maxLength={45}/></label>}
 <label>Email<input type="email" value={email} autoComplete="email" onChange={e=>setEmail(e.target.value)} required maxLength={254} placeholder="you@example.com"/></label>
 {mode!=='forgot'&&<label>Password<input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} required minLength={mode==='signup'?8:undefined}/></label>}
 {mode==='login'&&<button type="button" className="link" disabled={busy} onClick={()=>change('forgot')}>Forgot password?</button>}
 {error&&<p className="auth-error" role="alert">{error}</p>}
 {message&&<p className="auth-message" role="status">{message}</p>}
 <button disabled={busy} className="btn primary" type="submit">{busy?'Please wait…':mode==='login'?'Sign in':mode==='signup'?'Create account':'Send reset link'}{mode==='forgot'?<Mail/>:<ArrowRight/>}</button>
 </form>
 <div className="auth-switch">{mode==='login'?<>New to Sopaan108? <button className="link" disabled={busy} onClick={()=>change('signup')}>Create account</button></>:<button className="link" disabled={busy} onClick={()=>change('login')}>Back to sign in</button>}</div>
 </>
}
export function SignOut({disabled=false}:{disabled?:boolean}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 async function signout(){
  setBusy(true);setError('')
  try{
   const {error}=await browserClient().auth.signOut({scope:'local'})
   if(error)throw error
   window.location.replace('/login')
  }catch{setError('Could not sign out. Please try again.');setBusy(false)}
 }
 return <div className="sign-out"><button type="button" className="btn" disabled={disabled||busy} onClick={signout}><LogOut/>{busy?'Signing out…':'Sign out'}</button>{error&&<p role="alert" className="auth-error">{error}</p>}</div>
}
