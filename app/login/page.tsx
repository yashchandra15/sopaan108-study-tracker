import {redirect} from 'next/navigation'
import {AuthShell,SetupMessage} from '../auth-ui'
import {AuthForm} from './auth-form'
import {supabaseConfig} from '../../lib/supabase/config'
import {authenticatedClient} from '../../lib/supabase/server'
export const dynamic='force-dynamic'
export default async function Login({searchParams}:{searchParams:Promise<{error?:string,account?:string}>}){
 if(!supabaseConfig())return <SetupMessage/>
 const params=await searchParams
 const {user}=await authenticatedClient()
 if(user&&!params.account)redirect('/')
 return <AuthShell><AuthForm callbackError={!!params.error} signedIn={!!user}/></AuthShell>
}
