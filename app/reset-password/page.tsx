import {redirect} from 'next/navigation'
import {authenticatedClient} from '../../lib/supabase/server'
import {AuthShell} from '../auth-ui'
import ResetForm from './reset-form'
export const dynamic='force-dynamic'
export default async function ResetPassword(){
 const {user}=await authenticatedClient()
 if(!user)redirect('/login?error=callback')
 return <AuthShell><ResetForm/></AuthShell>
}
