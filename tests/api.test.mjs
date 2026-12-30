import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const require=createRequire(import.meta.url)
const ts=require('typescript')
require.extensions['.ts']=(module,file)=>{
 module._compile(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,file)
}
const root=process.cwd()
let session={client:null,user:null},callbackClient=null
require.cache[require.resolve(join(root,'lib/supabase/server.ts'))]={exports:{authenticatedClient:async()=>session,serverClient:async()=>callbackClient},loaded:true}
const {PUT}=require(join(root,'app/api/planner/route.ts'))
const journal=require(join(root,'app/api/journal/route.ts'))
const model=require(join(root,'app/model.ts'))
const owner='8be650d4-6c02-46f0-9d25-3dd88cbba759'
const photoId='f1b6617f-9c7c-4769-992b-dcaef3b95b34'
const plan=model.seed('2026-12-29')
plan.habits=model.starterHabits('2026-12-29',plan.items)
const url='https://example.invalid'
const put=(version,data=plan)=>new Request(url+'/api/planner',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({version,data})})
test('Sopaan108 API routes enforce authenticated ownership and version checks',async()=>{
 session={client:null,user:null}
 assert.equal((await PUT(put(1))).status,401)
 assert.equal((await journal.GET(new Request(url+'/api/journal?id='+photoId))).status,404)
 let dbVersion=1,stored=null,queryFilters={},storedImages=new Map()
 const client={
  from(table){
   assert.equal(table,'plans')
   return {update(values){
    queryFilters={}
    const query={
     eq(k,v){queryFilters[k]=v;return query},
     select(){return query},
     async maybeSingle(){
      assert.equal(queryFilters.owner,owner)
      if(queryFilters.version!==dbVersion)return {data:null,error:null}
      stored=values.data;dbVersion=values.version
      return {data:{version:dbVersion},error:null}
     }
    }
    return query
   }}
  },
  storage:{from(bucket){
   assert.equal(bucket,'journal')
   return {
    async upload(path,bytes){assert.ok(path.startsWith(owner+'/'));storedImages.set(path,bytes);return {error:null}},
    async download(path){assert.ok(path.startsWith(owner+'/'));const bytes=storedImages.get(path);return {data:bytes?new Blob([bytes]):null,error:null}},
    async remove(paths){for(const path of paths){assert.ok(path.startsWith(owner+'/'));storedImages.delete(path)}return {error:null}}
   }
  }}
 }
 session={client,user:{id:owner}}
 assert.equal((await PUT(put(1))).status,204)
 assert.deepEqual(stored,plan)
 assert.equal(dbVersion,2)
 assert.equal((await PUT(put(1))).status,409)
 assert.equal((await PUT(put(2,{items:[]}))).status,400)
 assert.equal((await PUT(new Request(url+'/api/planner',{method:'PUT',headers:{'Content-Type':'application/json'},body:'invalid'}))).status,400)
 const jpeg=new Uint8Array([255,216,255,217])
 const image=await journal.POST(new Request(url+'/api/journal',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:jpeg}))
 assert.equal(image.status,200)
 const id=(await image.json()).id
 const request=new Request(url+'/api/journal?id='+id)
 assert.equal((await journal.GET(request)).status,200)
 assert.equal((await journal.DELETE(request)).status,204)
 assert.equal((await journal.GET(request)).status,404)
 assert.equal((await journal.GET(new Request(url+'/api/journal?id=../foo'))).status,404)
})

