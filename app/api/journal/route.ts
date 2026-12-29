import {authenticatedClient} from '../../../lib/supabase/server'
export const runtime='nodejs'
const valid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const bucket='journal'
const key=(owner:string,id:string)=>owner+'/'+id+'.jpg'
const noCache={'cache-control':'private, no-store','x-content-type-options':'nosniff'}
export async function GET(request:Request){
 const {client,user}=await authenticatedClient(), id=new URL(request.url).searchParams.get('id')||''
 if(!client||!user||!valid.test(id))return new Response(null,{status:404,headers:noCache})
 const {data,error}=await client.storage.from(bucket).download(key(user.id,id))
 if(error||!data)return new Response(null,{status:404,headers:noCache})
 return new Response(data,{headers:{...noCache,'content-type':'image/jpeg'}})
}
export async function POST(request:Request){
 const {client,user}=await authenticatedClient()
 if(!client||!user)return new Response(null,{status:401})
 if(request.headers.get('content-type')!=='image/jpeg')return new Response(null,{status:415})
 const limit=3*1024*1024
 if(Number(request.headers.get('content-length'))>limit)return new Response(null,{status:413})
 const bytes=new Uint8Array(await request.arrayBuffer())
 if(bytes.length>limit)return new Response(null,{status:413})
 if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return new Response(null,{status:400})
 const id=crypto.randomUUID()
 const {error}=await client.storage.from(bucket).upload(key(user.id,id),bytes,{contentType:'image/jpeg',cacheControl:'0',upsert:false})
 if(error){console.error('Journal upload failed',error.name);return new Response(null,{status:500})}
 return Response.json({id},{headers:noCache})
}
export async function DELETE(request:Request){
 const {client,user}=await authenticatedClient(),id=new URL(request.url).searchParams.get('id')||''
 if(!client||!user)return new Response(null,{status:401})
 if(!valid.test(id))return new Response(null,{status:400})
 const {error}=await client.storage.from(bucket).remove([key(user.id,id)])
 if(error){console.error('Journal delete failed',error.name);return new Response(null,{status:500})}
 return new Response(null,{status:204})
}
