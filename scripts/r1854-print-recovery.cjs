/* Whole-file recovery for print only. No multipart claims or changes to image bytes. */
(function(root){
'use strict';
const clone=value=>JSON.parse(JSON.stringify(value));
const nativeIdentity=s=>JSON.stringify([s.id,s.settings,s.groups.flatMap(g=>g.files.map(f=>[g.id,f.id,f.serverId,f.checksum]))]);
const uuid=()=>root.crypto.randomUUID();
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function failure(error){
 const code=String(error?.data?.error||error?.code||error?.message||'upload_failed');
 const status=Number(error?.status||0);
 const temporary=error?.data?.retryable!==false&&!['needs_reselection','identity_mismatch','local_checkpoint_failed','selection_locked','session_changed_in_another_tab','file_read_failed'].includes(code)&&(error?.data?.retryable===true||!status||[408,425,429,500,502,503,504].includes(status));
 const reasons={finalization_pending:'نتیجهٔ ثبت نهایی این سفارش هنوز قطعی نیست. ابتدا «تلاش مجدد» را بزنید تا وضعیت همان سفارش مشخص شود.',local_restore_failed:'خواندن ارسال ذخیره‌شده ممکن نشد؛ اطلاعات پاک نشده است. برای بازیابی دوباره تلاش کنید و داده‌های مرورگر را پاک نکنید.',preview_unavailable:'پیش‌نمایش این عکس آماده نشد؛ فایل حفظ شده و می‌توانید دوباره تلاش کنید یا آن را از ارسال حذف کنید.',upload_already_verified:'این عکس قبلاً تأیید شده و از بخش فایل‌های ناموفق حذف نمی‌شود.',upload_open_in_other_tab:'این ارسال در صفحهٔ دیگری فعال است؛ ابتدا آن صفحه را متوقف کنید.',upload_request_timeout:'پاسخ سرور در مهلت مشخص دریافت نشد. برای ادامهٔ همین ارسال دوباره تلاش کنید.',order_no_longer_uploading:'این سفارش قبلاً ثبت شده است؛ فهرست سفارش‌ها را بررسی کنید.',storage_capacity_exceeded:'ظرفیت سرویس ذخیره‌سازی کافی نیست. عکس‌های تأییدشده حفظ شده‌اند؛ فضای سرویس باید بررسی شود.',upload_url_rejected:'سرویس ذخیره‌سازی لینک ارسال را نپذیرفت؛ لینک تازه دریافت می‌شود. اگر ادامه داشت، مجوز ذخیره‌سازی باید بررسی شود.',file_read_failed:'خواندن اصل این عکس از مرورگر انجام نشد؛ همان عکس را دوباره انتخاب کنید.',storage_access_denied:'سرویس ذخیره‌سازی اجازهٔ دسترسی به عکس را نداد. فایل‌ها حفظ شده‌اند؛ پشتیبانی باید دسترسی سرویس را بررسی کند.',storage_temporarily_unavailable:'سرویس ذخیره‌سازی موقتاً پاسخ نمی‌دهد. فایل‌های تأییدشده حفظ شده‌اند.',upload_missing:'این عکس هنوز به‌طور کامل در ذخیره‌سازی دریافت نشده است.',size_mismatch:'اندازهٔ فایل دریافت‌شده با عکس اصلی یکسان نیست؛ فقط همین عکس دوباره ارسال می‌شود.',file_too_large:'حجم این عکس از حد مجاز ارسال بیشتر است.',upload_not_configured:'سرویس ارسال فایل در دسترس نیست.',needs_reselection:'دسترسی مرورگر به اصل عکس از بین رفته است؛ همان عکس را دوباره انتخاب کنید.',identity_mismatch:'عکس انتخاب‌شده با اصل عکس ذخیره‌شده یکسان نیست.',local_checkpoint_failed:'ذخیرهٔ وضعیت ارسال در مرورگر ممکن نشد. این صفحه را باز نگه دارید.',session_changed_in_another_tab:'وضعیت این ارسال در صفحهٔ دیگری تغییر کرده است. همین صفحه را تازه‌سازی کنید؛ فایل‌های تأییدشده محفوظ‌اند.',selection_locked:'این انتخاب به پیش‌نویس ارسال متصل است؛ ابتدا ارسال باقی‌مانده را ادامه دهید.'};
 return {code,status,retryable:temporary&&code!=='storage_access_denied',reason:reasons[code]||error?.data?.reason||error?.data?.message||(status===401?'برای ادامهٔ همین ارسال دوباره وارد حساب شوید.':status===403?'اجازهٔ دسترسی به این ارسال تأیید نشد.':temporary?'ارتباط قطع شد یا سرور پاسخ نداد. عکس‌های تأییدشده محفوظ‌اند.':'ارسال این عکس کامل نشد؛ دوباره تلاش کنید.'),reference:error?.data?.correlationId||uuid()};
}
function browserStore(scope){
 const fallback='pb1854:'+scope;
 const activeLock='pb1854-active:'+scope;
 let opening,ownsActiveLock=false;
 const db=()=>opening||(opening=new Promise((resolve,reject)=>{const q=root.indexedDB.open('photobridge-print-recovery-v1',1);q.onupgradeneeded=()=>{q.result.createObjectStore('sessions');q.result.createObjectStore('bytes')};q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();resolve(q.result)};q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('indexeddb_blocked'))}));
 async function tx(store,mode,operation){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction(store,mode),q=operation(t.objectStore(store));let result;q.onsuccess=()=>result=q.result;t.oncomplete=()=>resolve(result);t.onerror=t.onabort=()=>reject(t.error||q.error||Error('checkpoint_failed'))})}
 return {
  async load(){let a=null,b=null,unreadable=false;try{a=await tx('sessions','readonly',s=>s.get(scope))}catch{unreadable=!!root.indexedDB}try{b=JSON.parse(root.localStorage.getItem(fallback)||'null')}catch{unreadable=true}if(!a&&!b&&unreadable)throw Error('local_restore_failed');return !a?b:!b?a:(a.updatedAt||0)>(b.updatedAt||0)?a:b},
  // Prefer explicit sends over background checkpoints for this photographer and lab.
  runExclusive(run){
   const locks=root.navigator?.locks;
   return locks?.request?locks.request('pb1854-send:'+scope,{ifAvailable:true},lock=>{
    if(!lock)throw Error('upload_open_in_other_tab');
    return locks.request(activeLock,async()=>{
     ownsActiveLock=true;
     try{return await run()}finally{ownsActiveLock=false}
    });
   }):run();
  },
  async save(session,{claim=false,nativeHandoff=null}={}){
   if(claim&&(session.orderId||!session.groups.some(group=>group.files.length)))throw Error('session_changed_in_another_tab');
   const changed=old=>old&&((old.id===session.id&&(old.version||0)>session.version-1)||(old.id!==session.id&&old.state!=='submitted'&&old.groups?.some(g=>g.files?.length)));
   // A claim can rebase local selections, but it cannot take over a live server order.
   const check=old=>{
    if(nativeHandoff){
     if(old&&(old.id!==nativeHandoff.id||old.orderId||old.state!=='empty'&&nativeIdentity(old)!==nativeIdentity(nativeHandoff)))throw Error('session_changed_in_another_tab');
     if(old){session.version=Math.max(session.version,(old.version||0)+1);session.updatedAt=Math.max(session.updatedAt,(old.updatedAt||0)+1)}
     return;
    }
    if(!claim){if(changed(old))throw Error('session_changed_in_another_tab');return}
    if(old?.orderId&&old.state!=='submitted')throw Error('session_changed_in_another_tab');
    if(old?.id===session.id&&old.orderId)throw Error('session_changed_in_another_tab');
    if(old?.id===session.id)session.version=Math.max(session.version,(old.version||0)+1);
    if(old)session.updatedAt=Math.max(session.updatedAt,(old.updatedAt||0)+1);
   };
   const write=async()=>{
    let local=false,indexed=false,old=null;try{old=JSON.parse(root.localStorage.getItem(fallback)||'null')}catch{}check(old);
    try{const d=await db();await new Promise((resolve,reject)=>{const t=d.transaction('sessions','readwrite'),store=t.objectStore('sessions'),q=store.get(scope);let conflict=false;q.onsuccess=()=>{try{check(q.result)}catch{conflict=true;t.abort();return}store.put(session,scope)};t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(Error(conflict?'session_changed_in_another_tab':'indexeddb_checkpoint_failed'))});indexed=true}catch(error){if(error.message==='session_changed_in_another_tab')throw error}
    try{root.localStorage.setItem(fallback,JSON.stringify(session));local=true}catch{}if(!local&&!indexed)throw Error('local_checkpoint_failed');return session;
   };
   const locks=root.navigator?.locks;
   if(!locks?.request)return write();
   const checkpoint=()=>locks.request('pb1854-checkpoint:'+scope,write);
   if(ownsActiveLock)return checkpoint();
   return locks.request(activeLock,{mode:'shared',ifAvailable:true},lock=>{
    if(!lock)throw Error('upload_open_in_other_tab');
    return checkpoint();
   });
  },
  getFile(id){return tx('bytes','readonly',s=>s.get(scope+':'+id))},
  putFile(id,file){return tx('bytes','readwrite',s=>s.put(file,scope+':'+id))},
  deleteFile(id){return tx('bytes','readwrite',s=>s.delete(scope+':'+id))}
 };
}
async function digest(file){return Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')}
function createManager({store,request,transfer,verify,makeThumbnail,sleep=wait,hash=digest,onChange=()=>{},recordFailure=async()=>{},online=()=>root.navigator?.onLine!==false,locks=root.navigator?.locks}){
 let session=null,bytes=new Map(),busy=null,saves=Promise.resolve(),selectionTail=Promise.resolve(),verifyTail=Promise.resolve(),hashTail=Promise.resolve(),lastUpdated=0,savingSelection=0,activeController=null;const listeners=new Set();
 const emit=()=>{const value=session?clone(session):null;onChange(value);listeners.forEach(fn=>fn(value))};
 const save=(options)=>{session.version=(session.version||0)+1;session.updatedAt=lastUpdated=Math.max(Date.now(),lastUpdated+1);const value=clone(session);saves=saves.catch(()=>{}).then(async()=>{
  const stored=await store.save(value,options);
  if((options?.claim||options?.nativeHandoff)&&stored){session.version=stored.version;session.updatedAt=lastUpdated=stored.updatedAt;emit()}
 });emit();return saves};
 const all=()=>session.groups.flatMap(g=>g.files);
 const digests=new WeakMap();
 const checksum=blob=>{
  const cached=digests.get(blob);
  if(cached)return cached;
  const task=hashTail.catch(()=>{}).then(()=>hash(blob)).catch(()=>{
   digests.delete(blob);throw Error('file_read_failed');
  });
  digests.set(blob,task);hashTail=task;return task;
 };
 const assertActive=signal=>{if(signal?.aborted)throw Object.assign(Error('upload_paused'),{name:'AbortError'})};
 async function original(file){let blob=bytes.get(file.id);if(!(blob instanceof root.Blob)){try{blob=await store.getFile(file.id)}catch{}}if(!(blob instanceof root.Blob))throw Error('needs_reselection');bytes.set(file.id,blob);return blob}
 async function confirmed(result){
  session.state='submitted';session.result=result;session.error=null;
  try{await save()}catch(error){
   if(!['session_changed_in_another_tab','upload_open_in_other_tab','local_checkpoint_failed'].includes(error?.message))throw error;
   // The server has confirmed the order. Leave recoverable bytes intact if the checkpoint could not be written.
   return result;
  }
  for(const f of all())await store.deleteFile(f.id).catch(()=>{});
  return result;
 }
 function confirmedOrder(result){
  return result?.order?.id===session.orderId && !!result.order.status &&
    !['uploading','cancelled','deleted'].includes(result.order.status);
 }
 async function reconcileOrder(signal){
  if(!session.orderId)return null;
  let result;
  try{result=await request('/api/customer/orders/'+session.orderId,{method:'GET',signal})}
  catch(error){if(error.status===404&&!session.orderCreated)return null;throw error}
  // Some older deployments returned an empty order for an ID that did not yet exist.
  if(!result?.order&&!session.orderCreated)return null;
  if(result?.order?.id!==session.orderId||!result.order.status)throw Error('draft_identity_mismatch');
  if(confirmedOrder(result)){
   const {order,paymentSettings}=result;
   await confirmed({order,invoice:order.invoice_id?{id:order.invoice_id,total:order.invoice_total}:null,paymentRequired:order.settlement_mode==='prepaid',paymentSettings});
   return result;
  }
  if(result.order.status!=='uploading')throw Object.assign(Error('order_no_longer_uploading'),{status:409});
  return result;
 }
 // Retry transient failures in this tab. On restart only recover interrupted desktop sends.
 let liveSend=null;
 const api={
  subscribe(fn){listeners.add(fn);fn(session?clone(session):null);return()=>listeners.delete(fn)},
  progress:transmitted=>uploadProgress(session,transmitted),
  snapshot:()=>session?clone(session):null,
  isBusy:()=>!!busy,
  whenIdle:()=>busy?.catch(()=>{}),
  canResumeAutomatically:()=>Boolean(!busy&&session?.orderId&&(session.autoResume===true||liveSend===session.id||
    session.autoResume==='interrupted'&&['uploading','verifying'].includes(session.state))&&
   !['submitted','empty'].includes(session.state)&&session.error?.retryable!==false&&
   all().every(file=>file.state==='done'||!file.missing&&file.error?.retryable!==false)),
  hasUnsavedAccess:()=>savingSelection>0||!!busy||!!session&&all().some(f=>f.state!=='done'&&!f.persisted),
  reset(){if(session&&!['submitted','empty'].includes(session.state))throw Error('selection_locked');session=null;bytes.clear();emit()},
  async pause(){liveSend=null;activeController?.abort();if(busy)await busy.catch(()=>{});if(session?.autoResume){session.autoResume=false;await save()}},
  async getOriginal(id){const f=all().find(file=>file.id===id);if(!f)throw Error('photo_not_found');try{const blob=await original(f);if(f.checksum&&await checksum(blob)!==f.checksum)throw Error('needs_reselection');return blob}catch(error){f.missing=true;f.error=failure(error);if(f.state!=='done')f.state='needs_attention';await save();throw error}},
  async exclude(id){
   await api.pause();await selectionTail;
   const file=all().find(file=>file.id===id);if(!file)return api.restoredGroups();
   if(file.state==='done')throw Object.assign(Error('upload_already_verified'),{status:409});
   const remove=async()=>{
    if(session.orderId&&!session.offlineReserved){
     const controller=new root.AbortController(),timeout=setTimeout(()=>controller.abort(),15000);let result;try{result=await request('/api/customer/uploads/'+file.serverId+'/exclude',{method:'POST',body:JSON.stringify({orderId:session.orderId}),signal:controller.signal})}finally{clearTimeout(timeout)};
     if(!result.excluded)throw Error('exclusion_not_confirmed');
    }
    session.excluded=[...(session.excluded||[]),{...file,state:'excluded',excludedAt:Date.now()}];
    session.groups=session.groups.map(group=>({...group,files:group.files.filter(f=>f.id!==id)})).filter(group=>group.files.length);
    session.state=all().length?'paused':'empty';session.error=null;
    if(session.autoResume)session.autoResume=false;
    if(session.offlineReserved){session.orderId=null;session.orderCreated=false;session.offlineReserved=false}
    await save();
    bytes.delete(id);await store.deleteFile(id).catch(()=>{});return api.restoredGroups();
   };
   try{return await (locks?.request?locks.request('pb1854:'+session.id,{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw Error('upload_open_in_other_tab');return remove()}):remove())}
   catch(error){if(error?.data?.error==='upload_already_verified'){file.state='done';file.progress=100;file.error=null;await save()}throw error}
  },
  async discard(){await api.pause();await selectionTail;if(!session)return;const discard=async()=>{if(session.orderId&&(session.finalizationAttempted||session.finalizationAttempted===undefined&&all().every(file=>file.state==='done'))){await reconcileOrder();if(session.state!=='submitted')throw Error('finalization_pending')}if(session.state==='submitted')throw Error('order_no_longer_uploading');const previous=clone(session);session.discarded={at:Date.now(),orderId:session.orderId||null,groups:clone(session.groups)};session.state='empty';session.groups=[];session.orderId=null;session.orderCreated=false;session.offlineReserved=false;session.autoResume=false;session.finalizationAttempted=false;session.error=null;try{await save()}catch(error){session=previous;emit();throw error}bytes.clear();emit()};return locks?.request?locks.request('pb1854:'+session.id,{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw Error('upload_open_in_other_tab');return discard()}):discard()},
  async finishNative(snapshot){
   await selectionTail;await saves.catch(()=>{});
   if(!session||session.orderId||nativeIdentity(session)!==nativeIdentity(snapshot))throw Error('session_changed_in_another_tab');
   const previous=clone(session);session.state='empty';session.groups=[];session.autoResume=false;session.error=null;session.orderCreated=false;session.finalizationAttempted=false;
   try{await save({nativeHandoff:snapshot})}catch(error){session=previous;emit();throw error}
   session=null;bytes.clear();emit();
  },
  async restore(){session=await store.load();if(!session)return null;lastUpdated=Number(session.updatedAt||0);bytes=new Map();if(session.state!=='submitted')for(const f of all()){if(['uploading','verifying'].includes(f.state))f.state='paused';try{await original(f);f.missing=false}catch{f.missing=true;f.persisted=false;if(f.state!=='done'){f.state='needs_attention';f.error=failure(Error('needs_reselection'))}}}emit();return session},
  async selection(groups,settings,options){
   if(session?.orderId){if(JSON.stringify(groups.map(g=>[g.id,g.files.map(f=>f.id)]))!==JSON.stringify(session.groups.map(g=>[g.id,g.files.map(f=>f.id)])))throw Error('selection_locked');return}
   const previous=new Map(session?all().map(f=>[f.id,f]):[]);
   session=session||{id:uuid(),state:'queued',groups:[],version:0,finalizationAttempted:false};session.settings=clone(settings);session.groups=groups.map(g=>{const copy={...g,files:g.files.map(f=>{const {file,previewUrl,thumbUrl,...meta}=f;const cached=bytes.get(f.id),replaced=cached&&file instanceof root.Blob&&cached!==file,old=replaced?null:previous.get(f.id);return {...old,...meta,id:f.id,name:file.name,size:file.size,type:file.type,lastModified:file.lastModified,serverId:old?.serverId||uuid(),checksum:old?.checksum||null,persisted:old?.persisted||false,missing:old?.missing||false,state:old?.state||'queued',error:old?.error||null,progress:old?.state==='done'?100:0}})};return copy});for(const group of groups)for(const item of group.files)if(item.file instanceof root.Blob)bytes.set(item.id,item.file);await save(options);
   const selected=new Map(all().map(file=>[file.id,file]));
   for(const g of groups)for(const item of g.files){const f=selected.get(item.id);if(!(item.file instanceof root.Blob)){f.missing=true;f.persisted=false;f.state='needs_attention';f.error=failure(Error('needs_reselection'));continue}bytes.set(f.id,item.file);let changed=false;if(!f.persisted){try{await store.putFile(f.id,item.file);changed=true;f.persisted=true;f.missing=false}catch{f.persisted=false;session.warning='فضای مرورگر برای نگهداری همهٔ عکس‌ها کافی نیست. این صفحه را باز نگه دارید؛ پس از بازکردن دوباره ممکن است انتخاب همان عکس لازم باشد.'}}if(changed)await save();}
   // R2253: persist every selected original before hashing any of them.
   for(const g of groups)for(const item of g.files){const f=selected.get(item.id);if(!(item.file instanceof root.Blob)||f.checksum)continue;try{f.checksum=await checksum(item.file)}catch{f.state='needs_attention';f.missing=true;f.error=failure(Error('file_read_failed'))}await save();}
   await save();const current=new Set(all().map(f=>f.id));for(const id of previous.keys())if(!current.has(id)){bytes.delete(id);await store.deleteFile(id).catch(()=>{})}
  },
  async restoredGroups(){if(!session||session.state==='submitted')return [];const out=[];for(const g of session.groups){const files=[];for(const f of g.files){let file;try{const blob=await original(f);file=blob instanceof root.File&&blob.name===f.name?blob:new root.File([blob],f.name,{type:f.type,lastModified:f.lastModified});bytes.set(f.id,file)}catch{file={name:f.name,size:f.size,type:f.type,lastModified:f.lastModified}}const previewUrl=file instanceof root.Blob?root.URL.createObjectURL(file):'';let thumbUrl=previewUrl;
    // Object URLs belong to the current document, never the stored session.
    // For formats without native image display, regenerate a thumbnail when possible.
    if(previewUrl&&makeThumbnail&&!/^image\/(?:jpeg|png|webp|gif|bmp|avif|svg\+xml)$/i.test(file.type||'')){
      try{thumbUrl=(await makeThumbnail(file))||previewUrl}catch{}
    }
    files.push({...f,file,previewUrl,thumbUrl,progress:f.state==='done'?100:0})}out.push({...g,files})}return out},
  async reselect(files){if(!session)return;for(const blob of files){const matches=all().filter(f=>f.missing&&f.name===blob.name&&f.size===blob.size);if(!matches.length)continue;const digest=await checksum(blob);for(const f of matches){if(!f.checksum||f.checksum!==digest){f.error=failure(Error('identity_mismatch'));continue}bytes.set(f.id,blob);try{await store.putFile(f.id,blob);f.persisted=true}catch{f.persisted=false}f.missing=false;f.error=null;f.state=f.state==='done'?'done':'queued'}}await save();return api.restoredGroups()},
  run(makePayload,{signal,fileIds,prepare,autoResume=false,onProgress=()=>{}}={}){
   if(busy)return busy;
   const externalSignal=signal,controller=new root.AbortController(),forwardAbort=()=>controller.abort();
   controller.signal.addEventListener('abort',()=>{liveSend=null;if(session?.autoResume)session.autoResume=false},{once:true});
   activeController=controller;if(externalSignal?.aborted)controller.abort();else externalSignal?.addEventListener('abort',forwardAbort,{once:true});signal=controller.signal;
   const execute=async()=>{
    if(prepare){assertActive(signal);await prepare()}
    await selectionTail;if(!session||!all().length)throw Error('no_files');assertActive(signal);
    session.error=null;if(!session.orderId&&all().some(f=>!f.checksum)){session.state='needs_attention';session.error=failure(Error('file_read_failed'));await save();return null}if(!online()){
     // A deliberate full Send while offline reserves the same recovery order ID
     // that will be used after reconnect. Merely selecting files never queues them.
     if(!fileIds&&!session.orderId){
      if(all().some(f=>!f.persisted||f.missing)){
       session.state='needs_attention';session.error=failure(Error('local_checkpoint_failed'));await save();return null
      }
      session.orderId=uuid();session.orderCreated=false;session.offlineReserved=true;
     }
     if(!fileIds)session.autoResume=true;
     session.state='paused';session.error=failure(Error('network_offline'));
     for(const f of all())if(f.state!=='done')f.state='paused';
     await save();return null
    }const previous=await reconcileOrder(signal);if(session.state==='submitted')return session.result;
    assertActive(signal);
    if(!fileIds){
     if(autoResume===true)session.autoResume=true;
     if(autoResume==='live'){liveSend=session.id;if(session.autoResume!==true)session.autoResume='interrupted'}
    }
    if(!session.orderId){session.orderId=uuid();session.state='uploading';await save()}
    let freshOrder=false;
    if(!session.orderCreated){
     // From this point a server write may have happened even if its response is lost.
     if(session.offlineReserved){session.offlineReserved=false;await save()}
     const r=await request('/api/customer/recovery-orders',{method:'POST',body:JSON.stringify({mode:'print',...session.settings,recoveryId:session.orderId}),signal});
     if(r.order?.id!==session.orderId)throw Error('draft_identity_mismatch');
     freshOrder=r.fresh===true&&r.order.status==='uploading';
     session.orderCreated=true;
    }
    session.state='uploading';await save();
    const remote=freshOrder?[]:(previous||await reconcileOrder(signal))?.files||[];
    if(session.state==='submitted')return session.result;
    for(const f of all()){const found=remote.find(r=>r.id===f.serverId);if(found?.original_state==='active'){f.state='done';f.progress=100;f.error=null;onProgress(f.id,100)}else if(f.state==='done'){f.state='paused';f.progress=0}}
    await save();let next=0;const jobs=session.groups.flatMap(g=>g.files.map(f=>({g,f}))).filter(({f})=>f.state!=='done'&&(!fileIds||fileIds.includes(f.id)));
    const worker=async()=>{while(next<jobs.length&&!signal?.aborted){const {g,f}=jobs[next++];let attempt=0;while(attempt++<3){const traceAttemptId=uuid();try{
      assertActive(signal);if(!online())throw Error('network_offline');
      if(!f.checksum){const blob=await original(f);f.checksum=await checksum(blob);await save()}
      if(!f.payload)f.payload=makePayload(g,f);
      f.state='uploading';f.error=null;f.attempts=(f.attempts||0)+1;await save();
      f.stage='presign';const registered=await request('/api/customer/uploads/recovery-presign',{method:'POST',body:JSON.stringify({...f.payload,orderId:session.orderId,clientFileId:f.serverId,checksum:f.checksum,pbTraceAttemptId:traceAttemptId}),signal});if(registered.fileId!==f.serverId)throw Error('file_identity_mismatch');
      f.registered=true;f.stage='transfer';
      const probe=registered.fresh===true&&registered.uploadUrl
       ? {fileId:f.serverId,uploaded:false,uploadUrl:registered.uploadUrl}
       : await request('/api/customer/uploads/'+f.serverId+'/retry',{method:'POST',signal});
      if(probe?.fileId!==f.serverId||typeof probe.uploaded!=='boolean'||!probe.uploaded&&(typeof probe.uploadUrl!=='string'||!probe.uploadUrl))
       throw Error('upload_probe_invalid');
      if(!probe.uploaded){const blob=await original(f);if(await checksum(blob)!==f.checksum)throw Error('needs_reselection');await transfer(probe.uploadUrl,blob,n=>onProgress(f.id,Math.min(94,Math.round(n*.94))),signal)}
      f.stage='complete';f.state='verifying';onProgress(f.id,95);await save();
      const confirmation=verifyTail.catch(()=>{}).then(()=>verify(f.serverId,bytes.get(f.id),signal));verifyTail=confirmation;await confirmation;
      f.state='done';f.progress=100;f.error=null;onProgress(f.id,100);await save();break;
     }catch(error){f.error=failure(error);f.history=[...(f.history||[]),{at:Date.now(),stage:f.stage,code:f.error.code,reference:f.error.reference}].slice(-20);void Promise.resolve().then(()=>recordFailure({eventId:f.error.reference,sessionId:session.orderId||session.id,fileId:f.serverId,attemptId:traceAttemptId,serverFileId:f.registered?f.serverId:null,orderId:session.orderId,observedAt:Date.now(),stage:f.stage||'presign',state:'failed',errorCode:f.error.code,httpStatus:f.error.status,online:online(),client:'web',totalBytes:f.size})).catch(()=>{});f.state=signal?.aborted||!online()?'paused':'needs_attention';f.progress=0;if(['needs_reselection','file_read_failed'].includes(f.error.code))f.missing=true;onProgress(f.id,0);await save();if(signal?.aborted||!online()||!f.error.retryable||attempt>=3)break;await sleep(Math.min(10000,500*2**attempt)+Math.floor(Math.random()*300))}}
    }};
    const settled=await Promise.allSettled(Array.from({length:Math.min(session.groups.some(g=>g.sizeId==='__custom__')?1:3,jobs.length)},worker));const broken=settled.find(result=>result.status==='rejected');if(broken)throw broken.reason;
    if(signal?.aborted){session.state='paused';await save();return null}
    if(all().some(f=>f.state!=='done')){session.state='needs_attention';await save();return null}
    session.state='verifying';session.finalizationAttempted=true;await save();
    let result;
    try{
     result=await request('/api/customer/orders/'+session.orderId+'/submit',{method:'POST',headers:{'x-photobridge-upload-count':String(all().length)},signal});
     if(!confirmedOrder(result))throw Error('finalization_pending');
    }catch(error){
     await reconcileOrder();
     if(session.state==='submitted')return session.result;
     throw error;
    }
    return confirmed(result);
   };
   const locked=()=>locks?.request?locks.request('pb1854:'+session?.id,{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw Error('upload_open_in_other_tab');return execute()}):execute();
   busy=Promise.resolve().then(()=>store.runExclusive?store.runExclusive(locked):locked()).catch(async error=>{if(session){session.error=failure(error);session.state=signal?.aborted?'paused':'needs_attention';try{await save()}catch{}}throw error}).finally(()=>{externalSignal?.removeEventListener('abort',forwardAbort);if(activeController===controller)activeController=null;busy=null;emit()});return busy;
  }
 };
 const select=api.selection;api.selection=(...args)=>{savingSelection++;return selectionTail=selectionTail.catch(()=>{}).then(()=>select(...args)).finally(()=>savingSelection--)};
 return api;
}
function transferFile(url,file,progress,signal,token){return new Promise((resolve,reject)=>{
 const xhr=new root.XMLHttpRequest();let timer,settled=false;
 const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve()};
 const abort=()=>{xhr.abort();finish(Object.assign(Error('upload_paused'),{name:'AbortError'}))};
 const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{finish(Object.assign(Error('upload_timeout'),{status:408}));xhr.abort()},120000)};
 xhr.open('PUT',url);xhr.withCredentials=url.startsWith('/');if(url.startsWith('/')&&token)xhr.setRequestHeader('authorization','Bearer '+token);if(file.type)xhr.setRequestHeader('content-type',file.type);
 xhr.upload.onprogress=e=>{arm();if(e.lengthComputable)progress(100*e.loaded/e.total)};
 xhr.onload=()=>{const code=String(xhr.responseText||'').match(/<Code>([A-Za-z0-9_.-]{1,80})<\/Code>/)?.[1]||'',full=xhr.status===507||/^(InsufficientStorage|QuotaExceeded|StorageFull|DiskFull)$/.test(code);finish(xhr.status>=200&&xhr.status<300?null:Object.assign(Error('upload_http_'+xhr.status),{status:xhr.status,data:{error:full?'storage_capacity_exceeded':xhr.status===403?'upload_url_rejected':'upload_http_'+xhr.status,retryable:full?false:xhr.status===403?true:undefined}}))};
 xhr.onerror=()=>finish(Object.assign(Error('upload_network_error'),{status:0}));xhr.onabort=()=>finish(Object.assign(Error('upload_paused'),{name:'AbortError'}));
 if(signal?.aborted)return abort();signal?.addEventListener('abort',abort,{once:true});arm();xhr.send(file);
})}
function syncPrintActions(row,send,source,active){
 const enabled=active&&source?.dataset?.pb1858Primary==='true';let cancel=row.querySelector('.pb1858Cancel');const actual=enabled?root.document.querySelector('.simplePrintPilot .simplePrintPilotCancel'):null;
 if(actual&&!cancel){cancel=root.document.createElement('button');cancel.type='button';cancel.className='pb1858Cancel';cancel.onclick=()=>{const button=root.document.querySelector('.simplePrintPilot .simplePrintPilotCancel');if(button&&!button.disabled)button.click()};row.appendChild(cancel)}
 if(cancel){if(cancel.hidden===!!actual)cancel.hidden=!actual;if(actual){if(cancel.textContent!==actual.textContent)cancel.textContent=actual.textContent;if(cancel.disabled!==actual.disabled)cancel.disabled=actual.disabled}}
 if(row.classList.contains('pb1858HasCancel')!==!!actual)row.classList.toggle('pb1858HasCancel',!!actual);
}
// Transient transfer is capped below verification; after reload only verified bytes remain.
function uploadProgress(snapshot,transmitted={}){
 const files=(snapshot?.groups||[]).flatMap(g=>g.files);if(!files.length)return 0;if(snapshot.state==='submitted')return 100;
 const total=files.reduce((n,f)=>n+Math.max(1,Number(f.size)||0),0);
 return Math.min(99,Math.floor(files.reduce((n,f)=>n+Math.max(1,Number(f.size)||0)*(f.state==='done'?100:f.state==='verifying'?95:Math.max(0,Math.min(94,Number(transmitted[f.id])||0))),0)/total));
}
const exported={uploadProgress,syncPrintActions,createManager,browserStore,failure,digest,transferFile};root.PB1854PrintRecovery=exported;if(typeof module!=='undefined')module.exports=exported;
})(globalThis);