const {POST:createPlan}=require(join(root,'app/api/planner/route.ts'))
test('onboarding creates only own account plan and cannot overwrite an existing plan',async()=>{
 const create=(primaryGoal,examDate)=>new Request(url+'/api/planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({primaryGoal,examDate,owner:'other-user'})})
 session={client:null,user:null}
 assert.equal((await createPlan(create({kind:'gate'},'2027-02-06'))).status,401)
 let stored
 const client={from(table){assert.equal(table,'plans');return {async upsert(row,options){
  assert.equal(row.owner,owner)
  assert.deepEqual(options,{onConflict:'owner',ignoreDuplicates:true})
  stored??=row.data
  return {error:null}
 }}}}
 session={client,user:{id:owner,user_metadata:{full_name:'Test Student'}}}
 assert.equal((await createPlan(create({kind:'custom',name:'CAT'},'2027-11-30'))).status,204)
 assert.equal(stored.name,'Test Student')
 assert.deepEqual(stored.items,[])
 assert.equal((await createPlan(create({kind:'gate'},'2027-02-06'))).status,204)
 assert.equal(stored.primaryGoal.kind,'custom')
 assert.equal((await createPlan(create({kind:'custom',name:''},'2027-11-30'))).status,400)
})
let admin,clearedDeletion=0
require.cache[require.resolve(join(root,'lib/supabase/admin.ts'))]={exports:{adminClient:()=>admin},loaded:true}
require.cache[require.resolve(join(root,'lib/supabase/deletion-session.ts'))]={exports:{clearDeletedSession:async()=>{clearedDeletion++}},loaded:true}
const account=require(join(root,'app/api/account/route.ts'))
const removeAccount=(body={confirmation:'DELETE'},headers={})=>new Request(url+'/api/account',{method:'DELETE',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)})
const freshSession=(method='password',age=0)=>({client:{auth:{signOut:async()=>({error:null}),getClaims:async()=>({data:{claims:{sub:owner,iat:Math.floor(Date.now()/1000),amr:[{method,timestamp:Math.floor(Date.now()/1000)-age}]}},error:null})}},user:{id:owner}})
const other='other-owner'
function deletionFixture({paths=[owner+'/nested/old.jpg',owner+'/new.jpg'],ready=true,markerFails=false,failRemove=false,failAuth=false}={}){
 const files=new Set([...paths,other+'/photo.jpg']), users=new Set([owner,other]),seen=[]
 const state={ready,markerFails,failRemove,failAuth,foreign:false}
 const fixture={
  async rpc(fn,args){
   seen.push(fn)
   if(fn==='sopaan_account_deletion_ready')return {data:state.ready,error:state.ready?null:{code:'PGRST202'}}
   assert.deepEqual(args,{account_id:owner})
   if(fn==='sopaan_begin_account_deletion')return {error:state.markerFails?{code:'42501'}:null}
   assert.equal(fn,'sopaan_account_journal_keys')
   return {data:[...files].filter(p=>state.foreign||p.startsWith(owner+'/')).map(name=>({name})),error:null}
  },
  storage:{from(bucket){assert.equal(bucket,'journal');return {async remove(keys){seen.push('storage');if(state.failRemove)return {error:{code:'storage_error'}};for(const key of keys){assert.ok(key.startsWith(owner+'/'));files.delete(key)}return {error:null}}}}},
  auth:{admin:{async getUserById(id){assert.equal(id,owner);return users.has(id)?{data:{user:{id}},error:null}:{data:{user:null},error:{code:'user_not_found',status:404}}},async deleteUser(id,soft){seen.push('auth');assert.equal(id,owner);assert.equal(soft,false);assert.ok(![...files].some(p=>p.startsWith(owner+'/')));if(state.failAuth)return {error:{code:'delete_failed'}};users.delete(id);return {error:null}}}}
 }
 return {fixture,files,users,seen,state}
}
test('account removal rejects expired and stale sessions, foreign IDs and cross-site requests',async()=>{
 session={client:null,user:null}
 assert.equal((await account.DELETE(removeAccount())).status,401)
 session=freshSession()
 assert.equal((await account.DELETE(removeAccount({confirmation:'DELETE',owner:other}))).status,400)
 assert.equal((await account.DELETE(removeAccount({confirmation:'delete'}))).status,400)
 assert.equal((await account.DELETE(removeAccount(undefined,{'sec-fetch-site':'cross-site'}))).status,403)
 session=freshSession('password',901)
 assert.equal((await account.DELETE(removeAccount())).status,428)
 session=freshSession('token_refresh')
 assert.equal((await account.DELETE(removeAccount())).status,428)
 session=freshSession()
 admin=null
 assert.equal((await account.DELETE(removeAccount())).status,503)
})
test('account removal fails closed before mutation when database migration or permissions are missing',async()=>{
 session=freshSession()
 const f=deletionFixture({ready:false});admin=f.fixture
 const res=await account.DELETE(removeAccount())
 assert.equal(res.status,503)
 assert.equal((await res.json()).code,'MIGRATION_REQUIRED')
 assert.deepEqual(f.seen,['sopaan_account_deletion_ready'])
 f.state.ready=true;f.state.markerFails=true
 assert.equal((await account.DELETE(removeAccount())).status,503)
 assert.equal(f.users.size,2);assert.equal(f.files.size,3)
 assert.ok(!f.seen.includes('auth'))
})
test('password and Google sessions delete own photos before auth and leave another user untouched',async()=>{
 for(const method of ['password','oauth']){
  session=freshSession(method)
  const f=deletionFixture();admin=f.fixture
  const previous=clearedDeletion
  assert.equal((await account.DELETE(removeAccount())).status,204)
  assert.deepEqual(f.seen,['sopaan_account_deletion_ready','sopaan_begin_account_deletion','sopaan_account_journal_keys','storage','sopaan_account_journal_keys','auth'])
  assert.deepEqual([...f.files],[other+'/photo.jpg']);assert.deepEqual([...f.users],[other])
  assert.equal(clearedDeletion,previous+1)
 }
})
test('account deletion refuses foreign paths, safely retries storage and auth failures',async()=>{
 session=freshSession()
 const f=deletionFixture();admin=f.fixture
 f.state.foreign=true;assert.equal((await account.DELETE(removeAccount())).status,503)
 assert.ok(!f.seen.includes('storage'));assert.ok(!f.seen.includes('auth'))
 f.state.foreign=false;f.state.failRemove=true;assert.equal((await account.DELETE(removeAccount())).status,503)
 assert.ok(!f.seen.includes('auth'));assert.equal(f.files.size,3)
 f.state.failRemove=false;f.state.failAuth=true;assert.equal((await account.DELETE(removeAccount())).status,503)
 assert.equal(f.files.size,1);assert.equal(f.users.size,2)
 f.state.failAuth=false;assert.equal((await account.DELETE(removeAccount())).status,204)
 assert.deepEqual([...f.users],[other])
})

