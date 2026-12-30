import {NextRequest,NextResponse} from 'next/server'
import {routeClient} from '../../../lib/supabase/route-client'
import {recoveryCookie,recoveryOptions,validRecoveryToken} from '../../../lib/supabase/recovery'
const redirectLocal=(path:string)=>new NextResponse(null,{status:303,headers:{Location:path,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
export async function GET(request:NextRequest){
 const params=request.nextUrl.searchParams
 const code=params.get('code'),tokenHash=params.get('token_hash'),type=params.get('type'),flowId=params.get('sb_flow_id')
 const recovery=params.get('next')==='/reset-password'||type==='recovery'
 // Do not consume one-time recovery tokens on GET; scanners may follow links.
 if(type==='recovery'&&tokenHash&&!code)return redirectLocal(validRecoveryToken(tokenHash)?'/reset-password/confirm?'+new URLSearchParams({token_hash:tokenHash}):'/reset-password?error=expired')
 const route=routeClient(request)
 try{
  if(route.client&&(code||(tokenHash&&type==='email'))){
   // The SDK may have several pending PKCE flows. Pass the ID from this
   // callback, never borrow the verifier from a different sign-in/reset.
   const result=code?await route.client.auth.exchangeCodeForSession(code,flowId!==null?{flowId}:undefined):await route.client.auth.verifyOtp({token_hash:tokenHash!,type:'email'})
   if(!result.error&&result.data.user&&result.data.session){
    const isRecovery=code&&'redirectType' in result.data&&result.data.redirectType==='recovery'
    if(isRecovery){
     route.set(recoveryCookie,result.data.user.id,recoveryOptions)
     return route.finish(redirectLocal('/reset-password'))
    }
    if(!recovery){route.clearRecovery();return route.finish(redirectLocal('/'))}
   }
  }
 }catch{/* Invalid/expired or network failure; never expose provider errors or tokens. */}
 return route.finish(redirectLocal(recovery?'/reset-password?error=expired':'/login?error=callback'))
}

// Compatibility with an already-open confirmation form from the earlier build.
export async function POST(request:NextRequest){
 const route=routeClient(request)
 const expired=()=>route.finish(redirectLocal('/reset-password?error=expired'))
 if(request.headers.get('sec-fetch-site')==='cross-site'||!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return expired()
 const origin=request.headers.get('origin')
 if(origin&&origin!==request.nextUrl.origin)return expired()
 try{
  const tokenHash=(await request.formData()).get('token_hash')
  if(!validRecoveryToken(tokenHash)||!route.client)return expired()
  const result=await route.client.auth.verifyOtp({token_hash:tokenHash,type:'recovery'})
  if(result.error||!result.data.user||!result.data.session)return expired()
  route.set(recoveryCookie,result.data.user.id,recoveryOptions)
  return route.finish(redirectLocal('/reset-password'))
 }catch{return expired()}
}
