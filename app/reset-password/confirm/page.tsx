import {AuthShell} from '../../auth-ui'
import {validRecoveryToken} from '../../../lib/supabase/recovery'
export const dynamic='force-dynamic'
export const metadata={robots:{index:false,follow:false},referrer:'no-referrer' as const}
export default async function ConfirmRecovery({searchParams}:{searchParams:Promise<{token_hash?:string}>}){
 const {token_hash}=await searchParams
 if(!validRecoveryToken(token_hash))return <AuthShell><h1>Invalid reset link</h1><p role="alert">Request a new password reset link to continue.</p><a className="btn primary" href="/login?mode=forgot">Request a new link</a></AuthShell>
 return <AuthShell>
  <h1>Reset your password</h1>
  <p>Continue to verify your one-time reset link and choose a new password.</p>
  <form className="auth-form" method="post" action="/auth/callback">
   <input type="hidden" name="token_hash" value={token_hash}/>
   <button className="btn primary" type="submit">Continue to reset password</button>
  </form>
  <a className="link" href="/login?mode=forgot">Request a new link</a>
 </AuthShell>
}
