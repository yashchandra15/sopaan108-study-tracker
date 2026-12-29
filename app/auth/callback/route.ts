import {NextRequest,NextResponse} from 'next/server'
import {serverClient} from '../../../lib/supabase/server'
import {recoveryCookie,recoveryOptions} from '../../../lib/supabase/recovery'
const redirectLocal=(path:string)=>new NextResponse(null,{status:303,headers:{Location:path,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
export async function GET(request:NextRequest){
 const params=request.nextUrl.searchParams
 const code=params.get('code'),tokenHash=params.get('token_hash'),type=params.get('type')
 const recovery=params.get('next')==='/reset-password'||type==='recovery'
 const supabase=await serverClient()
 try{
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
