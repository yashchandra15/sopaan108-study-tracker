import {authenticatedClient} from '../../../lib/supabase/server'
import {adminClient} from '../../../lib/supabase/admin'
import {stamp} from '../../model'
import type {Snapshot,Board} from '../../community/model'
import {requestSchema} from '../../community/validate'
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}})
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply('JSON required.',415)
 if(req.headers.get('sec-fetch-site')==='cross-site')return reply('Open the app first.',403)
 if(Number(req.headers.get('content-length'))>32000)return reply('Request too large.',413)
 const {user}=await authenticatedClient()
 if(!user)return reply('Please sign in again.',401)
 const parsed=requestSchema.safeParse(await req.json().catch(()=>null))
 if(!parsed.success)return reply('Check the form, image size and invite code. Keep email addresses out of public fields.',400)
 const {owner,goal,payload}=parsed.data
 if(owner!==user.id)return reply('Your active account changed. Reload the planner.',403)
 const db=adminClient()
 if(!db)return reply('Community is unavailable.',503)
 const {data,error}=await db.rpc(payload.op==='read'?'sc_read':'sc_change',{me:user.id,track:goal,p:payload})
 if(error){
  if(error.code==='23505')return reply('That username, invitation or connection already exists.',409)
  if(error.code==='P0001'&&error.message.startsWith('sc:'))return reply(error.message.slice(3),403)
  console.error('Community request failed',error.code)
  return reply('Community could not refresh. Please retry.',503)
 }
 if(payload.op==='read'&&payload.compact&&payload.checklist&&data?.profile){
  // Check accepted relationships in either direction without exposing account IDs.
  const sent=await db.from('sc_friends').select('sender').eq('accepted',true).or('sender.eq.'+user.id+',recipient.eq.'+user.id).limit(1)
  if(!sent.error)data.invited=!!sent.data?.length
 }
 if(payload.op==='read'&&payload.overview&&!payload.compact&&data?.entry){
  // The API derives both pool and membership from the authorized snapshot.
  const snapshot=data as Snapshot,team=snapshot.entry!.pool
  const today=stamp(),first=snapshot.circles.find(c=>c.role)
  async function summary(board:'friends'|'circle',cid:string|null){
   const result=await db!.rpc('sc_board',{me:user!.id,team,board,cid,period:'week',metric:'time',today})
   return result.error?null:result.data as Board
  }
  const [buddies,group]=await Promise.all([
   snapshot.friends.some(f=>f.accepted&&f.same)?summary('friends',null):null,
   first?summary('circle',first.id):null
  ])
  if(buddies)snapshot.buddyBoard={...buddies,rows:buddies.rows.slice(0,3),activity:buddies.activity.filter(a=>a.handle!==snapshot.profile?.handle).slice(0,3)}
  if(first&&group)snapshot.featured={id:first.id,weekly:group.weekly}
 }
 return reply(data)
}
