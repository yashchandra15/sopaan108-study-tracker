import {redirect} from 'next/navigation'
import {authenticatedClient} from '../lib/supabase/server'
import {supabaseConfig} from '../lib/supabase/config'
import {seed,stamp,starterHabits,planner} from './model'
import Planner from './planner'
import {AuthShell,SetupMessage,DataMessage} from './auth-ui'
export const dynamic="force-dynamic"

export default async function Home(){
 if(!supabaseConfig())return <SetupMessage/>
 const {client,user}=await authenticatedClient()
 if(!client||!user)redirect('/login')
 const today=stamp()
 let {data:row,error}=await client.from('plans').select('data,version').eq('owner',user.id).maybeSingle()
 if(error){console.error('Plan read failed',error.code);return <DataMessage/>}
 if(!row){
  const initial=seed(today)
  const displayName=user.user_metadata?.full_name||user.user_metadata?.name
  if(typeof displayName==='string'&&displayName.trim())initial.name=displayName.trim().slice(0,45)
  initial.habits=starterHabits(today,initial.items)
  const inserted=await client.from('plans').upsert({owner:user.id,version:1,data:initial},{onConflict:'owner',ignoreDuplicates:true})
  if(inserted.error){console.error('Plan creation failed',inserted.error.code);return <DataMessage/>}
  const loaded=await client.from('plans').select('data,version').eq('owner',user.id).single()
  if(loaded.error||!loaded.data){console.error('Plan reload failed',loaded.error?.code);return <DataMessage/>}
  row=loaded.data
 }
 const checked=planner.safeParse(row.data)
 if(!checked.success)return <AuthShell><h1>Couldn’t read your plan</h1><p>Your saved data has been left intact. Please contact the site administrator.</p><a href="/">Try again</a></AuthShell>
 const plan=checked.data
 plan.habits??=starterHabits(today,plan.items)
 return <Planner initial={plan} version={row.version} todayKey={today} hour={new Date(Date.now()+19800000).getUTCHours()}/>
}
