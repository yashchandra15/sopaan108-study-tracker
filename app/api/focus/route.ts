import {authenticatedClient} from '../../../lib/supabase/server'
import {adminClient} from '../../../lib/supabase/admin'
import {normalizePlan,planner,stamp} from '../../model'
import {apply,eventSchema,initial,type Snapshot} from '../../focus/core'
import {z} from 'zod'

const packet=z.object({owner:z.string().uuid(),revision:z.number().int().nonnegative(),event:eventSchema})
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const failure=()=>reply('Focus storage unavailable. Check migration and server key.',503)
export async function GET(req:Request){
 const {client,user}=await authenticatedClient()
 if(!user||!client)return reply('Sign in again.',401)
 const params=new URL(req.url).searchParams
 if(params.get('owner')!==user.id)return reply('Account changed.',403)
 const read=()=>client.from('focus_state').select('state,revision').eq('owner',user.id).maybeSingle()
 const {data,error}=await read()
 if(error)return failure()
 if(String(data?.revision??0)===params.get('since'))return new Response(null,{status:204})
 const snap:Snapshot=data?{...data,rows:[]}:initial()
 if(data){
  for(let start=0;;start+=500){
   const page=await client.from('focus_sessions').select('data').eq('owner',user.id).order('started').range(start,start+499)
   if(page.error)return failure()
   snap.rows.push(...page.data.map(x=>x.data))
   if(page.data.length<500)break
  }
  if((await read()).data?.revision!==snap.revision)return reply('Retry snapshot.',409)
 }
 return reply(snap)
}
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply('JSON required.',415)
 const {client,user}=await authenticatedClient()
 if(!client||!user)return reply('Sign in again.',401)
 const parsed=packet.safeParse(await req.json().catch(()=>null))
 if(!parsed.success)return reply('Invalid focus event.',400)
 const {owner,revision,event}=parsed.data
 if(owner!==user.id)return reply('Account changed.',403)
 if(event.at>Date.now()+30000||event.at<946684800000)return reply('Check your device clock.',422)
 const db=adminClient()
 if(!db)return failure()
 const [plan,head,receipt]=await Promise.all([
  client.from('plans').select('data').eq('owner',owner).maybeSingle(),
  client.from('focus_state').select('state,revision').eq('owner',owner).maybeSingle(),
  db.from('focus_receipts').select('event_id').eq('owner',owner).eq('event_id',event.id).maybeSingle()
 ])
 if(plan.error||head.error||receipt.error)return failure()
 if(receipt.data)return reply('duplicate')
 if((head.data?.revision??0)!==revision)return reply('stale',409)
 const checked=planner.safeParse(plan.data?.data)
 if(!checked.success)return failure()
 const snap:Snapshot=head.data?{...head.data,rows:[]}:initial()
 const cmd=event.command
 const remove=cmd.type==='edit'||cmd.type==='delete'?cmd.session:null
 if(remove){
  const old=await client.from('focus_sessions').select('data').eq('owner',owner).eq('id',remove).maybeSingle()
  if(old.error)return failure()
  if(old.data)snap.rows.push(old.data.data)
 }
 let next:Snapshot
 try{next=apply(snap,event,normalizePlan(checked.data,stamp(new Date(),checked.data.studyZone)))}catch{return reply('Timer or linked task changed.',422)}
 const {data,error}=await db.rpc('focus_commit',{p_owner:owner,p_rev:revision,p_event:event.id,p_state:next.state,p_row:next.rows[0]??null,p_remove:remove})
 if(error)return error.message.includes('overlap')?reply('Overlapping session.',422):failure()
 return reply(data,data==='stale'?409:200)
}
