// Only public application code and the SPA entry point belong in this cache.
const shell='pb-photo-shell-v1'
const scope=new URL(self.registration.scope).pathname
const entry=scope==='/customer-crm.html'?scope+'?portal=photographer':scope==='/equipment-rental/book'?scope+'?pbDesktopContent=1&pbDesktopFrameStore=1':'/photographer'
function asset(u){
 return u.origin===location.origin && !u.searchParams.has('token') &&
 /^\/(?:assets\/|fonts\/|photobridge-|lab-marketer[\w-]*|customer-crm-|customer-calendar|pb-)[\w./-]+\.(?:css|js|woff2?|ttf)$/i.test(u.pathname)
}
async function load(request,key,html){
 const cache=await caches.open(shell)
 const saved=await cache.match(key,{ignoreVary:true})
 // Immutable versioned code is safe to use immediately. Navigation uses a
 // bounded network-first request, including the body, to preserve revision checks.
 if(!html&&saved&&new URL(typeof request==='string'?request:request.url,location.origin).search)return saved
 let response
 try{
  const controller=AbortSignal.timeout(saved?3500:15000);
  response=await fetch(request,{cache:'no-store',signal:controller});
  if(response.status>=500||[408,429].includes(response.status))throw new Error('temporarily_unavailable');
  const type=response.headers.get('content-type')||''
  if(response.status===200&&!response.redirected&&(html?/text\/html/i:/javascript|text\/css|font|woff/i).test(type)){
   const bytes=await response.arrayBuffer()
   response=new Response(bytes,{status:response.status,statusText:response.statusText,headers:response.headers})
   await cache.put(key,response.clone()).catch(()=>{})
  }
 }catch(error){
  if(saved)return saved
  throw error
 }
 return response
}
self.addEventListener('install',event=>event.waitUntil(load(entry,entry,true).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url)
 if(r.method!=='GET'||u.origin!==location.origin)return
 if(r.mode==='navigate'&&(
  scope==='/photographer'&&/^\/photographer(?:\/|$)/.test(u.pathname)||
  u.pathname===scope&&(u.searchParams.get('portal')==='photographer'||u.searchParams.get('pbDesktopFrameStore')==='1')
 )){
  event.respondWith(load(r,entry,true))
 }else if(asset(u))event.respondWith(load(r,r.url,false))
})
// The first document started loading before activation.
self.addEventListener('message',event=>{
 if(!Array.isArray(event.data?.warm))return
 event.waitUntil((async()=>{
  const cache=await caches.open(shell)
  const urls=[...new Set(event.data.warm)].filter(url=>asset(new URL(url)))
  await Promise.all(Array.from({length:5},async()=>{
   while(urls.length){
    const url=urls.pop()
    try{if(!await cache.match(url))await load(url,url,false)}catch{}
   }
  }))
 })())
})
