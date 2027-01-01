import {type NextRequest,NextResponse} from 'next/server'
import {createServerClient} from '@supabase/ssr'
import {supabaseConfig} from './lib/supabase/config'

export async function proxy(request:NextRequest){
  let response=NextResponse.next({request})
  // These handlers own their response cookies. Never refresh an old session
  // in middleware while a password recovery or OAuth exchange writes a new one.
  if(['/auth/callback','/api/auth/password','/reset-password/confirm','/reset-password/code'].includes(request.nextUrl.pathname)){
    response.headers.set("Cache-Control","private, no-store, max-age=0")
    return response
  }
  const config=supabaseConfig()
  if(!config)return response
  const supabase=createServerClient(config.url,config.key,{
    cookies:{
      getAll:()=>request.cookies.getAll(),
      setAll:(values,headers)=>{
        for(const {name,value} of values)request.cookies.set(name,value)
        const previous=response
        response=NextResponse.next({request})
        for(const cookie of previous.cookies.getAll())response.cookies.set(cookie)
        for(const {name,value,options} of values)response.cookies.set(name,value,options)
        for(const [key,value] of Object.entries(headers))response.headers.set(key,value)
      }
    }
  })
  // Validate and refresh the session before Server Components consume cookies.
  // Authorization still happens in each page and API handler.
  await supabase.auth.getClaims()
  response.headers.set("Cache-Control","private, no-store, max-age=0")
  return response
}
export const config={
  matcher:['/((?!_next/static|_next/image|favicon.ico|sopaan108.svg|sopaan108.webp|dm.woff2|dm-license.txt|focus/|sw.js|manifest.webmanifest|offline.html).*)']
}
