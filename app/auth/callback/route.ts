import {NextRequest,NextResponse} from 'next/server'
import {serverClient} from '../../../lib/supabase/server'
import {recoveryCookie,recoveryOptions,validRecoveryToken} from '../../../lib/supabase/recovery'
const redirectLocal=(path:string)=>new NextResponse(null,{status:303,headers:{Location:path,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
export async function GET(request:NextRequest){
 const params=request.nextUrl.searchParams
 const code=params.get('code'),tokenHash=params.get('token_hash'),type=params.get('type')
 const recovery=params.get('next')==='/reset-password'||type==='recovery'
 // Do not consume single-use recovery tokens on GET; email security scanners may follow links.
 if(type==='recovery'&&tokenHash&&!code)return redirectLocal(validRecoveryToken(tokenHash)?'/reset-password/confirm?'+new URLSearchParams({token_hash:tokenHash}):'/reset-password?error=expired')
 try{
  const supabase=await serverClient()
  if(supabase&&(code||(tokenHash&&(type==='recovery'||type==='email')))){
   const result=code?await supabase.auth.exchangeCodeForSession(code):await supabase.auth.verifyOtp({token_hash:tokenHash!,type:type==='recovery'?'recovery':'email'})
   if(!result.error&&result.data.user&&result.data.session){
    const isRecovery=code?('redirectType' in result.data&&result.data.redirectType==='recovery'):type==='recovery'
    if(isRecovery){
     const response=redirectLocal('/reset-password')
     response.cookies.set(recoveryCookie,result.data.user.id,recoveryOptions)
     return response
    }
    if(!recovery)return redirectLocal('/')
   }
  }
 }catch{/* Invalid/expired or network failure; never expose provider errors or tokens. */}
 return redirectLocal(recovery?'/reset-password?error=expired':'/login?error=callback')
}

// A deliberate same-origin form submission verifies the token with Supabase.
// No PKCE verifier from the requesting browser is required for this flow.
export async function POST(request:NextRequest){
 const expired=()=>redirectLocal('/reset-password?error=expired')
 if(request.headers.get('sec-fetch-site')==='cross-site'||!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return expired()
 const origin=request.headers.get('origin')
 if(origin&&origin!==request.nextUrl.origin)return expired()
 try{
  const tokenHash=(await request.formData()).get('token_hash')
  if(!validRecoveryToken(tokenHash))return expired()
  const supabase=await serverClient()
  if(!supabase)return expired()
  const result=await supabase.auth.verifyOtp({token_hash:tokenHash,type:'recovery'})
  if(result.error||!result.data.user||!result.data.session)return expired()
  const response=redirectLocal('/reset-password')
  response.cookies.set(recoveryCookie,result.data.user.id,recoveryOptions)
  return response
 }catch{return expired()}
}
