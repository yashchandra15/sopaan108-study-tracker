import {createClient} from '@supabase/supabase-js'
import {supabaseConfig} from './config'

// Imported only by the server account route; never use a NEXT_PUBLIC key here.
export function adminClient(){
 const config=supabaseConfig()
 const secret=process.env.SUPABASE_SECRET_KEY?.trim()||process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
 if(!config||!secret)return null
 let valid=secret.startsWith('sb_secret_')
 if(!valid){
  try{const claims=JSON.parse(Buffer.from(secret.split('.')[1],'base64url').toString());valid=claims.role==='service_role'&&(!claims.ref||new URL(config.url).hostname.startsWith(claims.ref+'.'))}catch{return null}
 }
 if(!valid)return null
 return createClient(config.url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
}
