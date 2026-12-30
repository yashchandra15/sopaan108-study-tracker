import {createServerClient,type CookieOptions} from '@supabase/ssr'
import {type NextRequest,type NextResponse} from 'next/server'
import {supabaseConfig} from './config'
import {recoveryCookie,recoveryOptions} from './recovery'

// Auth mutations must write cookies onto the exact response returned to the
// browser, not a separate middleware response. One client per request.
export function routeClient(request:NextRequest){
 const config=supabaseConfig()
 const incoming=new Map(request.cookies.getAll().map(c=>[c.name,c.value]))
 const pending=new Map<string,{value:string,options:CookieOptions}>()
 const responseHeaders=new Headers()
 function set(name:string,value:string,options:CookieOptions){
  pending.set(name,{value,options})
  if(options.maxAge===0)incoming.delete(name)
  else incoming.set(name,value)
 }
 const client=config?createServerClient(config.url,config.key,{
  cookies:{
   getAll:()=>Array.from(incoming,([name,value])=>({name,value})),
   setAll:(values,headers)=>{
    for(const {name,value,options} of values)set(name,value,options)
    for(const [key,value] of Object.entries(headers))responseHeaders.set(key,value)
   }
  }
 }):null
 function finish(response:NextResponse){
  for(const [name,{value,options}] of pending)response.cookies.set(name,value,options)
  for(const [key,value] of responseHeaders)response.headers.set(key,value)
  response.headers.set('Cache-Control','private, no-store, max-age=0')
  response.headers.set('Referrer-Policy','no-referrer')
  return response
 }
 function clearRecovery(){
  set(recoveryCookie,'',{...recoveryOptions,maxAge:0})
 }
 function clearSession(){
  // Also clear chunked sessions, old PKCE keys and per-flow verifier cookies.
  // A failed logout call must not leave a revoked refresh token in the browser.
  const prefix=config?'sb-'+new URL(config.url).hostname.split('.')[0]+'-auth-token':''
  for(const name of new Set([...incoming.keys(),...pending.keys()])){
   if(prefix&&(name===prefix||name.startsWith(prefix+'.')||name.startsWith(prefix+'-'))){
    set(name,'',{path:'/',sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:0})
   }
  }
  clearRecovery()
 }
 return {client,finish,clearRecovery,clearSession,set,get:(name:string)=>incoming.get(name)}
}
