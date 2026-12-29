import {cookies} from 'next/headers'
import {supabaseConfig} from './config'
export const deletionReceipt='sopaan-account-deleted'
export async function clearDeletedSession(){
 const store=await cookies()
 const config=supabaseConfig()
 const prefix=config?'sb-'+new URL(config.url).hostname.split('.')[0]+'-auth-token':''
 for(const {name} of store.getAll()){
  if((prefix&&(name===prefix||name.startsWith(prefix+'.')||name===prefix+'-code-verifier'||name.startsWith(prefix+'-code-verifier.')))||name==='sopaan-password-recovery'){
   store.set(name,'',{path:'/',maxAge:0,httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production'})
  }
 }
 // A short-lived server-written receipt avoids treating a spoofed ?deleted=1 as proof.
 store.set(deletionReceipt,'confirmed',{path:'/',maxAge:120,httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production'})
}
