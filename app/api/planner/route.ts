import {authenticatedClient} from '../../../lib/supabase/server'
import {scheduled,planner,initialPlan,onboardingSchema,universalOnboardingSchema,createUniversalPlan,stamp} from '../../model'

export async function PUT(req:Request){
 const {client,user}=await authenticatedClient()
 if(!client||!user)return new Response(null,{status:401})
 if(!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415})
 let body:unknown
 try{body=await req.json()}catch{return new Response(null,{status:400})}
 if(!body||typeof body!=='object'||!('data' in body)||!('version' in body))return new Response(null,{status:400})
 if('owner' in body&&body.owner!==user.id)return new Response(null,{status:403})
 const {data,version}=body
 const checked=planner.safeParse(data)
 if(!checked.success||typeof version!=='number'||!Number.isSafeInteger(version)||version<1||version>=2147483647)return new Response(null,{status:400})
 const today=stamp(new Date(),checked.data.studyZone)
 if(checked.data.items.some(i=>i.done>today||i.done&&scheduled(i)&&i.date>today||i.id.startsWith('focus:')))return new Response(null,{status:400})
 if(!checked.data.habits)return new Response(null,{status:409})
 // Single conditional update prevents a stale browser tab from overwriting a newer plan.
 const {data:row,error}=await client.from('plans').update({data:checked.data,version:version+1})
  .eq('owner',user.id).eq('version',version).select('version').maybeSingle()
 if(error){console.error('Plan save failed',error.code);return new Response(null,{status:500})}
 return new Response(null,{status:row?204:409})
}

// Creation is idempotent: an existing plan (including another tab's) is never replaced.
export async function POST(req:Request){
 const {client,user}=await authenticatedClient()
 if(!client||!user)return new Response(null,{status:401})
 if(!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415})
 let body:unknown
 try{body=await req.json()}catch{return new Response(null,{status:400})}
 const universal=universalOnboardingSchema.safeParse(body)
 const checked=onboardingSchema.safeParse(body)
 if(!universal.success&&!checked.success)return new Response(null,{status:400})
 const displayName=user.user_metadata?.full_name||user.user_metadata?.name
 const name=typeof displayName==='string'&&displayName.trim()?displayName.trim().slice(0,45):'Student'
 const initial=universal.success?createUniversalPlan(stamp(),universal.data.goals,name):checked.success?initialPlan(stamp(),checked.data.primaryGoal,checked.data.examDate,name,()=>crypto.randomUUID()):null
 if(!initial)return new Response(null,{status:400})
 const {error}=await client.from('plans').upsert({owner:user.id,version:1,data:initial},{onConflict:'owner',ignoreDuplicates:true})
 if(error){console.error('Plan creation failed',error.code);return new Response(null,{status:500})}
 return new Response(null,{status:204})
}

// The account and newer-version filters keep background reads small and private.
export async function GET(req:Request){
 const {client,user}=await authenticatedClient()
 if(!client||!user)return new Response(null,{status:401})
 const params=new URL(req.url).searchParams
 const since=Number(params.get('since'))
 if(params.get('owner')!==user.id)return new Response(null,{status:403})
 if(!Number.isSafeInteger(since)||since<1)return new Response(null,{status:400})
 const {data,error}=await client.from('plans').select('data,version').eq('owner',user.id).gt('version',since).maybeSingle()
 const headers={'Cache-Control':'private, no-store'}
 if(error)return new Response(null,{status:503,headers})
 return data?Response.json(data,{headers}):new Response(null,{status:204,headers})
}
