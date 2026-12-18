// Native UI revision updater. This is separate from the signed EXE updater.
const origin='https://photobridge.ir'
const valid=v=>typeof v==='string'&&/^20\d{2}-\d{2}-\d{2}-r\d+[-\w]*$/.test(v)
function revisionOf(html){
 const tag=String(html).match(/<meta\b[^>]*\bname=["']pb-photo-ui-revision["'][^>]*>/i)?.[0]
 const revision=tag?.match(/\bcontent=["']([^"']+)["']/i)?.[1]
 return valid(revision)?revision:''
}
function readPage(allowHidden=false){
 const revision=document.querySelector('meta[name="pb-photo-ui-revision"]')?.content||''
 // Older UI payloads deny every mounted finance/bookings screen, even when idle.
 // Independently observe genuine read-only pages; never bypass active editors.
 const state=window.__pb2331NativeIdle||(window.__pb2331NativeIdle={last:Date.now(),docs:new WeakSet()})
 const watch=doc=>{
  if(!doc||state.docs.has(doc))return
  state.docs.add(doc);state.last=Date.now()
  for(const event of ['pointerdown','keydown','input','change','submit'])doc.addEventListener(event,()=>{state.last=Date.now()},{capture:true,passive:true})
 }
 const visible=el=>!!el?.getClientRects().length&&el.ownerDocument.defaultView.getComputedStyle(el).visibility!=='hidden'
 const any=(doc,selector)=>Array.from(doc.querySelectorAll(selector)).some(visible)
 const blocked='dialog[open],.globalModalLayer > *,#pb1635SettingsPanel,[aria-modal=true],.clientGalleryCreateForm,.clientGalleryManager,.simplePrintPilot,#rentalRequestModalV809.open,#rentalDateConfirmModalV811.open,#jalaliCalendarPopover.open,#pbR68FilterSheet.open,#saleCartDrawer.open,.pb1126Loading:not([hidden])'
 function editing(doc){
  if(any(doc,blocked)||any(doc,'textarea:focus,[contenteditable=true]:focus,input:focus:not([readonly])'))return true
  if(Array.from(doc.querySelectorAll('input[type=file]')).some(el=>el.files?.length))return true
  if(doc.querySelector('.pick:checked,.pbR63Day.inRange,.pbR63Day.edge'))return true
  const count=doc.querySelector('#saleCartCount')?.textContent?.trim()||'0'
  return Number(count.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))!==0
 }
 watch(document)
 let fallback=false
 try{
  const panel=Array.from(document.querySelectorAll('.pb1126ContentPanel:not([hidden])')).find(visible)
  const doc=panel?panel.querySelector('iframe')?.contentDocument:document;watch(doc)
  if(doc&&!editing(document)&&!editing(doc)&&!document.documentElement.classList.contains('pb1635SettingsOpen')&&navigator.onLine&&(allowHidden||!document.hidden)&&Date.now()-state.last>=8000){
   const active=doc.querySelector('.rentalPanel.mobileActive')
   fallback=!!(active&&visible(active)&&['financePanel','bookingsPanel','storePanel'].includes(active.id))||
    any(doc,'.financeWorkspace,.clientGalleryListHead,.clientGalleryEmpty,#pbR99LabChooser[data-pb2248-ready]')||
    (doc.body?.classList.contains('pbR96ChoosingStore')&&any(doc,'#storeChooserListR96'))
  }
 }catch{}
 let rendererSafe=false;try{rendererSafe=typeof window.pb2324UiSafe==='function'&&window.pb2324UiSafe(allowHidden)}catch{}
 return {revision,ready:document.readyState==='complete',safe:rendererSafe||fallback}
}
function showApplied(revision){
 const paint=()=>{
  document.getElementById('pb2324NativeApplied')?.remove()
  const el=document.createElement('div');el.id='pb2324NativeApplied';el.dir='rtl';el.setAttribute('role','status')
  el.style.cssText='position:fixed;bottom:32px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:94vw;padding:12px 20px;border:1px solid #b9dfc4;border-radius:12px;background:#edf8f0;color:#166534;box-shadow:0 6px 24px #172b4326;font:600 13px/1.8 Vazirmatn,Tahoma,sans-serif;pointer-events:none'
  el.textContent='ظاهر برنامه به‌روز شد · '+(revision.match(/r\d+/)?.[0].toUpperCase()||revision)
  document.body.append(el);setTimeout(()=>el.remove(),10000)
 }
 if(document.body)paint();else document.addEventListener('DOMContentLoaded',paint,{once:true})
}
function createUiUpdater({win,ses,shell=null,online,delay=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onCheck=()=>{},onApplied=()=>{}}){
 let running=false,lastAttempt=0
 const wc=win.webContents
 const allowed=()=>{try{const u=new URL(wc.getURL());return u.origin===origin&&/^\/photographer(?:\/|$)/.test(u.pathname)}catch{return false}}
 const read=async()=>allowed()?wc.executeJavaScript('('+readPage.toString()+')('+JSON.stringify(typeof win.isVisible==='function'&&!win.isVisible())+')',true):null
 async function server(){
  const response=await ses.fetch(origin+'/photographer?pbUiRevisionCheck='+now(),{cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error('offline')
  const html=await response.text();const header=response.headers?.get?.('x-photobridge-deploy-revision');const revision=revisionOf(html)||(valid(header)?header:'')
  if(!revision)throw Error('revision_missing')
  return revision
 }
 async function run(manual=false,onStatus=()=>{}){
  if(running)return {status:'busy'}
  if(!online()||!allowed())return {status:'offline'}
  if(!manual&&lastAttempt&&now()-lastAttempt<60000)return {status:'deferred'}
  running=true
  try{
   const page=await read()
   if(!page||wc.isLoading())return {status:'deferred'}
   let target,manifest;try{if(shell){manifest=await shell.getManifest();target=manifest.revision}else target=await server();onCheck({time:now(),revision:target,ok:true})}catch(error){onCheck({time:now(),ok:false});throw error}
   if(!manual&&target===page.revision)return {status:'current',revision:target}
   if(!manual&&!page.safe){if(shell)await shell.prepare(manifest);return {status:'deferred',revision:target}}
   if(wc.isLoading()||!allowed())return {status:'busy'}
   // Re-check after the network request: the user may have opened an editor.
   if(!manual&&!(await read())?.safe)return {status:'deferred'}
   lastAttempt=now();onStatus('loading')
   if(shell){
    // Download/verify in the background, but keep the current revision pinned until
    // the same safe-navigation check passes again. A failed transfer changes nothing.
    if(!await shell.prepare(manifest))return {status:'not_confirmed',revision:target}
   }else await ses.clearCache()
   if(!allowed()||wc.isLoading()||(!manual&&!(await read())?.safe))return {status:'deferred'}
   if(shell&&!shell.commit(target))return {status:'not_confirmed',revision:target}
   let finished=false
   const didFinish=()=>{finished=true}
   wc.on('did-finish-load',didFinish)
   try{
   wc.reloadIgnoringCache()
   for(let attempt=0;attempt<40;attempt++){
    await delay(750)
    if(!finished||!allowed()||wc.isLoading())continue
    const loaded=await read().catch(()=>null)
    if(!loaded?.ready||loaded.revision!==target)continue
    await wc.executeJavaScript('('+showApplied.toString()+')('+JSON.stringify(target)+')',true)
    onCheck({time:now(),revision:target,ok:true,applied:true});try{onApplied(target)}catch{};return {status:'applied',revision:target}
   }
   return {status:'not_confirmed',revision:target}
   }finally{wc.removeListener('did-finish-load',didFinish)}
  }catch(error){return {status:'error',reason:error?.message||'unknown'}}
  finally{running=false}
 }
 return {run}
}
module.exports={createUiUpdater,revisionOf}

