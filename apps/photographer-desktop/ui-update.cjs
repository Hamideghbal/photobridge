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
 const state=window.__pb2347NativeIdle||(window.__pb2347NativeIdle={last:Date.now(),docs:new WeakSet()})
 const watch=doc=>{
  if(!doc||state.docs.has(doc))return
  state.docs.add(doc);state.last=Date.now()
  for(const event of ['pointerdown','keydown','input','change','submit'])doc.addEventListener(event,()=>{state.last=Date.now()},{capture:true,passive:true})
 }
 const visible=el=>!!el?.getClientRects().length&&el.ownerDocument.defaultView.getComputedStyle(el).visibility!=='hidden'
 const any=(doc,selector)=>Array.from(doc.querySelectorAll(selector)).some(visible)
 const blocked='dialog[open],.globalModalLayer > *,#pb1635SettingsPanel,[aria-modal=true],.clientGalleryCreateForm,.clientGalleryManager,.simplePrintPilot,#pb2313PrintLoad,#rentalRequestModalV809.open,#rentalDateConfirmModalV811.open,#jalaliCalendarPopover.open,#pbR68FilterSheet.open,#saleCartDrawer.open,.pb1126Loading:not([hidden]),.pbR63OfficeOpen'
 function dirty(doc){
  if(Array.from(doc.querySelectorAll('input[type=file]')).some(el=>el.files?.length))return true
  if(doc.querySelector('.pick:checked,.pbR63Day.inRange,.pbR63Day.edge'))return true
  if(Array.from(doc.querySelectorAll('textarea,#notes')).some(el=>String(el.value||'').trim()&&el.value!==el.defaultValue))return true
  const count=doc.querySelector('#saleCartCount')?.textContent?.trim()||'0'
  if(Number(count.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))>0)return true
  // Real editing forms, not read-only toolbar/filter inputs.
  return Array.from(doc.querySelectorAll('form input:not([type=hidden]):not([type=button]):not([type=submit]),form select')).some(el=>{
   if(el.disabled||el.readOnly||!visible(el))return false
   if(el.type==='checkbox'||el.type==='radio')return el.checked!==el.defaultChecked
   if(el.tagName==='SELECT')return Array.from(el.options||[]).some((o,i,opts)=>o.selected!==(o.defaultSelected||(!el.multiple&&i===0&&!opts.some(x=>x.defaultSelected))))
   return !!String(el.value||'').trim()&&el.value!==el.defaultValue
  })
 }
 function editing(doc){return any(doc,blocked)||any(doc,'[contenteditable=true]:focus')||dirty(doc)}
 watch(document)
 const ready=document.readyState!=='loading'
 let safe=false,reason='page_not_ready'
 try{
  const panels=Array.from(document.querySelectorAll('.pb1126ContentPanel'))
  const panel=panels.find(x=>!x.hidden&&visible(x))
  const doc=panel?panel.querySelector('iframe')?.contentDocument:document
  for(const p of panels){const frameDoc=p.querySelector('iframe')?.contentDocument;if(frameDoc){watch(frameDoc);if(dirty(frameDoc))return {revision,ready,safe:false,reason:'unsaved_draft'}}}
  watch(doc)
  if(!ready||!doc||doc.readyState==='loading')return {revision,ready,safe:false,reason:'page_not_ready'}
  if(editing(document)||editing(doc)||document.documentElement.classList.contains('pb1635SettingsOpen'))return {revision,ready,safe:false,reason:'editing'}
  if(Date.now()-state.last<8000||(!allowHidden&&document.hidden))return {revision,ready,safe:false,reason:'waiting_idle'}
  let rendererSafe=false;try{rendererSafe=typeof window.pb2324UiSafe==='function'&&window.pb2324UiSafe(allowHidden)}catch{}
  const active=doc.querySelector('.rentalPanel.mobileActive')
  const rentalSafe=!!(active&&visible(active)&&(['financePanel','bookingsPanel','storePanel','salesPanel'].includes(active.id)||(active.id==='equipmentPanel'&&!active.classList.contains('pbR63OfficeOpen'))))
  const readOnly=any(doc,'.financeWorkspace,.clientGalleryListHead,.clientGalleryEmpty,#pbR99LabChooser[data-pb2248-ready],.photographerPrintWorkspace .ordersList,.photographerPrintWorkspace .orderList,.photographerPrintWorkspace .archiveWorkspace,#storeChooserListR96')
  const emptyLogin=any(document,'.unifiedLoginPage')&&!Array.from(document.querySelectorAll('.unifiedLoginPage input:not([type=hidden])')).some(el=>String(el.value||'').trim())
  const shellHome=!panel&&/^\/photographer\/?$/.test(location.pathname)&&any(document,'#pb1126DesktopHeader,#photographerRoleHeaderV710')
  safe=rendererSafe||rentalSafe||readOnly||emptyLogin||shellHome||!!(panel&&['finance','archive'].includes(panel.dataset.panel))
  reason=safe?'ready':'unsupported_page'
 }catch{reason='page_inspection_failed'}
 return {revision,ready,safe,reason}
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
 const allowed=()=>{try{const u=new URL(wc.getURL());return u.origin===origin&&(/^\/photographer(?:\/|$)/.test(u.pathname)||u.pathname==='/equipment-rental/book'||(u.pathname==='/customer-crm.html'&&u.searchParams.get('portal')==='photographer'))}catch{return false}}
 function bounded(promise,ms=5000){
  let timer
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('renderer_timeout')),ms)})]).finally(()=>clearTimeout(timer))
 }
 const read=async()=>allowed()?bounded(wc.executeJavaScript('('+readPage.toString()+')('+JSON.stringify(typeof win.isVisible==='function'&&!win.isVisible())+')',true)):null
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
  if(!manual&&lastAttempt&&now()-lastAttempt<15000)return {status:'deferred'}
  running=true
  let target='',phase='checking'
  const mainLoading=()=>typeof wc.isLoadingMainFrame==='function'?wc.isLoadingMainFrame():wc.isLoading()
  const report=(status,extra={})=>{onCheck({time:now(),ok:status!=='error',revision:target||undefined,status,...extra});return {status,revision:target,...extra}}
  try{
   let manifest
   if(shell){manifest=await shell.getManifest();target=manifest.revision}else target=await server()
   const page=mainLoading()?null:await read().catch(()=>null)
   if(!manual&&target===page?.revision&&(!shell?.active||shell.active.manifest.revision===target))return report('current')
   // Stage first, independently of page readiness and the renderer's editing state.
   // A slow iframe or a user writing an order must never prevent downloading an update.
   if(shell){
    phase='downloading';onCheck({time:now(),revision:target,ok:true,status:phase})
    if(!await shell.prepare(manifest))return report('not_confirmed',{reason:'stage_rejected'})
   }
   phase='waiting_idle'
   if(!allowed()||mainLoading())return report('deferred',{reason:'main_frame_loading'})
   const safe=await read().catch(()=>null)
   if(!safe?.ready||(!manual&&!safe.safe))return report('deferred',{reason:safe?.reason||'page_not_ready'})
   onStatus('loading')
   if(!shell)await ses.clearCache()
   if(!allowed()||mainLoading()||(!manual&&!(await read())?.safe))return report('deferred',{reason:'page_changed'})
   phase='applying'
   if(shell&&!shell.commit(target))return report('not_confirmed',{reason:'commit_rejected'})
   lastAttempt=now()
   let finished=false
   const didFinish=()=>{finished=true}
   wc.on('did-finish-load',didFinish);wc.on('dom-ready',didFinish)
   try{
    wc.reloadIgnoringCache()
    const deadline=Date.now()+60000
    for(let attempt=0;attempt<80&&Date.now()<deadline;attempt++){
     await delay(750)
     if(!finished||!allowed()||mainLoading())continue
     const loaded=await read().catch(()=>null)
     if(!loaded?.ready||loaded.revision!==target)continue
     // A notification failure is not an update failure: the document revision is authoritative.
     try{await bounded(wc.executeJavaScript('('+showApplied.toString()+')('+JSON.stringify(target)+')',true))}catch{}
     const result=report('applied',{applied:true});try{onApplied(target)}catch{};return result
    }
    return report('not_confirmed',{reason:'navigation_not_confirmed'})
   }finally{wc.removeListener('did-finish-load',didFinish);wc.removeListener('dom-ready',didFinish)}
  }catch(error){return report('error',{reason:phase+': '+String(error?.message||'unknown').slice(0,200)})}
  finally{running=false}
 }

 return {run}
}
module.exports={createUiUpdater,revisionOf,readPage}


