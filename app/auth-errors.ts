type AuthAction='login'|'signup'|'forgot'|'google'|'reset'
export function authMessage(error:unknown,action:AuthAction){
 const e=error&&typeof error==='object'?error as {name?:string,code?:string,status?:number}:{}
 if(e.status===429||e.code==='over_request_rate_limit'||e.code==='over_email_send_rate_limit')return 'Too many attempts. Please wait a little and try again.'
 // A provider response is different from a connection failure. In particular,
 // Supabase returns a server error when its SMTP provider rejects a reset email.
 if(action==='forgot'&&((e.status??0)>=500||e.code==='unexpected_failure'||e.code==='email_address_not_authorized'))return 'The password reset email service is currently unavailable. Please try again later or contact support.'
 if(e.name==='AuthRetryableFetchError'||e.name==='TypeError'||e.status===0||(e.status??0)>=500)return 'Unable to connect. Check your internet connection and try again.'
 if(action==='login')return 'Incorrect email or password'
 if(action==='google')return 'Google sign-in could not be started. Try again or use email.'
 if(action==='forgot')return 'Could not send a reset link. Please try again.'
 if(e.code==='weak_password'||e.name==='AuthWeakPasswordError')return 'Your password is too weak. Use at least 8 characters and a stronger combination.'
 if(action==='signup'&&(e.code==='user_already_exists'||e.code==='email_exists'))return 'An account with this email may already exist. Try signing in or resetting your password.'
 if(e.code==='same_password')return 'Choose a password different from your current password.'
 if(action==='reset'&&(e.code==='session_not_found'||e.name==='AuthSessionMissingError'||e.code==='otp_expired'))return 'This password reset link has expired. Request a new link.'
 return action==='signup'?'Could not create your account. Check your details and try again.':'Could not update your password. Try again or request a new link.'
}
