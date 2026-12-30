import {NextRequest,NextResponse} from 'next/server'
import {routeClient} from '../../../../lib/supabase/route-client'
import {recoveryCookie,recoveryOptions,validRecoveryToken} from '../../../../lib/supabase/recovery'
import {authMessage} from '../../../auth-errors'

export async function POST(request:NextRequest){
 const route=routeClient(request)
 const reply=(message:string,status:number,verified=false)=>route.finish(NextResponse.json({message,verified},{status}))
 const origin=request.headers.get('origin')
 if(request.headers.get('sec-fetch-site')==='cross-site'||(origin&&origin!==request.nextUrl.origin)||!request.headers.get('content-type')?.startsWith('application/json'))return reply('Invalid request.',403)
 let body:unknown
 try{body=await request.json()}catch{return reply('Invalid request.',400)}
 if(!body||typeof body!=='object'||!('password' in body)||typeof body.password!=='string'||body.password.length<8||body.password.length>1024)return reply('Use a password with at least 8 characters.',400)
 const {client}=route
 if(!client)return reply('Password reset is temporarily unavailable.',503)
 const input=body as {password:string,tokenHash?:unknown,email?:unknown,code?:unknown}
 const suppliedHash=input.tokenHash!==undefined
 const suppliedCode=input.email!==undefined||input.code!==undefined
 if(suppliedHash&&suppliedCode)return reply('Use either the email link or the verification code.',400)
 let verified=false
 try{
  if(suppliedHash||suppliedCode){
   // Verify and update on the SAME server-side client. Do not rely on a
   // redirect, stale refresh token or a different browser's PKCE verifier.
   if(suppliedHash&&!validRecoveryToken(input.tokenHash))return reply('This reset link is invalid. Request a new email.',400)
   if(suppliedCode&&(typeof input.email!=='string'||input.email.length>254||!input.email.includes('@')||typeof input.code!=='string'||!/^\d{6,10}$/.test(input.code)))return reply('Enter your email and the numeric verification code from your latest reset email.',400)
   const result=await client.auth.verifyOtp(suppliedHash?{token_hash:input.tokenHash as string,type:'recovery'}:{email:(input.email as string).trim(),token:input.code as string,type:'recovery'})
   if(result.error||!result.data.user||!result.data.session){
    if(result.error?.status===429)return reply('Too many verification attempts. Wait a little before trying again.',429)
    if((result.error?.status??0)>=500||result.error?.status===0)return reply('Verification is temporarily unavailable. Try again shortly.',503)
    return reply('The link or code is incorrect, expired or already used. Use the latest reset email.',400)
   }
   // Preserve the verified recovery session if a password-policy error needs
   // correction; subsequent attempts do not consume the one-time code again.
   route.set(recoveryCookie,result.data.user.id,recoveryOptions)
   verified=true
  }else{
   const {data:{user},error}=await client.auth.getUser()
   if(error||!user||route.get(recoveryCookie)!==user.id)return reply('This reset session has expired. Request a new email or enter its latest code.',401)
   verified=true
  }
  const {error}=await client.auth.updateUser({password:input.password})
  if(error){
   if(error.status===401||error.code==='session_not_found'||error.name==='AuthSessionMissingError'){
    route.clearRecovery()
    return reply('This reset session has expired. Request a new email.',401)
   }
   return reply(authMessage(error,'reset'),error.status===429?429:(error.status??0)>=500?503:400,verified)
  }
  // Password has changed; a logout/network failure must not report failure
  // or leave a stale refresh token that causes another sign-in/reset loop.
  try{await client.auth.signOut({scope:'local'})}catch{/* cleared below */}
  route.clearSession()
  return route.finish(new NextResponse(null,{status:204}))
 }catch(e){return reply(authMessage(e,'reset'),503,verified)}
}
