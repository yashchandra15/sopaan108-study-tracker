const store='s108-shell-v1'
self.addEventListener('install',event=>event.waitUntil(caches.open(store).then(cache=>cache.addAll(['/offline.html','/focus/tick.js','/dm.woff2','/focus/icon192.png'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(url.origin!==location.origin||req.method!=='GET')return
 // Never persist an authenticated route, API response, journal or user plan in Cache Storage.
 if(req.mode==='navigate'&&url.pathname==='/'&&!url.search){
  event.respondWith(fetch(req).catch(()=>caches.match('/offline.html')))
 }else if(['/dm.woff2','/focus/icon192.png','/focus/tick.js'].includes(url.pathname)){
  event.respondWith(caches.match(req).then(hit=>hit||fetch(req)))
 }
})
