import {eq,and} from 'drizzle-orm'
import {plans} from '../../../db/schema'
import {getDb} from '../../../db'
import {identity} from '../../store'
import {planner} from '../../model'
export async function PUT(req:Request){
 const owner=await identity()
 if(!owner)return new Response(null,{status:401})
 if(!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415})
 const {data,version}=await req.json() as {data:unknown,version:number}
 const checked=planner.safeParse(data)
 if(!checked.success||!Number.isInteger(version))return new Response(null,{status:400})
 if(!checked.data.habits)return new Response(null,{status:409})
 const row=await getDb().update(plans).set({data:JSON.stringify(checked.data),version:version+1}).where(and(eq(plans.owner,owner),eq(plans.version,version))).returning({v:plans.version}).get()
 return new Response(null,{status:row?204:409})
}
