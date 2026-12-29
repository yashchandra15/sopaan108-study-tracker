import {authenticatedClient} from '../../../lib/supabase/server'
import {adminClient} from '../../../lib/supabase/admin'

export const runtime='nodejs'
export const maxDuration=60
const reply=(message:string,status:number)=>Response.json({message},{status,headers:{'Cache-Control':'private, no-store'}})
export async function DELETE(request:Request){
 if(request.headers.get('sec-fetch-site')==='cross-site')return reply('Invalid request.',403)
 const origin=request.headers.get('origin')
 if(origin){
  try{
   const actual=new URL(origin),expected=new URL(request.url)
   if(actual.host!==expected.host&&actual.host!==request.headers.get('host'))return reply('Invalid request.',403)
  }catch{return reply('Invalid request.',403)}
 }
 if(!request.headers.get('content-type')?.startsWith('application/json'))return reply('Invalid request.',415)
 const {client,user}=await authenticatedClient()
 if(!client||!user)return reply('Sign in again to delete your account.',401)
 let body:unknown
 try{body=await request.json()}catch{return reply('Invalid confirmation.',400)}
 if(!body||typeof body!=='object'||Object.keys(body).length!==1||!('confirmation' in body)||body.confirmation!=='DELETE')return reply('Type DELETE to confirm.',400)
 const admin=adminClient()
 if(!admin)return reply('Account deletion has not been configured yet. Contact the site administrator.',503)
 const account_id=user.id
 // Mark first; if the migration is missing, no data has been removed.
 const marker=await admin.rpc('sopaan_begin_account_deletion',{account_id})
 if(marker.error){console.error('Account deletion setup failed',marker.error.code);return reply('Account deletion could not start. Contact the site administrator or try again.',503)}
 try{
  // Bound the time spent per request, so interrupted large deletions can be retried.
  const end=Date.now()+42000
  while(Date.now()<end){
   const {data,error}=await admin.rpc('sopaan_account_journal_keys',{account_id})
   if(error||!Array.isArray(data))throw Error('list')
   const paths=data.map((row:{name:string})=>row.name)
   if(!paths.length){
    // Hard delete cascades to plans and the deletion marker; refresh tokens are removed.
    const deleted=await admin.auth.admin.deleteUser(account_id,false)
    if(deleted.error)throw Error('auth')
    try{await client.auth.signOut({scope:'local'})}catch{/* user is already deleted */}
    return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}})
   }
   if(paths.some(path=>typeof path!=='string'||!path.startsWith(account_id+'/')))throw Error('scope')
   const removed=await admin.storage.from('journal').remove(paths)
   if(removed.error)throw Error('storage')
  }
 }catch{console.error('Account deletion incomplete')}
 // Keep the marker in place, preventing new writes while deletion is incomplete.
 return reply('Deletion is not complete. Some photos may already be removed. Retry Delete my account to finish.',503)
}
