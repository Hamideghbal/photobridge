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
 // R2351: Chromium 108 (Windows Legacy) has AbortSignal.timeout but not any.
 // Retain first-abort semantics and preserve the original request's cancellation.
 function combineRequestSignals(signals){
  if(typeof AbortSignal.any==='function')return AbortSignal.any(signals);
  const controller=new AbortController(),listeners=[];
  const finish=signal=>{for(const [s,fn] of listeners)s.removeEventListener('abort',fn);controller.abort(signal.reason)};
  for(const signal of signals)if(signal.aborted){finish(signal);return controller.signal}
  for(const signal of signals){const fn=()=>finish(signal);listeners.push([signal,fn]);signal.addEventListener('abort',fn,{once:true})}
  return controller.signal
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
 const shopsURL=location.origin+'/api/customer/equipment-rental/shops'
 const storeGrant=id=>shopsURL+'/'+encodeURIComponent(id)+'/select#offline-grant'
 let localStoreChoice=null,storeSync=null
 async function selectStoreOffline(id,secret){
  const list=await (await read(shopsURL,secret))?.json()
  const member=list?.shops?.find(s=>String(s.id)===id&&s.connected===true)
  const grant=await (await read(storeGrant(id),secret))?.json()
  if(!member||grant?.id!==id||secret!==await bridge.offlineKey())return null
  // Only the local view changes. Never fabricate an order, reservation or payment.
  localStoreChoice={id,secret}
  return offline({ok:true,offline:true,shopId:id})
 }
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
 // Revalidate the local selection before any later Store mutation. The
 // reconnect path never replays a user's order, reservation or payment.
 async function reconcileStore(){
  const choice=localStoreChoice
  if(!choice)return null
  if(storeSync)return storeSync
  const task=(async()=>{
   if(choice.secret!==await bridge.offlineKey()){localStoreChoice=null;return new Response(JSON.stringify({error:'photographer_auth_required'}),{status:401,headers:{'content-type':'application/json'}})}
   const res=await network(shopsURL+'/'+encodeURIComponent(choice.id)+'/select',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(4500)})
   if(res.ok){if(localStoreChoice===choice)localStoreChoice=null;return null}
   if([401,403,404].includes(res.status))await store(storeGrant(choice.id),choice.secret,null)
   return res
  })()
  storeSync=task
  try{return await task}finally{if(storeSync===task)storeSync=null}
 }
 if(storeFrame)window.addEventListener('online',()=>{if(localStoreChoice)void reconcileStore().catch(()=>{})})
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
 const sections=['archive','finance/summary','invoices','finance/payments','finance/statement','orders','album-config']
 const scoped=new Set(sections.map(name=>'/api/customer/'+name))
 const touched=new Map(), warmed=new Map(), jobs=[]
 let owner, timer, busy=false, lastInput=0
 function stop(){
  owner=null
  jobs.length=0
  warmed.clear()
  clearTimeout(timer)
  timer=null
 }
 function schedule(){
  if(!timer&&!busy&&jobs.length&&navigator.onLine){
   timer=setTimeout(()=>{
    const run=()=>{timer=null;void drain().catch(()=>{}).finally(schedule)}
    if(window.requestIdleCallback)requestIdleCallback(run,{timeout:10000})
    else run()
   },2500)
  }
 }
 function enqueue(id,secret){
  if(window!==window.top||!id||!navigator.onLine)return
  if(owner!==secret){stop();owner=secret}
  if(Date.now()-(warmed.get(id)||0)<1800000)return
  warmed.set(id,Date.now())
  const paths=sections.map(name=>forLab(location.origin+'/api/customer/'+name,id))
  if(warmed.size===1)paths.push(labsURL,location.origin+'/api/customer/client-galleries')
  jobs.unshift(...paths)
  schedule()
 }
 async function drain(){
  if(!jobs.length||busy||!navigator.onLine||navigator.connection?.saveData||
     Date.now()-lastInput<3500||navigator.scheduling?.isInputPending?.()||
     document.querySelector('[aria-busy="true"],progress:not([value="100"])'))return
  const secret=owner,key=jobs.shift(),version=touched.get(key)
  busy=true
  try{
   const valid=async()=>!sessionStorage.lablink_test_session&&!sessionStorage.photobridge_admin_impersonation&&
    secret===await bridge.offlineKey()&&secret===owner
   if(!await valid())return
   const url=new URL(key)
   const id=url.searchParams.get('_lab')
   if(url.pathname==='/api/customer/invoices')url.searchParams.set('_offlineCopy','1')
   const res=await network(url,{credentials:'include',headers:{'x-photobridge-portal':'photographer'},
    cache:'no-store',priority:'low',signal:AbortSignal.timeout(15000)})
   if(!await valid()||version!==touched.get(key))return
   if(res.status===401||res.status===403){
    await store(key,secret,null)
    if(res.status===401){stop();await caches.delete(cacheName)}
    return
   }
   if(res.status!==200||res.redirected||!/application\/json/i.test(res.headers.get('content-type'))||
      (id&&res.headers.get('x-photobridge-lab')!==id)||Number(res.headers.get('content-length'))>8388608)return
   const bytes=await res.arrayBuffer()
   if(bytes.byteLength>8388608)return
   const data=JSON.parse(new TextDecoder().decode(bytes))
   if(!data||data.error||!await valid()||version!==touched.get(key))return
   if(Array.isArray(data.galleries)){
    for(const g of data.galleries.slice(0,12)){
     if(/^[\w-]+$/.test(g.id))jobs.push(key+'/'+encodeURIComponent(g.id))
    }
   }
   await store(key,secret,new Response(bytes))
  }catch{if(!navigator.onLine&&secret===owner)jobs.unshift(key)}
  finally{busy=false}
 }
 if(window===window.top){
  for(const name of ['keydown','pointerdown','wheel'])window.addEventListener(name,()=>{lastInput=Date.now()},{passive:true})
  const resume=async()=>{
   const secret=await bridge.offlineKey()
   if(secret&&navigator.onLine)enqueue(await localLab(secret),secret)
   schedule()
  }
  window.addEventListener('online',()=>void resume().catch(()=>{}))
  setInterval(()=>void resume().catch(()=>{}),1800000)
 }
 window.fetch=async(input,init)=>{
  const u=new URL(input.url||input,location.href)
  const headers=new Headers(init?.headers||input.headers)
  if(u.origin!==location.origin||(headers.get('x-photobridge-portal')||'photographer')!=='photographer'||headers.has('x-photobridge-impersonation')||headers.has('authorization'))return network(input,init)
  // Generic portal probes can return null while the photographer is signed in.
  if(u.pathname==='/api/auth/me'&&headers.get('x-photobridge-portal')!=='photographer')return network(input,init)
  const method=(init?.method||input.method||'GET').toUpperCase()
  if(u.pathname==='/api/auth/logout'){localStoreChoice=null;stop();previews.clear();await caches.delete(cacheName).catch(()=>{})}
  const select=method==='POST'&&u.pathname.match(/^\/api\/customer\/labs\/([\w-]+)\/select$/)
  const storeSelect=storeFrame&&method==='POST'&&u.pathname.match(/^\/api\/customer\/equipment-rental\/shops\/([\w-]+)\/select$/)
  if(storeSelect&&storeSync)await storeSync.catch(()=>null)
  if(storeFrame&&localStoreChoice&&method!=='GET'&&!storeSelect&&u.pathname.startsWith('/api/customer/equipment-rental/')){
   if(!navigator.onLine)throw new TypeError('offline')
   const blocked=await reconcileStore()
   if(blocked)return blocked
  }
  if(!select&&!storeSelect&&(method!=='GET'||!/^\/api\/(?:crm\/[\w/-]+$|auth\/me$|photographer\/(?:navigation-tabs|optional-profile)$|public\/(?:appearance|video-guides)$|customer\/(?!events|uploads|order-files)[\w/-]+$)/.test(u.pathname)))return network(input,init)
  for(const name of ['_seq','_ctx','_labSwitch','_ts','_prefetch','_'])u.searchParams.delete(name)
  u.searchParams.sort()
  const secret=await bridge.offlineKey().catch(()=>null)
  const signal=init?.signal||input.signal
  const gallery=u.pathname.startsWith('/api/customer/client-galleries/')
  const base=u.origin+u.pathname
  let response
  try{
   if(secret&&!navigator.onLine)throw new TypeError('offline')
   // A connected network is not necessarily usable. Apply the same deadline
   // to every eligible photographer read and to the two view-only selectors.
   // Fetch resolves at headers, so validate the body within the deadline too.
   if(secret){
    // A cold rental catalog has no local fallback. Give its first read a
    // bounded longer budget; warmed catalog reads still fall back promptly.
    const coldCatalog=storeFrame&&method==='GET'&&u.pathname==='/api/customer/equipment-rental/items'&&!(await read(u.href,secret))
    const limited=AbortSignal.timeout(coldCatalog?12000:4500)
    const combined=signal?combineRequestSignals([signal,limited]):limited
    response=await network(input,{...init,signal:combined})
    if(response.status>=500||[408,425,429].includes(response.status))throw new TypeError('photographer_temporarily_unavailable')
    if(response.ok&&method==='GET'){
     if(response.redirected||!/application\/json/i.test(response.headers.get('content-type')||''))throw new TypeError('photographer_invalid_response')
     const data=await response.clone().json()
     // The real auth endpoint uses JSON null for a confirmed signed-out session.
     // Do not mistake a genuine logout for a transient connection problem.
     const signedOut=u.pathname==='/api/auth/me'&&data===null
     if(!signedOut&&(!data||typeof data!=='object'||data.error))throw new TypeError('photographer_invalid_response')
     // An incomplete 200 is not an authoritative empty account or lab list.
     if(base===homeURL&&(!data.lab?.id||(u.searchParams.has('_lab')&&String(data.lab.id)!==u.searchParams.get('_lab'))))throw new TypeError('photographer_incomplete_home')
     if(base===labsURL&&!Array.isArray(data.memberships))throw new TypeError('photographer_incomplete_labs')
     if(base===shopsURL&&!Array.isArray(data.shops))throw new TypeError('photographer_incomplete_shops')
     if(u.pathname==='/api/auth/me'&&!signedOut&&(!Object.hasOwn(data,'user')||data.user&&!data.user.labRole))throw new TypeError('photographer_incomplete_identity')
    }
    if(combined.aborted)throw combined.reason||new TypeError('photographer_timeout')
   }else response=await network(input,init)
  }catch(error){
   if(!secret||signal?.aborted)throw error
   if(storeSelect){
    const selected=await selectStoreOffline(storeSelect[1],secret)
    if(!selected)throw error
    return selected
   }
   if(select){
    const selected=await selectLab(select[1],secret)
    if(!selected)throw error
    return selected
   }
   const id=await localLab(secret)
   if(scoped.has(u.pathname)&&!u.searchParams.has('_lab')){
    if(!id)throw error
    u.searchParams.set('_lab',id)
    u.searchParams.sort()
   }
   let key=u.href
   if(id&&[homeURL,location.origin+'/api/customer/orders'].includes(base)&&!u.search)key=forLab(base,id)
   let saved=await read(key,secret)
   if(base===labsURL&&!saved)saved=await read(labsURL,secret)
   // A lightweight account probe can safely use the full saved identity, not vice versa.
   if(!saved&&u.pathname==='/api/auth/me'&&u.searchParams.get('pb2108Probe')==='1')saved=await read(base,secret)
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
  if(secret&&scoped.has(u.pathname)){
   const id=response.headers.get('x-photobridge-lab')||u.searchParams.get('_lab')
   if(!id)return response
   u.searchParams.set('_lab',id)
   u.searchParams.sort()
  }
  if(secret&&(scoped.has(u.pathname)||gallery||base===labsURL))touched.set(u.href,Date.now())
  if(response.status===401||response.status===403||(storeSelect&&response.status===404)){
   if(u.pathname==='/api/auth/me'){stop();previews.clear();await caches.delete(cacheName).catch(()=>{})}
   else if(secret){
    await store(u.href,secret,null)
    if(select)await store(forLab(homeURL,select[1]),secret,null)
    if(storeSelect)await store(storeGrant(storeSelect[1]),secret,null)
    if(base===labsURL)await store(labsURL,secret,null)
   }
   return response
  }
  if(secret&&storeSelect&&response.ok&&!response.redirected){
   try{
    const selected=await response.clone().json().catch(()=>null)
    if(!selected?.error&&selected?.ok!==false&&secret===await bridge.offlineKey()){
     localStoreChoice=null;
     await store(storeGrant(storeSelect[1]),secret,offline({id:storeSelect[1]}))
    }
   }catch{}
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
    if(!identity?.user){stop();previews.clear();await caches.delete(cacheName);return response}
   }
   const keys=new Set([u.href])
   if(base===homeURL||base===labsURL||gallery){
    const data=await response.clone().json()
    if(base===homeURL&&data?.lab?.id){
     enqueue(data.lab.id,secret)
     keys.add(forLab(homeURL,data.lab.id))
     if(!u.search||!await localLab(secret))await store(choice,secret,offline({id:data.lab.id}))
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
