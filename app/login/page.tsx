import {cookies} from 'next/headers'
import {deletionReceipt} from '../../lib/supabase/deletion-session'
import {redirect} from 'next/navigation'
import {AuthShell,SetupMessage} from '../auth-ui'
import {AuthForm} from './auth-form'
import {supabaseConfig} from '../../lib/supabase/config'
import {authenticatedClient} from '../../lib/supabase/server'
export const dynamic='force-dynamic'
export default async function Login({searchParams}:{searchParams:Promise<{error?:string,account?:string,mode?:string,reset?:string,deleted?:string}>}){
 if(!supabaseConfig())return <SetupMessage/>
 const params=await searchParams
 const {user}=await authenticatedClient()
 if(user&&!params.account&&!params.reset&&!params.deleted&&params.mode!=='forgot')redirect('/')
 const deletedConfirmed=params.deleted==='1'&&!user&&(await cookies()).get(deletionReceipt)?.value==='confirmed'
 const initialMode=params.mode==='forgot'?'forgot':params.mode==='signup'?'signup':'login'
 return <AuthShell><AuthForm callbackError={!!params.error} signedIn={!!user&&!params.reset&&initialMode!=='forgot'} initialMode={initialMode} statusMessage={params.reset?'Your password was updated.':deletedConfirmed?'Your account and associated personal data have been permanently deleted.':''}/></AuthShell>
}
