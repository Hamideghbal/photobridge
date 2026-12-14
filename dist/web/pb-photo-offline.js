;(()=>{
 if(!/^\/photographer(?:\/|$)/.test(location.pathname))return
 let bridge
 try{bridge=window.photoBridgeQueue||window.top.photoBridgeQueue}catch{return}
 if(!bridge?.offlineKey)return
 performance.setResourceTimingBufferSize(3000)
 if(window===window.top&&navigator.serviceWorker){
  navigator.serviceWorker.register('/pb-photo-shell.js',{scope:'/photographer',updateViaCache:'none'})
   .then(reg=>{
    const worker=reg.active||reg.waiting||reg.installing
    if(!worker)return
    const warm=()=>{
     if(worker.state==='activated')worker.postMessage({warm:performance.getEntriesByType('resource').map(e=>e.name)})
     else if(worker.state!=='redundant')worker.addEventListener('statechange',warm,{once:true})
    }
    if(document.readyState==='complete')warm()
    else window.addEventListener('load',warm,{once:true})
   }).catch(()=>{})
 }
 const network=window.fetch.bind(window)
 const cacheName='pb-photo-data-v1'
 async function snapshot(url,secret,response){
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(secret),c=>c.charCodeAt(0)),'AES-GCM',false,['encrypt','decrypt'])
  const additionalData=new TextEncoder().encode(secret+' '+url)
  const hash=await crypto.subtle.digest('SHA-256',additionalData)
  const id=location.origin+'/offline-data/'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  const cache=await caches.open(cacheName)
  if(response){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const data=await response.arrayBuffer()
   if(data.byteLength>8*1024*1024)return
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,data)
   return cache.put(id,new Response(new Blob([iv,cipher])))
  }
  const saved=await cache.match(id)
  if(!saved)return
  const bytes=await saved.arrayBuffer()
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData},key,bytes.slice(12))
  return new Response(data,{headers:{'Content-Type':'application/json','X-PhotoBridge-Offline':'1'}})
 }
 window.fetch=async(input,init)=>{
  const u=new URL(input.url||input,location.href)
  const headers=new Headers(init?.headers||input.headers)
  if((headers.get('x-photobridge-portal')||'photographer')!=='photographer'||headers.has('x-photobridge-impersonation')||headers.has('authorization'))return network(input,init)
  if(u.origin!==location.origin)return network(input,init)
  if(u.pathname==='/api/auth/logout')await caches.delete(cacheName).catch(()=>{})
  if((init?.method||input.method||'GET').toUpperCase()!=='GET'||
   !/^\/api\/(?:auth\/me$|photographer\/optional-profile$|customer\/(?!events|uploads|order-files)[\w/-]+$)/.test(u.pathname))return network(input,init)
  for(const name of ['_seq','_ctx','_labSwitch','_ts','_'])u.searchParams.delete(name)
  u.searchParams.sort()
  const secret=await bridge.offlineKey().catch(()=>null)
  let response
  try{response=await network(input,init)}
  catch(error){
   if(!secret||error.name==='AbortError'||(init?.signal||input.signal)?.aborted)throw error
   const saved=await snapshot(u.href,secret).catch(()=>null)
   if(!saved||secret!==await bridge.offlineKey())throw error
   return saved
  }
  if(response.status===401||response.status===403&&u.pathname==='/api/auth/me')await caches.delete(cacheName).catch(()=>{})
  if(secret&&response.status===200&&!response.redirected&&/application\/json/i.test(response.headers.get('content-type'))){
   void snapshot(u.href,secret,response.clone()).catch(()=>{})
  }
  return response
 }
})()