let cookieValue,cleared
require.cache[require.resolve('next/headers')]={exports:{cookies:async()=>({get:()=>cookieValue?{value:cookieValue}:undefined,set(name,value,options){assert.equal(name,'sopaan-password-recovery');assert.equal(options.maxAge,0);cleared=true;cookieValue=undefined}})},loaded:true}
const passwordApi=require(join(root,'app/api/auth/password/route.ts'))
const reset=(password,headers={})=>new Request(url+'/api/auth/password',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({password})})
test('password update requires the signed-in recovery account and clears the recovery state',async()=>{
 const updates=[]
 session={client:{auth:{async updateUser(input){updates.push(input.password);return {error:null}},async signOut(){return {error:null}}}},user:{id:owner}}
 cookieValue=undefined
 assert.equal((await passwordApi.POST(reset('new-strong-password'))).status,401)
 cookieValue='other-user'
 assert.equal((await passwordApi.POST(reset('new-strong-password'))).status,401)
 cookieValue=owner
 assert.equal((await passwordApi.POST(reset('new-strong-password',{'sec-fetch-site':'cross-site'}))).status,403)
 assert.equal((await passwordApi.POST(reset('tiny'))).status,400)
 assert.equal((await passwordApi.POST(reset('new-strong-password'))).status,204)
 assert.deepEqual(updates,['new-strong-password'])
 assert.equal(cleared,true)
 assert.equal((await passwordApi.POST(reset('another-password'))).status,401)
})

