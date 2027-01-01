import Link from 'next/link'
import {redirect} from 'next/navigation'
import {authenticatedClient} from '../lib/supabase/server'
import {supabaseConfig} from '../lib/supabase/config'
import {stamp,normalizePlan,planner} from './model'
import Planner from './planner'
import {OnboardingForm} from './onboarding/onboarding-form'
import {AuthShell,SetupMessage,DataMessage} from './auth-ui'
export const dynamic="force-dynamic"

export default async function Home({searchParams}:{searchParams:Promise<{code?:string,sb_flow_id?:string,type?:string,next?:string}>}){
 // Supabase may fall back to Site URL when a callback URL is not allowlisted.
 // Preserve the flow identifier and let the verified callback handle the code.
 const params=await searchParams
 if(typeof params.code==='string'&&params.code.length>0&&params.code.length<=1024){
  const query=new URLSearchParams({code:params.code})
  if(typeof params.sb_flow_id==='string')query.set('sb_flow_id',params.sb_flow_id)
  if(params.type==='recovery'||params.next==='/reset-password')query.set('next','/reset-password')
  redirect('/auth/callback?'+query)
 }
 if(!supabaseConfig())return <SetupMessage/>
 const {client,user}=await authenticatedClient()
 if(!client||!user)redirect('/login')
 const now=new Date()
 const {data:row,error}=await client.from('plans').select('data,version').eq('owner',user.id).maybeSingle()
 if(error){console.error('Plan read failed',error.code);return <DataMessage/>}
 if(!row)return <AuthShell><OnboardingForm/></AuthShell>
 const checked=planner.safeParse(row.data)
 if(!checked.success)return <AuthShell><h1>Couldn’t read your plan</h1><p>Your saved data has been left intact. Please contact the site administrator.</p><Link href="/">Try again</Link></AuthShell>
 const today=stamp(now,checked.data.studyZone),plan=normalizePlan(checked.data,today)
 return <Planner owner={user.id} initial={plan} version={row.version} todayKey={today} hour={Number(new Intl.DateTimeFormat('en-GB',{timeZone:plan.studyZone||'Asia/Kolkata',hour:'2-digit',hourCycle:'h23'}).format(now))}/>
}
