import {cookies} from 'next/headers'
import {authenticatedClient} from '../../lib/supabase/server'
import {recoveryCookie} from '../../lib/supabase/recovery'
import {AuthShell} from '../auth-ui'
import ResetForm from './reset-form'
export const dynamic='force-dynamic'
export default async function ResetPassword({searchParams}:{searchParams:Promise<{error?:string}>}){
 const params=await searchParams
 const {user}=await authenticatedClient()
 const store=await cookies()
 if(params.error||!user||store.get(recoveryCookie)?.value!==user.id)return <AuthShell><h1>Reset link expired</h1><p role="alert">This password reset link is expired, invalid or already used. Request a new link to continue.</p><a className="btn primary" href="/login?mode=forgot">Request a new link</a><a className="link" href="/reset-password/code">Enter email verification code</a><a className="link" href="/login?account=1">Back to sign in</a></AuthShell>
 return <AuthShell><ResetForm/></AuthShell>
}
