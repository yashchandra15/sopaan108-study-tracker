import {AuthShell} from '../../auth-ui'
import {validRecoveryToken} from '../../../lib/supabase/recovery'
import ResetForm from '../reset-form'
export const dynamic='force-dynamic'
export const metadata={robots:{index:false,follow:false},referrer:'no-referrer' as const}
export default async function ConfirmRecovery({searchParams}:{searchParams:Promise<{token_hash?:string}>}){
 const {token_hash}=await searchParams
 if(!validRecoveryToken(token_hash))return <AuthShell><h1>Invalid reset link</h1><p role="alert">Request a new password reset email to continue.</p><a className="btn primary" href="/login?mode=forgot">Request a new email</a><a className="link" href="/reset-password/code">Enter email verification code</a></AuthShell>
 // Link scanners can GET this page without consuming the proof. Verification
 // and update happen together only when the user submits their new password.
 return <AuthShell><ResetForm tokenHash={token_hash}/></AuthShell>
}
