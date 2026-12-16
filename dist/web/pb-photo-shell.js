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
 // Versioned static assets are immutable for this URL. Avoid waiting for
 // dozens of slow network requests when the matching asset is already local.
 if(!html&&saved&&new URL(typeof request==='string'?request:request.url,location.origin).search)return saved
 try{
  const controller=AbortSignal.timeout(saved?3500:12000)
  const response=await fetch(request,{cache:'no-store',signal:controller})
  if(response.status>=500||[408,425,429].includes(response.status))throw new Error('temporarily_unavailable')
  const type=response.headers.get('content-type')||''
  if(response.status===200&&!response.redirected&&(html?/text\/html/i:/javascript|text\/css|font|woff/i).test(type)){
   // Complete the body before replacing a good snapshot. A response whose
   // headers arrived but body stalled must not poison the public shell cache.
   const bytes=await response.clone().arrayBuffer()
   if(!bytes.byteLength||controller.aborted)throw new Error('incomplete_shell')
   await cache.put(key,response.clone()).catch(()=>{})
  }else if(response.ok&&!response.redirected)throw new Error('invalid_shell')
  return response
 }catch(error){
  if(saved)return saved
  throw error
 }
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
