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
