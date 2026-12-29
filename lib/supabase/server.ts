import {createServerClient} from '@supabase/ssr'
import {cookies} from 'next/headers'
import {supabaseConfig} from './config'

export async function serverClient(){
  const config = supabaseConfig()
  if (!config) return null
  const store = await cookies()
  return createServerClient(config.url,config.key,{
    cookies:{
      getAll:()=>store.getAll(),
      setAll:values=>{
        try {
          for(const {name,value,options} of values)store.set(name,value,options)
        } catch {
          // Server Components cannot write cookies. The request proxy already refreshes them.
        }
      }
    }
  })
}

export async function authenticatedClient(){
  const client=await serverClient()
  if(!client)return {client:null,user:null}
  // Read the authenticated identity from Supabase, never from application input or headers.
  const {data:{user},error}=await client.auth.getUser()
  return {client,user:error?null:user}
}
