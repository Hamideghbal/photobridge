 // R2337: an encrypted, session-bound outbox, separate from disposable GET cache.
 const rentalQueueCache='pb-photo-rental-queue-v1',rentalQueueURL=location.origin+'/offline-rental-outbox-v1';
 const rentalUuid=x=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(String(x||''));
 const rentalLock=fn=>{if(!navigator.locks)throw Error('offline_queue_unavailable');return navigator.locks.request('pb2337-rental-outbox',fn)};
 async function rentalRows(secret){const saved=await snapshot(rentalQueueURL,secret,undefined,rentalQueueCache);return saved?await saved.json():[]}
 async function rentalSave(secret,rows){if(secret!==await bridge.offlineKey())throw Error('session_changed');await snapshot(rentalQueueURL,secret,new Response(JSON.stringify(rows)),rentalQueueCache)}
 const rentalChanged=()=>window.dispatchEvent(new Event('pb2337RentalQueueChanged'));
 if(storeFrame){
  window.pb2337RentalOffline=()=>!navigator.onLine||Boolean(localStoreChoice);
  window.pb2337RentalQueue={
   async enqueue(body,owner,shopName){
    if(!rentalUuid(owner)||!rentalUuid(body.shopId)||!body.startDate||!body.endDate||!body.items?.length||sessionStorage.photobridge_admin_impersonation||sessionStorage.lablink_test_session)throw Error('offline_queue_invalid');
    const secret=await bridge.offlineKey();if(!secret)throw Error('offline_session_unavailable');
    const list=await (await read(shopsURL,secret))?.json(),grant=await (await read(storeGrant(body.shopId),secret))?.json();
    if(!list?.shops?.some(s=>s.connected===true&&String(s.id)===body.shopId)||grant?.id!==body.shopId)throw Error('offline_shop_not_cached');
    const job=await rentalLock(async()=>{
     const rows=(await rentalRows(secret)).filter(x=>x.state!=='sent'||Date.now()-x.completedAt<7*86400000);
     if(rows.length>=100)throw Error('offline_queue_full');
     const id=crypto.randomUUID(),job={id,owner,shopName,body:{shopId:body.shopId,startDate:body.startDate,endDate:body.endDate,items:body.items,notes:body.notes,clientRequestId:id,clientOwnerId:owner},createdAt:Date.now(),state:'pending'};
     rows.push(job);await rentalSave(secret,rows);return job;
    });rentalChanged();return job;
   },
   async list(shopId,owner){const secret=await bridge.offlineKey();if(!secret||!rentalUuid(owner))return [];return (await rentalRows(secret)).filter(x=>x.body.shopId===shopId&&x.owner===owner)}
  };
 }
 async function drainRentalQueue(){
  if(!navigator.onLine||sessionStorage.photobridge_admin_impersonation||sessionStorage.lablink_test_session)return;
  const secret=await bridge.offlineKey();if(!secret)return;
  await rentalLock(async()=>{
   const rows=await rentalRows(secret);
   for(const job of rows){
    if(job.state!=='pending'||!navigator.onLine||secret!==await bridge.offlineKey())continue;
    try{
     const res=await network('/api/customer/equipment-rental/bookings',{method:'POST',credentials:'same-origin',headers:{'x-photobridge-portal':'photographer','content-type':'application/json'},body:JSON.stringify(job.body),signal:AbortSignal.timeout(15000)});
     if(secret!==await bridge.offlineKey())return;
     const data=await res.json().catch(()=>null);
     if(res.ok&&data?.ok&&data.id){job.state='sent';job.serverId=data.id;job.completedAt=Date.now()}
     else if(res.status>=400&&res.status<500&&![401,408,425,429].includes(res.status)){job.state='attention';job.error=String(data?.error||'rejected')}
     else return;
     await rentalSave(secret,rows);rentalChanged();
    }catch{return}
   }
  });
 }
 // Both surfaces can start a drain; the cross-document lock serializes them.
 if(window===window.top||storeFrame){
  const run=()=>void drainRentalQueue().catch(()=>{});
  window.addEventListener('online',run);
  setInterval(run,15000);setTimeout(run,1500);
 }
