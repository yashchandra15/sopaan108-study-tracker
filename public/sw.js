const store='s108-shell-v2'
const basics=['/offline.html','/focus/tick.js','/dm.woff2','/focus/icon192.png','/focus/room3.svg']
async function guest(){
 const cache=await caches.open(store)
 const res=await fetch('/timer',{credentials:'omit',cache:'reload'})
 if(!res.ok||res.redirected||!res.headers.get('content-type')?.includes('text/html'))return
 const paths=new Set((await res.clone().text()).match(/\/_next\/static\/[\w./%-]+\.(?:css|js)(?:\?[^"' <\\]+)?/g)||[])
 await Promise.all([...paths].map(async path=>{
  if(!await cache.match(path))await cache.add(path)
 }))
 if(paths.size)await cache.put('/timer',res)
}
self.addEventListener('install',e=>e.waitUntil(caches.open(store).then(c=>c.addAll(basics)).then(()=>guest().catch(()=>{})).then(()=>self.skipWaiting())))
self.addEventListener('message',e=>{if(e.data==='cache-guest')e.waitUntil(guest().catch(()=>{}))})
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.delete('s108-shell-v1'),self.clients.claim()])))
async function asset(req){
 const cache=await caches.open(store),range=req.headers.get('range')
 let res=await cache.match(req.url)
 if(!res){
  res=await fetch(req.url,{credentials:'omit'})
  if(res.status===200&&!res.redirected)await cache.put(req.url,res.clone()).catch(()=>{})
 }
 if(!range||!res.ok)return res
 const m=/^bytes=(\d+)-(\d*)$/.exec(range)
 if(!m)return fetch(req)
 const data=await res.arrayBuffer(),a=Number(m[1]),b=Math.min(m[2]?Number(m[2]):Infinity,data.byteLength-1)
 if(a>b)return new Response(null,{status:416})
 return new Response(data.slice(a,b+1),{status:206,headers:{'Content-Type':res.headers.get('Content-Type')||'audio/mpeg','Content-Range':'bytes '+a+'-'+b+'/'+data.byteLength,'Accept-Ranges':'bytes','Content-Length':String(b-a+1)}})
}
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url),path=url.pathname
 if(url.origin!==location.origin||req.method!=='GET')return
 if(req.mode==='navigate'&&!url.search&&['/','/timer','/study-timer','/aesthetic-timer','/20-minute-timer','/25-minute-timer','/pomofocus-alternative','/stopwatch'].includes(path)){
  e.respondWith(fetch(req).catch(async()=>path!=='/'&&await caches.match('/timer')||caches.match('/offline.html')))
 }else if(basics.includes(path)||/^\/focus\/(room\d+(?:\.svg|(?:-sm)?\.webp)|[a-z]+\.mp3)$/.test(path)||path.startsWith('/_next/static/')){
  e.respondWith(asset(req))
 }
})
