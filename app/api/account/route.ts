import {authenticatedClient} from '../../../lib/supabase/server'
import {adminClient} from '../../../lib/supabase/admin'
import {recentlyAuthenticated} from '../../../lib/supabase/recent-auth'
import {clearDeletedSession} from '../../../lib/supabase/deletion-session'

export const runtime='nodejs'
export const maxDuration=60
const reply=(message:string,status:number,code:string,reference?:string)=>Response.json({message,code,...(reference?{reference}:{})},{status,headers:{'Cache-Control':'private, no-store'}})
function failure(reference:string,stage:string,error:unknown){
 const raw=error&&typeof error==='object'&&'code' in error?String(error.code):''
 const code=/^[A-Za-z0-9_]{1,50}$/.test(raw)?raw:'unknown'
 // Never log credentials, email, object names, or provider message details.
 console.error('Sopaan108 account deletion',{reference,stage,code})
 return code
}
export async function DELETE(request:Request){
 if(request.headers.get('sec-fetch-site')==='cross-site')return reply('Invalid request.',403,'INVALID_REQUEST')
 const origin=request.headers.get('origin')
 if(origin){
  try{
   const actual=new URL(origin),expected=new URL(request.url)
   if(actual.host!==expected.host&&actual.host!==request.headers.get('host'))return reply('Invalid request.',403,'INVALID_REQUEST')
  }catch{return reply('Invalid request.',403,'INVALID_REQUEST')}
 }
 if(!request.headers.get('content-type')?.startsWith('application/json'))return reply('Invalid request.',415,'INVALID_REQUEST')
 const reference=crypto.randomUUID()
 const {client,user}=await authenticatedClient()
 if(!client||!user)return reply('Your session has expired. Sign in again before deleting your account.',401,'SIGN_IN_REQUIRED')
 let body:unknown
 try{body=await request.json()}catch{return reply('Invalid confirmation.',400,'CONFIRMATION_REQUIRED')}
 if(!body||typeof body!=='object'||Object.keys(body).length!==1||!('confirmation' in body)||body.confirmation!=='DELETE')return reply('Type DELETE to confirm.',400,'CONFIRMATION_REQUIRED')
 try{
  const claims=await client.auth.getClaims()
  if(claims.error||!claims.data?.claims)return reply('Verify your identity by signing in again.',401,'SIGN_IN_REQUIRED')
  if(!recentlyAuthenticated(claims.data.claims,user.id))return reply('For your security, sign out and sign in again, then return to Settings within 15 minutes to confirm deletion.',428,'RECENT_AUTH_REQUIRED')
 }catch(e){failure(reference,'session',e);return reply('Could not verify your session. Please try again.',503,'SESSION_CHECK_FAILED',reference)}
 const admin=adminClient()
 if(!admin)return reply('Account deletion is unavailable because the server credential has not been configured. No data was deleted.',503,'ADMIN_CONFIGURATION',reference)
 const account_id=user.id
 let marked=false
 try{
  // Verify the server credential against this exact identity and the entire
  // database deletion contract. No mutation occurs if either check fails.
  const identity=await admin.auth.admin.getUserById(account_id)
  if(identity.error||identity.data.user?.id!==account_id){
   failure(reference,'admin-auth',identity.error)
   return reply('The server could not verify its account-deletion access. No data was deleted. Contact support with the reference.',503,'ADMIN_PERMISSION',reference)
  }
  const ready=await admin.rpc('sopaan_account_deletion_ready')
  if(ready.error||ready.data!==true){
   failure(reference,'database-preflight',ready.error)
   return reply('Account deletion setup is incomplete. The site administrator must apply the deletion repair migration. No data was deleted by this attempt.',503,'MIGRATION_REQUIRED',reference)
  }
  // The marker serializes concurrent plan and photo writes and remains on
  // partial failure. Users can retry the same operation with a fresh session.
  const marker=await admin.rpc('sopaan_begin_account_deletion',{account_id})
  if(marker.error){
   const code=failure(reference,'deletion-marker',marker.error)
   const setup=['PGRST202','42883','42P01','42501'].includes(code)
   return reply(setup?'Account deletion setup needs repair. No data was deleted by this attempt.':'The deletion request could not start. Please retry or contact support with the reference.',503,setup?'MIGRATION_REQUIRED':'DELETE_START_FAILED',reference)
  }
  marked=true
  const end=Date.now()+42000
  while(Date.now()<end){
   const listed=await admin.rpc('sopaan_account_journal_keys',{account_id})
   if(listed.error||!Array.isArray(listed.data)){failure(reference,'journal-list',listed.error);break}
   const paths=listed.data.map((row:{name:string})=>row.name)
   if(!paths.length){
    // Hard delete cascades to the entire private plan and the marker.
    const deleted=await admin.auth.admin.deleteUser(account_id,false)
    if(deleted.error){
     failure(reference,'auth-delete',deleted.error)
     // An ambiguous transport failure may have succeeded. Only report success
     // if the privileged API confirms the user no longer exists.
     const verify=await admin.auth.admin.getUserById(account_id)
     if(!(verify.error?.code==='user_not_found'&&verify.error.status===404))break
    }
    try{await client.auth.signOut({scope:'local'})}catch{/* the Auth user is already gone */}
    try{await clearDeletedSession()}catch(e){failure(reference,'session-clear',e)}
    return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}})
   }
   if(paths.some(path=>typeof path!=='string'||!path.startsWith(account_id+'/'))){failure(reference,'journal-scope',null);break}
   const removed=await admin.storage.from('journal').remove(paths)
   if(removed.error){failure(reference,'journal-remove',removed.error);break}
  }
 }catch(e){failure(reference,marked?'delete-retry':'delete-preflight',e)}
 return reply(marked?'Deletion is not complete. Some journal photos may already be removed. Retry Delete my account to finish.':'Could not verify deletion setup. No data was deleted by this attempt. Please retry.',503,marked?'DELETION_INCOMPLETE':'PREFLIGHT_FAILED',reference)
}
