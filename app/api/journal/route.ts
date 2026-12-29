import {env} from "cloudflare:workers"
import {identity} from "../../store"

const valid=/^[0-9a-f-]{36}$/
const key=(owner:string,id:string)=>'journal/'+encodeURIComponent(owner)+'/'+id+'.jpg'
export async function GET(request:Request){
 const owner=await identity(), id=new URL(request.url).searchParams.get('id')||''
 if(!owner||!env.BUCKET||!valid.test(id))return new Response(null,{status:404})
 const object=await env.BUCKET.get(key(owner,id))
 if(!object)return new Response(null,{status:404})
 return new Response(object.body,{headers:{'content-type':'image/jpeg','cache-control':'private, no-store','x-content-type-options':'nosniff'}})
}
export async function POST(request:Request){
 const owner=await identity()
 if(!owner||!env.BUCKET)return new Response(null,{status:403})
 if(request.headers.get('content-type')!=='image/jpeg')return new Response(null,{status:415})
 const limit=3*1024*1024
 if(Number(request.headers.get('content-length'))>limit)return new Response(null,{status:413})
 const bytes=new Uint8Array(await request.arrayBuffer())
 if(bytes.length>limit||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return new Response(null,{status:400})
 const id=crypto.randomUUID()
 await env.BUCKET.put(key(owner,id),bytes,{httpMetadata:{contentType:'image/jpeg'}})
 return Response.json({id})
}
export async function DELETE(request:Request){
 const owner=await identity(),id=new URL(request.url).searchParams.get('id')||''
 if(!owner||!env.BUCKET||!valid.test(id))return new Response(null,{status:403})
 await env.BUCKET.delete(key(owner,id))
 return new Response(null,{status:204})
}
