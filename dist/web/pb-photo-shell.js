// Only public application code and the SPA entry point belong in this cache.
const shell='pb-photo-shell-v1'
const entry='/photographer'
function asset(u){
 return u.origin===location.origin && !u.searchParams.has('token') &&
 /^\/(?:assets\/|fonts\/|photobridge-|customer-crm-|pb-)[\w./-]+\.(?:css|js|woff2?|ttf)$/i.test(u.pathname)
}
async function load(request,key,html){
 const cache=await caches.open(shell)
 let response
 try{response=await fetch(request)}
 catch(error){
  const saved=await cache.match(key,{ignoreVary:true})
  if(saved)return saved
  throw error
 }
 const type=response.headers.get('content-type')||''
 if(response.status===200&&!response.redirected&&(html?/text\/html/i:/javascript|text\/css|font|woff/i).test(type)){
  await cache.put(key,response.clone()).catch(()=>{})
 }
 return response
}
self.addEventListener('install',event=>event.waitUntil(load(entry,entry,true).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url)
 if(r.method!=='GET'||u.origin!==location.origin)return
 if(r.mode==='navigate'&&/^\/photographer(?:\/|$)/.test(u.pathname)){
  event.respondWith(load(r,entry,true))
 }else if(asset(u))event.respondWith(load(r,r.url,false))
})
// The first document started loading before activation.
self.addEventListener('message',event=>{
 if(!Array.isArray(event.data?.warm))return
 event.waitUntil((async()=>{
  const cache=await caches.open(shell)
  const urls=[...new Set(event.data.warm)].filter(url=>asset(new URL(url))).slice(0,600)
  await Promise.all(Array.from({length:5},async()=>{
   while(urls.length){
    const url=urls.pop()
    try{if(!await cache.match(url))await load(url,url,false)}catch{}
   }
  }))
 })())
})