test('universal onboarding stores only selected goals, preserves each owner and persists active selection',async()=>{
 const otherOwner='9be650d4-6c02-46f0-9d25-3dd88cbba759'
 const db=new Map()
 const client={from(table){assert.equal(table,'plans');return {
  async upsert(row){if(!db.has(row.owner))db.set(row.owner,{data:row.data,version:row.version});return {error:null}},
  update(value){const filter={};const q={eq(k,v){filter[k]=v;return q},select(){return q},async maybeSingle(){const row=db.get(filter.owner);if(!row||row.version!==filter.version)return {data:null,error:null};db.set(filter.owner,value);return {data:{version:value.version},error:null}}};return q}
 }}}
 const create=(goals)=>new Request(url+'/api/planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({goals,owner:otherOwner})})
 const draft=(kind,name=model.goalNames[kind])=>({...model.newGoalDraft(kind),name,targetDate:'2027-11-30'})
 session={client,user:{id:owner}}
 assert.equal((await createPlan(create([draft('upsc'),draft('ssc')]))).status,204)
 session={client,user:{id:otherOwner}}
 assert.equal((await createPlan(create([draft('custom','History exam')]))).status,204)
 const otherBefore=JSON.stringify(db.get(otherOwner))
 session={client,user:{id:owner}}
 const p=db.get(owner).data
 assert.deepEqual(p.goals.map(g=>g.kind),['upsc','ssc']);assert.deepEqual(p.items,[])
 const switched=model.selectPreparationGoal(p,p.goals[1].id)
 assert.equal((await PUT(put(1,switched))).status,204)
 assert.equal(model.selectedGoal(db.get(owner).data).kind,'ssc')
 assert.equal(JSON.stringify(db.get(otherOwner)),otherBefore)
})

test('NABARD onboarding persists all topics and separate users never share completion state',async()=>{
 const secondOwner='9be650d4-6c02-46f0-9d25-3dd88cbba759'
 const db=new Map()
 const client={from(table){assert.equal(table,'plans');return {
  async upsert(row){if(!db.has(row.owner))db.set(row.owner,{data:row.data,version:row.version});return {error:null}},
  update(value){const filter={};const q={eq(k,v){filter[k]=v;return q},select(){return q},async maybeSingle(){const row=db.get(filter.owner);if(!row||row.version!==filter.version)return {data:null,error:null};db.set(filter.owner,value);return {data:{version:value.version},error:null}}};return q}
 }}}
 const create=()=>new Request(url+'/api/planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({goals:[model.newGoalDraft('nabard')]})})
 for(const id of [owner,secondOwner]){
  session={client,user:{id}}
  assert.equal((await createPlan(create())).status,204)
  assert.equal(db.get(id).data.items.length,128)
 }
 const first=db.get(owner).data
 const finished={...first,items:first.items.map((i,k)=>k===0?{...i,done:'2026-12-30'}:i)}
 session={client,user:{id:owner}}
 assert.equal((await PUT(put(1,finished))).status,204)
 assert.equal(model.examProgress(db.get(owner).data).completed,1)
 assert.equal(model.examProgress(db.get(secondOwner).data).completed,0)
 assert.equal((await PUT(put(1,first))).status,409)
 assert.equal((await createPlan(create())).status,204)
 assert.equal(model.examProgress(db.get(owner).data).completed,1)
})

test('GATE CSE onboarding and revision/PYQ persistence are user-isolated and version checked',async()=>{
 const secondOwner='9be650d4-6c02-46f0-9d25-3dd88cbba759',db=new Map()
 const client={from(table){assert.equal(table,'plans');return {
  async upsert(row){if(!db.has(row.owner))db.set(row.owner,{data:row.data,version:row.version});return {error:null}},
  update(value){const filter={};const q={eq(k,v){filter[k]=v;return q},select(){return q},async maybeSingle(){const row=db.get(filter.owner);if(!row||row.version!==filter.version)return {data:null,error:null};db.set(filter.owner,value);return {data:{version:value.version},error:null}}};return q}
 }}}
 const create=()=>new Request(url+'/api/planner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({goals:[model.newGoalDraft('gate-cse'),model.newGoalDraft('nabard')],owner:secondOwner})})
 for(const id of [owner,secondOwner]){
  session={client,user:{id}}
  assert.equal((await createPlan(create())).status,204)
  assert.equal(db.get(id).data.items.length,281)
  assert.equal(model.examProgress(db.get(id).data).total,153)
 }
 const p=db.get(owner).data,goal=model.selectedGoal(p),topic=p.items[0]
 const item={...topic,done:'2026-12-30',notes:'Personal note',topicDetails:{...topic.topicDetails,lecture:true}}
 const updated={...p,items:[...p.items.map(i=>i.id===topic.id?item:i),{...model.blank('PYQ',goal.id,'2026-12-30','pyq-test'),title:'My practice',group:topic.group,relatedTopicId:topic.id,pyq:{year:2025,paper:'CS1',correct:4,incorrect:1,skipped:2,bookmarks:'Q3',mistakeNotes:'Misread'}},...([1,3,7,15,30].map(n=>({...model.blank('Revision',goal.id,model.shift(item.done,n),'review-'+n),title:item.title,group:item.group,revisionOf:item.id})))]}
 session={client,user:{id:owner}}
 assert.equal((await PUT(put(1,updated))).status,204)
 assert.equal(model.examProgress(db.get(owner).data).completed,1)
 assert.equal(db.get(owner).data.items.filter(i=>i.revisionOf===topic.id).length,5)
 assert.equal(db.get(owner).data.items.find(i=>i.id==='pyq-test').pyq.correct,4)
 assert.equal(model.examProgress(db.get(secondOwner).data).completed,0)
 assert.equal((await PUT(put(1,p))).status,409)
 assert.equal((await createPlan(create())).status,204)
 assert.equal(model.examProgress(db.get(owner).data).completed,1)
})

const {NextRequest}=require('next/server')
const callback=require(join(root,'app/auth/callback/route.ts'))
test('recovery callback handles valid PKCE, refuses normal sessions and expires invalid links',async()=>{
 const valid={data:{user:{id:owner},session:{access_token:'test'},redirectType:'recovery'},error:null}
 callbackClient={auth:{exchangeCodeForSession:async()=>valid}}
 let result=await callback.GET(new NextRequest(url+'/auth/callback?code=valid&next=/reset-password'))
 assert.equal(result.headers.get('location'),'/reset-password')
 assert.equal(result.cookies.get('sopaan-password-recovery').value,owner)
 valid.data.redirectType=null
 result=await callback.GET(new NextRequest(url+'/auth/callback?code=normal&next=/reset-password'))
 assert.equal(result.headers.get('location'),'/reset-password?error=expired')
 assert.equal(result.cookies.get('sopaan-password-recovery'),undefined)
 assert.equal((await callback.GET(new NextRequest(url+'/auth/callback?code=normal'))).headers.get('location'),'/')
 valid.error={code:'bad_code_verifier'}
 assert.equal((await callback.GET(new NextRequest(url+'/auth/callback?code=expired&next=/reset-password'))).headers.get('location'),'/reset-password?error=expired')
})
test('cross-browser recovery hash is not consumed by GET; verified POST is one-time and session-bound',async()=>{
 const hash='a'.repeat(64)
 let attempts=0
 callbackClient={auth:{async verifyOtp(input){
  attempts++;assert.deepEqual(input,{token_hash:hash,type:'recovery'})
  return attempts===1?{data:{user:{id:owner},session:{access_token:'test'}},error:null}:{data:{user:null,session:null},error:{code:'otp_expired'}}
 }}}
 const link=new NextRequest(url+'/auth/callback?type=recovery&token_hash='+hash)
 let result=await callback.GET(link)
 assert.equal(result.headers.get('location'),'/reset-password/confirm?token_hash='+hash)
 assert.equal(result.headers.get('referrer-policy'),'no-referrer')
 assert.equal(attempts,0)
 const post=(token_hash,headers={})=>new NextRequest(url+'/auth/callback',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',origin:url,...headers},body:new URLSearchParams({token_hash})})
 assert.equal((await callback.POST(post(hash,{origin:'https://other.invalid'}))).headers.get('location'),'/reset-password?error=expired')
 assert.equal((await callback.POST(post(hash,{'sec-fetch-site':'cross-site'}))).headers.get('location'),'/reset-password?error=expired')
 assert.equal((await callback.POST(post('invalid'))).headers.get('location'),'/reset-password?error=expired')
 assert.equal(attempts,0)
 result=await callback.POST(post(hash))
 assert.equal(result.status,303)
 assert.equal(result.headers.get('location'),'/reset-password')
 assert.equal(result.cookies.get('sopaan-password-recovery').value,owner)
 result=await callback.POST(post(hash))
 assert.equal(result.headers.get('location'),'/reset-password?error=expired')
 assert.equal(result.cookies.get('sopaan-password-recovery'),undefined)
 assert.equal(attempts,2)
})
