import {cookies} from 'next/headers'
import {authenticatedClient} from '../../../../lib/supabase/server'
import {recoveryCookie,recoveryOptions} from '../../../../lib/supabase/recovery'
import {authMessage} from '../../../auth-errors'
const reply=(message:string,status:number)=>Response.json({message},{status,headers:{'Cache-Control':'private, no-store'}})
export async function POST(request:Request){
 if(request.headers.get('sec-fetch-site')==='cross-site'||!request.headers.get('content-type')?.startsWith('application/json'))return reply('Invalid request.',403)
 const {user,client}=await authenticatedClient()
 const store=await cookies()
 if(!user||!client||store.get(recoveryCookie)?.value!==user.id)return reply('This reset link has expired. Request a new link.',401)
 let body:unknown
 try{body=await request.json()}catch{return reply('Invalid password.',400)}
 if(!body||typeof body!=='object'||!('password' in body)||typeof body.password!=='string'||body.password.length<8||body.password.length>1024)return reply('Use a password with at least 8 characters.',400)
 try{
  const {error}=await client.auth.updateUser({password:body.password})
  if(error)return reply(authMessage(error,'reset'),error.status===429?429:400)
  store.set(recoveryCookie,'',{...recoveryOptions,maxAge:0})
  try{await client.auth.signOut({scope:'local'})}catch{/* password already updated */}
  return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}})
 }catch(e){return reply(authMessage(e,'reset'),503)}
}
