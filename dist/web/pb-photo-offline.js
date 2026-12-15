;(()=>{
 const params=new URLSearchParams(location.search)
 const crm=location.pathname==='/customer-crm.html'&&params.get('portal')==='photographer'
 const storeFrame=location.pathname==='/equipment-rental/book'&&params.get('pbDesktopFrameStore')==='1'
 if(!crm&&!storeFrame&&!/^\/photographer(?:\/|$)/.test(location.pathname))return
 let bridge
 try{bridge=window.photoBridgeQueue||window.top.photoBridgeQueue}catch{return}
 if(!bridge?.offlineKey)return
 performance.setResourceTimingBufferSize(3000)
 if((window===window.top||crm||storeFrame)&&navigator.serviceWorker){
  const scope=crm||storeFrame?location.pathname:'/photographer'
  navigator.serviceWorker.register('/pb-photo-shell.js',{scope,updateViaCache:'none'})
   .then(reg=>{
    const worker=reg.active||reg.waiting||reg.installing
    if(!worker)return
    const warm=()=>{
     if(worker.state==='activated')worker.postMessage({warm:performance.getEntriesByType('resource').map(e=>e.name)})
     else if(worker.state!=='redundant')worker.addEventListener('statechange',warm,{once:true})
    }
    if(document.readyState==='complete')warm()
    else if(document.readyState==='interactive'){warm();window.addEventListener('load',warm,{once:true})}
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
  if(response===null)return cache.delete(id)
  if(response){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const data=await response.arrayBuffer()
   if(data.byteLength>64*1024*1024)return
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,data)
   return cache.put(id,new Response(new Blob([iv,cipher])))
  }
  const saved=await cache.match(id)
  if(!saved)return
  const bytes=await saved.arrayBuffer()
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData},key,bytes.slice(12))
  return new Response(data,{headers:{'Content-Type':'application/json','X-PhotoBridge-Offline':'1'}})
 }
 const read=(key,secret)=>snapshot(key,secret).catch(()=>null)
 const store=(key,secret,res)=>snapshot(key,secret,res).catch(()=>{})
 const offline=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json','X-PhotoBridge-Offline':'1'}})
 const labsURL=location.origin+'/api/customer/labs'
 const homeURL=location.origin+'/api/customer/home'
 const choice=labsURL+'#offline-selection'
 const forLab=(url,id)=>url+'?_lab='+encodeURIComponent(id)
 async function localLab(secret){
  return (await (await read(choice,secret))?.json())?.id
 }
 // This choice only changes the local view. The native queue always supplies its own lab ID.
 async function selectLab(id,secret){
  const labs=await (await read(labsURL,secret))?.json()
  const member=labs?.memberships?.find(m=>m.id===id&&m.active&&!m.suspended&&!m.service_only)
  const home=await (await read(forLab(homeURL,id),secret))?.json()
  if(!member||home?.lab?.id!==id||secret!==await bridge.offlineKey())return null
  await snapshot(choice,secret,offline({id}))
  return offline({ok:true,lab:home.lab,offline:true})
 }
 // The gallery API issues short-lived download URLs. Associate only its preview URLs
 // with stable media IDs and keep the bytes encrypted with the same session key.
 const previews=new Map(),saving=new Set()
 function registerGallery(data,secret){
  for(const item of data?.media||[]){
   if(!item.id||!item.url)continue
   const url=new URL(item.url,location.origin)
   if(url.origin!==location.origin||!url.pathname.startsWith('/api/public-download/'))continue
   previews.set(url.href,{secret,id:location.origin+'/preview/'+encodeURIComponent(item.id)})
  }
 }
 async function imageEvent(event){
  const image=event.target
  if(!(image instanceof HTMLImageElement))return
  const url=image.currentSrc||image.src,meta=previews.get(url)
  if(!meta||await bridge.offlineKey()!==meta.secret)return
  const {secret,id}=meta
  if(event.type==='load'){
   if(saving.has(id))return
   saving.add(id)
   try{
    if(await read(id,secret))return
    const res=await network(url,{cache:'force-cache'})
    if(res.ok&&/^image\/(jpeg|webp|png|avif|gif)/i.test(res.headers.get('content-type'))){
     await snapshot(id,secret,new Response(await (await res.blob()).arrayBuffer()))
    }
   }finally{saving.delete(id)}
  }else{
   const saved=await read(id,secret)
   if(!saved||await bridge.offlineKey()!==secret||(image.currentSrc||image.src)!==url)return
   const blob=URL.createObjectURL(new Blob([await saved.arrayBuffer()],{type:'image/jpeg'}))
   image.addEventListener('load',()=>URL.revokeObjectURL(blob),{once:true})
   image.src=blob
  }
 }
 for(const type of ['load','error'])document.addEventListener(type,event=>void imageEvent(event).catch(()=>{}),true)
 window.fetch=async(input,init)=>{
  const u=new URL(input.url||input,location.href)
  const headers=new Headers(init?.headers||input.headers)
  if(u.origin!==location.origin||(headers.get('x-photobridge-portal')||'photographer')!=='photographer'||headers.has('x-photobridge-impersonation')||headers.has('authorization'))return network(input,init)
  // Generic portal probes can return null while the photographer is signed in.
  if(u.pathname==='/api/auth/me'&&headers.get('x-photobridge-portal')!=='photographer')return network(input,init)
  const method=(init?.method||input.method||'GET').toUpperCase()
  if(u.pathname==='/api/auth/logout'){previews.clear();await caches.delete(cacheName).catch(()=>{})}
  const select=method==='POST'&&u.pathname.match(/^\/api\/customer\/labs\/([\w-]+)\/select$/)
  if(!select&&(method!=='GET'||!/^\/api\/(?:crm\/[\w/-]+$|auth\/me$|photographer\/(?:navigation-tabs|optional-profile)$|public\/(?:appearance|video-guides)$|customer\/(?!events|uploads|order-files)[\w/-]+$)/.test(u.pathname)))return network(input,init)
  for(const name of ['_seq','_ctx','_labSwitch','_ts','_prefetch','_'])u.searchParams.delete(name)
  u.searchParams.sort()
  const secret=await bridge.offlineKey().catch(()=>null)
  const signal=init?.signal||input.signal
  const gallery=u.pathname.startsWith('/api/customer/client-galleries/')
  const base=u.origin+u.pathname
  let response
  try{
   if(secret&&!navigator.onLine)throw new TypeError('offline')
   response=await network(input,init)
  }catch(error){
   if(!secret||signal?.aborted||error.name==='AbortError')throw error
   if(select){
    const selected=await selectLab(select[1],secret)
    if(!selected)throw error
    return selected
   }
   const id=await localLab(secret)
   let key=u.href
   if(id&&[homeURL,location.origin+'/api/customer/orders'].includes(base)&&!u.search)key=forLab(base,id)
   let saved=await read(key,secret)
   if(base===labsURL&&!saved)saved=await read(labsURL,secret)
   if(!saved&&base===homeURL&&u.searchParams.get('_lab')){
    const candidate=await read(homeURL,secret)
    if(candidate&&(await candidate.clone().json())?.lab?.id===u.searchParams.get('_lab'))saved=candidate
   }
   if(!saved||secret!==await bridge.offlineKey()||signal?.aborted)throw error
   if(base===labsURL&&id){
    const data=await saved.json()
    return offline({...data,activeLabId:id,memberships:data.memberships.map(m=>({...m,selected:m.id===id}))})
   }
   if(gallery)registerGallery(await saved.clone().json(),secret)
   return saved
  }
  if(response.status===401||response.status===403){
   if(u.pathname==='/api/auth/me'){previews.clear();await caches.delete(cacheName).catch(()=>{})}
   else if(secret){
    await store(u.href,secret,null)
    if(select)await store(forLab(homeURL,select[1]),secret,null)
    if(base===labsURL)await store(labsURL,secret,null)
   }
   return response
  }
  if(!secret||response.status!==200||response.redirected||!/application\/json/i.test(response.headers.get('content-type')))return response
  try{
   if(select){
    const selected=await response.clone().json()
    if(selected?.ok&&selected.lab?.id===select[1])await store(choice,secret,offline({id:select[1]}))
    return response
   }
   if(u.pathname==='/api/auth/me'){
    const identity=await response.clone().json()
    if(!identity?.user){previews.clear();await caches.delete(cacheName);return response}
   }
   const keys=new Set([u.href])
   if(base===homeURL||base===labsURL||gallery){
    const data=await response.clone().json()
    if(base===homeURL&&data?.lab?.id){
     keys.add(forLab(homeURL,data.lab.id))
     if(!u.search)await store(choice,secret,offline({id:data.lab.id}))
    }
    if(base===labsURL&&Array.isArray(data?.memberships))keys.add(labsURL)
    if(base===homeURL&&u.searchParams.has('_lab')&&data?.lab?.id!==u.searchParams.get('_lab'))keys.delete(u.href)
    if(gallery)registerGallery(data,secret)
   }
   if(secret===await bridge.offlineKey())await Promise.all([...keys].map(key=>store(key,secret,response.clone())))
  }catch{}
  return response
 }
})()
