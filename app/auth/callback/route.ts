import {NextRequest,NextResponse} from 'next/server'
import {serverClient} from '../../../lib/supabase/server'
const redirectLocal=(path:string)=>new NextResponse(null,{status:303,headers:{Location:path,'Cache-Control':'private, no-store'}})
export async function GET(request:NextRequest){
 const code=request.nextUrl.searchParams.get('code')
 const next=request.nextUrl.searchParams.get('next')==='/reset-password'?'/reset-password':'/'
 const supabase=await serverClient()
 if(code&&supabase){
  const {error}=await supabase.auth.exchangeCodeForSession(code)
  if(!error)return redirectLocal(next)
 }
 return redirectLocal('/login?error=callback')
}
