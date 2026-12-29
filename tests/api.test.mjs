import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const require=createRequire(import.meta.url)
const ts=require('typescript')
require.extensions['.ts']=(module,file)=>{
 module._compile(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file)
}
const root=process.cwd()
let session={client:null,user:null}
require.cache[require.resolve(join(root,'lib/supabase/server.ts'))]={exports:{authenticatedClient:async()=>session},loaded:true}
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
let admin
require.cache[require.resolve(join(root,'lib/supabase/admin.ts'))]={exports:{adminClient:()=>admin},loaded:true}
const account=require(join(root,'app/api/account/route.ts'))
const removeAccount=(body={confirmation:'DELETE'},headers={})=>new Request(url+'/api/account',{method:'DELETE',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)})
test('account removal fails closed, ignores foreign IDs, and deletes photos before Auth',async()=>{
 session={client:null,user:null}
 assert.equal((await account.DELETE(removeAccount())).status,401)
 session={client:{auth:{signOut:async()=>({error:null})}},user:{id:owner}}
 assert.equal((await account.DELETE(removeAccount({confirmation:'DELETE',owner:'someone-else'}))).status,400)
 assert.equal((await account.DELETE(removeAccount({confirmation:'delete'}))).status,400)
 assert.equal((await account.DELETE(removeAccount(undefined,{'sec-fetch-site':'cross-site'}))).status,403)
 admin=null
 assert.equal((await account.DELETE(removeAccount())).status,503)
 const paths=[owner+'/nested/old.jpg',owner+'/new.jpg'],seen=[]
 let markerFails=true
 admin={
  async rpc(fn,args){
   assert.deepEqual(args,{account_id:owner})
   seen.push(fn)
   if(fn==='sopaan_begin_account_deletion')return {error:markerFails?{code:'missing'}:null}
   assert.equal(fn,'sopaan_account_journal_keys');return {data:paths.map(name=>({name})),error:null}
  },
  storage:{from(bucket){assert.equal(bucket,'journal');return {async remove(keys){seen.push('storage');assert.deepEqual(keys,paths);paths.length=0;return {error:null}}}}},
  auth:{admin:{async deleteUser(id,soft){seen.push('auth');assert.equal(id,owner);assert.equal(soft,false);assert.equal(paths.length,0);return {error:null}}}}
 }
 assert.equal((await account.DELETE(removeAccount())).status,503)
 assert.deepEqual(seen,['sopaan_begin_account_deletion'])
 markerFails=false
 assert.equal((await account.DELETE(removeAccount())).status,204)
 assert.deepEqual(seen.slice(1),['sopaan_begin_account_deletion','sopaan_account_journal_keys','storage','sopaan_account_journal_keys','auth'])
})
test('account deletion never deletes foreign paths or Auth when storage cleanup fails',async()=>{
 let deleted=false
 admin={
  async rpc(fn){return fn==='sopaan_begin_account_deletion'?{error:null}:{error:null,data:[{name:'other-owner/photo.jpg'}]}},
  storage:{from(){throw Error('must not delete')}},auth:{admin:{deleteUser(){deleted=true}}}
 }
 assert.equal((await account.DELETE(removeAccount())).status,503)
 assert.equal(deleted,false)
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
