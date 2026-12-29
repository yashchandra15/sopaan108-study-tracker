import {redirect} from 'next/navigation'
import {authenticatedClient} from '../lib/supabase/server'
import {supabaseConfig} from '../lib/supabase/config'
import {stamp,starterHabits,planner} from './model'
import Planner from './planner'
import {OnboardingForm} from './onboarding/onboarding-form'
import {AuthShell,SetupMessage,DataMessage} from './auth-ui'
export const dynamic="force-dynamic"

export default async function Home(){
 if(!supabaseConfig())return <SetupMessage/>
 const {client,user}=await authenticatedClient()
 if(!client||!user)redirect('/login')
 const today=stamp()
 const {data:row,error}=await client.from('plans').select('data,version').eq('owner',user.id).maybeSingle()
 if(error){console.error('Plan read failed',error.code);return <DataMessage/>}
 if(!row)return <AuthShell><OnboardingForm/></AuthShell>
 const checked=planner.safeParse(row.data)
 if(!checked.success)return <AuthShell><h1>Couldn’t read your plan</h1><p>Your saved data has been left intact. Please contact the site administrator.</p><a href="/">Try again</a></AuthShell>
 const plan=checked.data
 plan.habits??=starterHabits(today,plan.items)
 return <Planner initial={plan} version={row.version} todayKey={today} hour={new Date(Date.now()+19800000).getUTCHours()}/>
}
