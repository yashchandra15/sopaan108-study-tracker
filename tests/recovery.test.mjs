import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
const require=createRequire(import.meta.url)
const ts=require('typescript')
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,file)
const url='https://sopaan.example.invalid'
process.env.NEXT_PUBLIC_SUPABASE_URL='https://testproject.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test'
const owner='8be650d4-6c02-46f0-9d25-3dd88cbba759'
const sid='8be650d4-6c02-46f0-9d25-3dd88cbba760'
const prefix='sb-testproject-auth-token'
const email='test@example.invalid'
const hash='a'.repeat(64)
const code='12345678'
const now=Math.floor(Date.now()/1000)
const jwt=[{alg:'HS256',typ:'JWT'},{sub:owner,session_id:sid,exp:now+3600,iat:now,aud:'authenticated',role:'authenticated'}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')+'.test'
const user={id:owner,aud:'authenticated',role:'authenticated',email,app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}
const session={access_token:jwt,refresh_token:'test-refresh-token',expires_in:3600,expires_at:now+3600,token_type:'bearer',user}
let calls=[],used=false,passwordError=false,logoutError=false,expectedVerifier='recovery-verifier'
const json=(body,status=200)=>Response.json(body,{status,headers:{'x-sb-error-code':body.error_code||''}})
globalThis.fetch=async(input,init={})=>{
 const request=new Request(input,init)
 const path=new URL(request.url).pathname
 const data=request.method==='POST'||request.method==='PUT'?await request.json().catch(()=>({})):{}
 calls.push({path,method:request.method,data})
 if(path.endsWith('/verify')){
  if(used||!(data.token_hash===hash||data.email===email&&data.token===code)||data.type!=='recovery')return json({error_code:'otp_expired',msg:'Token has expired'},403)
  used=true;return json(session)
 }
 if(path.endsWith('/token')){
  if(data.code_verifier!==expectedVerifier)return json({error_code:'bad_code_verifier',msg:'Code verifier wrong'},400)
  return json(session)
 }
 if(path.endsWith('/user')){
  assert.equal(request.headers.get('Authorization'),'Bearer '+jwt)
  if(request.method==='PUT'&&passwordError)return json({error_code:'weak_password',msg:'Password should be stronger',weak_password:{reasons:['length']}},422)
  return json(user)
 }
 if(path.endsWith('/logout')){
  if(logoutError)return json({error_code:'unexpected_failure',msg:'Logout unavailable'},500)
  return new Response(null,{status:204})
 }
 throw new Error('Unexpected mock auth endpoint: '+path)
}
const {NextRequest}=require('next/server')
const callback=require('../app/auth/callback/route.ts')
const password=require('../app/api/auth/password/route.ts')
const cookiesFor=(response,old={})=>{
 const map={...old}
 for(const cookie of response.cookies.getAll()){
  if(cookie.maxAge===0)delete map[cookie.name]
  else map[cookie.name]=cookie.value
 }
 return map
}
const header=map=>Object.entries(map).map(([k,v])=>k+'='+encodeURIComponent(v)).join('; ')
const encodeStorage=x=>'base64-'+Buffer.from(JSON.stringify(x)).toString('base64url')
const reset=(body,cookies={},headers={})=>new NextRequest(url+'/api/auth/password',{method:'POST',headers:{'Content-Type':'application/json',origin:url,cookie:header(cookies),...headers},body:JSON.stringify(body)})
const clear=()=>{calls=[];used=false;passwordError=false;logoutError=false;expectedVerifier='recovery-verifier'}
test('new link GET does not consume token; submitting new password verifies and updates in one request even with stale cookies',async()=>{
 clear()
 const get=await callback.GET(new NextRequest(url+'/auth/callback?type=recovery&token_hash='+hash))
 assert.equal(get.headers.get('location'),'/reset-password/confirm?token_hash='+hash)
 assert.equal(calls.length,0)
 // Existing incomplete/stale cookie chunks cannot survive successful reset.
 const old={[prefix+'.1']:'stale',[prefix+'-flow-123-code-verifier']:'old'}
 const response=await password.POST(reset({tokenHash:hash,password:'new-strong-password'},old))
 assert.equal(response.status,204)
 assert.ok(calls.some(c=>c.path.endsWith('/verify')))
 assert.equal(calls.filter(c=>c.method==='PUT').length,1)
 assert.deepEqual(cookiesFor(response,old),{})
 assert.equal(response.headers.get('cache-control'),'private, no-store, max-age=0')
})
test('email code-reset validates input and origin before using code; no recovery session is needed beforehand',async()=>{
 clear()
 assert.equal((await password.POST(reset({email,code,password:'short'}))).status,400)
 assert.equal((await password.POST(reset({email,code,password:'new-strong-password'},{},{origin:'https://other.invalid'}))).status,403)
 assert.equal((await password.POST(reset({email,code:'12',password:'new-strong-password'}))).status,400)
 assert.equal(calls.length,0)
 logoutError=true
 const res=await password.POST(reset({email,code,password:'new-strong-password'}))
 assert.equal(res.status,204)
 assert.deepEqual(cookiesFor(res),{})
 const reused=await password.POST(reset({email,code,password:'another-password'}))
 assert.equal(reused.status,400)
 assert.match((await reused.json()).message,/incorrect, expired or already used/)
 assert.equal(calls.filter(c=>c.method==='PUT').length,1)
})
test('correcting a password rejected by Supabase reuses the verified session rather than restarting recovery',async()=>{
 clear();passwordError=true
 const rejected=await password.POST(reset({email,code,password:'weak-but-long'}))
 assert.equal(rejected.status,400)
 assert.equal((await rejected.json()).verified,true)
 const jar=cookiesFor(rejected)
 assert.equal(jar['sopaan-password-recovery'],owner)
 assert.ok(Object.keys(jar).some(k=>k.startsWith(prefix)))
 passwordError=false
 const foreign={...jar,'sopaan-password-recovery':'other-user'}
 assert.equal((await password.POST(reset({password:'new-strong-password'},foreign))).status,401)
 const changed=await password.POST(reset({password:'new-strong-password'},jar))
 assert.equal(changed.status,204)
 assert.deepEqual(cookiesFor(changed,jar),{})
 assert.equal(calls.filter(c=>c.path.endsWith('/verify')).length,1)
})
test('PKCE callback selects the correct pending flow ID, persists session cookies, and completes the password update',async()=>{
 clear()
 const flowId='0123456789abcdef0123456789abcdef'
 const jar={[prefix+'-flow-'+flowId+'-code-verifier']:encodeStorage('recovery-verifier/recovery'),[prefix+'-code-verifier']:encodeStorage('wrong-other-verifier')}
 const response=await callback.GET(new NextRequest(url+'/auth/callback?code=auth-code&next=/reset-password&sb_flow_id='+flowId,{headers:{cookie:header(jar)}}))
 assert.equal(response.headers.get('location'),'/reset-password')
 const nextJar=cookiesFor(response,jar)
 assert.equal(nextJar['sopaan-password-recovery'],owner)
 assert.ok(Object.keys(nextJar).some(k=>k===prefix||k.startsWith(prefix+'.')))
 const changed=await password.POST(reset({password:'new-strong-password'},nextJar))
 assert.equal(changed.status,204)
 assert.deepEqual(cookiesFor(changed,nextJar),{})
})
test('missing recovery session, ordinary login PKCE and expired link never authorize password reset',async()=>{
 clear()
 assert.equal((await password.POST(reset({password:'new-strong-password'}))).status,401)
 const jar={[prefix+'-code-verifier']:encodeStorage('recovery-verifier')}
 const response=await callback.GET(new NextRequest(url+'/auth/callback?code=auth-code&next=/reset-password',{headers:{cookie:header(jar)}}))
 assert.equal(response.headers.get('location'),'/reset-password?error=expired')
 assert.equal(cookiesFor(response,jar)['sopaan-password-recovery'],undefined)
 assert.equal((await password.POST(reset({password:'new-strong-password'},cookiesFor(response,jar)))).status,401)
 assert.equal(calls.filter(c=>c.method==='PUT').length,0)
})
