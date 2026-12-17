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
 return {revision,ready:document.readyState==='complete',safe:typeof window.pb2324UiSafe==='function'&&window.pb2324UiSafe(allowHidden)}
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
function createUiUpdater({win,ses,online,delay=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onCheck=()=>{},onApplied=()=>{}}){
 let running=false,lastAttempt=0
 const wc=win.webContents
 const allowed=()=>{try{const u=new URL(wc.getURL());return u.origin===origin&&/^\/photographer(?:\/|$)/.test(u.pathname)}catch{return false}}
 const read=async()=>allowed()?wc.executeJavaScript('('+readPage.toString()+')('+JSON.stringify(typeof win.isVisible==='function'&&!win.isVisible())+')',true):null
 async function server(){
  const response=await ses.fetch(origin+'/photographer?pbUiRevisionCheck='+now(),{cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error('offline')
  const revision=revisionOf(await response.text())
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
   let target;try{target=await server();onCheck({time:now(),revision:target,ok:true})}catch(error){onCheck({time:now(),ok:false});throw error}
   if(!manual&&target===page.revision)return {status:'current',revision:target}
   if(!manual&&!page.safe)return {status:'deferred',revision:target}
   if(wc.isLoading()||!allowed())return {status:'busy'}
   // Re-check after the network request: the user may have opened an editor.
   if(!manual&&!(await read())?.safe)return {status:'deferred'}
   lastAttempt=now();onStatus('loading')
   await ses.clearCache()
   if(!allowed()||wc.isLoading()||(!manual&&!(await read())?.safe))return {status:'deferred'}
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
