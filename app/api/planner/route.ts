import {authenticatedClient} from '../../../lib/supabase/server'
import {planner} from '../../model'

export async function PUT(req:Request){
 const {client,user}=await authenticatedClient()
 if(!client||!user)return new Response(null,{status:401})
 if(!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415})
 let body:unknown
 try{body=await req.json()}catch{return new Response(null,{status:400})}
 if(!body||typeof body!=='object'||!('data' in body)||!('version' in body))return new Response(null,{status:400})
 const {data,version}=body
 const checked=planner.safeParse(data)
 if(!checked.success||typeof version!=='number'||!Number.isSafeInteger(version)||version<1||version>=2147483647)return new Response(null,{status:400})
 if(!checked.data.habits)return new Response(null,{status:409})
 // Single conditional update prevents a stale browser tab from overwriting a newer plan.
 const {data:row,error}=await client.from('plans').update({data:checked.data,version:version+1})
  .eq('owner',user.id).eq('version',version).select('version').maybeSingle()
 if(error){console.error('Plan save failed',error.code);return new Response(null,{status:500})}
 return new Response(null,{status:row?204:409})
}
