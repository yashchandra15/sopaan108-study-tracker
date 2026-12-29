import Link from 'next/link'
import type {ReactNode} from 'react'
import {ThemeToggle} from './appearance'
export function AuthShell({children}:{children:ReactNode}){
 return <main className="auth-page"><div className="auth-theme"><ThemeToggle/></div>
 <section className="panel auth-panel"><div className="auth-mark"><img src="/sopaan108.webp" alt="Sopaan108 · Every Step Counts" width="1842" height="854"/></div>
 <div className="auth-content">{children}</div></section></main>
}
export function SetupMessage(){
 return <AuthShell><h1>Connect your study planner</h1>
 <p>This deployment needs a Supabase project before you can sign in. Follow the setup instructions in the repository README.</p>
 <a className="btn primary" href="https://github.com/yashchandra15/sopaan108-study-tracker#setup">Setup guide</a></AuthShell>
}
export function DataMessage(){
 return <AuthShell><h1>Couldn’t load your plan</h1>
 <p>Please try again. If this is a fresh deployment, run the Supabase migration in the SQL Editor.</p>
 <Link className="btn primary" href="/">Try again</Link><a className="link" href="/login?account=1">Switch account</a></AuthShell>
}
