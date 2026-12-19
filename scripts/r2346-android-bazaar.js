/* Android web/PWA migration. Native APKs 0.6.3+ expose PBAndroidTransfer at document start. */
(()=>{
 'use strict';
 const w=window,d=document,root=d.documentElement;
 const android=/Android/i.test(navigator.userAgent||'')||navigator.userAgentData?.platform==='Android';
 if(!android)return;
 const native=()=>!!(w.pbAndroidOfflineShell||w.pbAndroidInstalled||w.pbAndroidBazaar||w.PBAndroidTransfer||w.PBAndroidPolicyUi);
 const url='https://cafebazaar.ir/app/ir.photobridge.preview?l=fa';
 const controls='.pbR1726InstallAction,.mobileHeaderInstall,.pb710InstallButton,.pbMobileInstallHomeAction,.pbMobileInstallMenuButton,#storeInstallBtn';
 const open=()=>{if(!native())w.open(url,'_blank','noopener,noreferrer');};
 function platform(){root.classList.toggle('pb2346Native',native());}
 root.classList.add('pb2346Android');platform();
 w.pb2346Android={url,native,open};
 // Do not store a PWA installation marker or remove any service worker/cache.
 w.addEventListener('beforeinstallprompt',e=>{e.preventDefault();e.stopImmediatePropagation()},true);
 d.addEventListener('click',e=>{
  if(!e.target?.closest?.(controls))return;
  e.preventDefault();e.stopImmediatePropagation();
  open();
 },true);
 // The browser notice does not depend on authentication, account identity or API availability.
 const key='pb:android:bazaar:prompt:r2348';
 let preference='',installed=false,checking=false,lastCheck=-Infinity,frame=0;
 let framedDocs=new Set(),watchedDocs=new WeakSet();
 function eligible(){
  if(w!==w.top)return false;
  const path=location.pathname;
  return /^\/photographer(?:\/|$)/.test(path)||
   ['photobridge.ir','www.photobridge.ir'].includes(location.hostname);
 }
 // R2352: one top-level mobile notice, measured against the actual live chrome.
 const docks='.photographerBottomAppNav,#photographerStoreBottomNav,.mobileBottomNav,.pbMobileBottomNav,.pbR63BottomNav,.labBottomAppNav,.labMobileUtilityRail';
 const actions='#pb765-add,#pb762-add,#pb2043PhotoSend,.pb2044NativeSend,#pbF37PrintComposerActions,#pb2255Brand,#pb2255Back';
 const modals='dialog[open],[aria-modal="true"]:not(#pbR99LabChooser),.globalModalLayer > *,.modalOverlay,.uploadChoiceOverlay,.simplePrintPreviewOverlay,.albumCoverZoomOverlay,.pb1793AddonDialog,#pbR1361MobileSplash,#pbAppSplash,#pbAppSplashV780';
 function visible(el){
  if(!el||el.hidden||!el.getClientRects().length)return false;
  const style=(el.ownerDocument?.defaultView||w).getComputedStyle(el);
  return style.display!=='none'&&style.visibility!=='hidden'&&style.opacity!=='0';
 }
 function activeFrames(){
  const result=[];
  for(const frame of d.querySelectorAll('.pb1106ContentPanel:not([hidden]) iframe')){
   if(!visible(frame))continue;
   try{
    const child=frame.contentDocument;
    if(!child?.documentElement)continue;
    result.push(child);
    if(child.body&&!watchedDocs.has(child)){
     watchedDocs.add(child);new MutationObserver(schedule).observe(child.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open','aria-modal','aria-hidden']});
     for(const name of ['focusin','focusout','change'])child.addEventListener(name,schedule);
    }
   }catch{}
  }
  return result;
 }
 function blocked(doc){
  return doc.hidden||doc.activeElement?.matches?.('input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]')||
   Array.from(doc.querySelectorAll(modals)).some(visible);
 }
 function viewport(){
  const vv=w.visualViewport, height=w.innerHeight;
  return {height,bottom:Math.min(height,(vv?.offsetTop||0)+(vv?.height||height)),keyboard:!!vv&&vv.height<height*.68};
 }
 function setVar(style,key,value){if(style.getPropertyValue(key)!==value)style.setProperty(key,value)}
 function suppressPrompts(on,suspended,frames){
  root.classList.toggle('pb2352InstallVisible',on);
  root.classList.toggle('pb2352NoticeSuspended',suspended);
  const next=new Set(frames);
  for(const doc of framedDocs)if(!next.has(doc))doc.documentElement?.classList.remove('pb2352SuppressPrompts');
  for(const doc of frames)doc.documentElement.classList.toggle('pb2352SuppressPrompts',on||suspended);
  framedDocs=next;
  if(!on)setVar(root.style,'--pb2352-notice-height','0px');
 }
 function hiddenByPreference(){
  let saved=preference;
  try{saved=localStorage.getItem(key)||saved}catch{}
  return saved==='installed'||saved==='dismissed';
 }
 function removePoster(){
  d.getElementById('pb2346AndroidPoster')?.remove();
  if(native()){suppressPrompts(false,false,[]);return}
  const frames=w===w.top?activeFrames():[],view=viewport();
  layout(null,frames,view);
  suppressPrompts(false,!!(view.keyboard||blocked(d)||frames.some(blocked)),frames);
 }
 function dismiss(value){
  preference=value;
  try{localStorage.setItem(key,value)}catch{}
  removePoster();
 }
 function layout(poster,frames,view){
  let top=view.bottom;
  // Include all actual account docks, plus the fixed Print/Album action strip.
  // The embedded panel is resized instead of covering controls inside its iframe.
  for(const el of d.querySelectorAll(frames.length?docks:docks+','+actions)){
   if(!visible(el))continue;
   const rect=el.getBoundingClientRect();
   if(rect.bottom>=view.bottom-240&&rect.top>=view.bottom/2&&rect.top<view.bottom)top=Math.min(top,rect.top);
  }
  const bottom=Math.ceil(Math.max(0,view.height-top));
  if(poster)setVar(poster.style,'--pb2346-nav-offset',bottom+'px');
  setVar(root.style,'--pb2352-notice-bottom',bottom+'px');
  return top;
 }
 function poster(){
  if(native()||installed||!eligible()||hiddenByPreference()){removePoster();return}
  let el=d.getElementById('pb2346AndroidPoster');
  if(!el){
   el=d.createElement('aside');el.id='pb2346AndroidPoster';el.dir='rtl';
   el.setAttribute('aria-label','پیشنهاد نصب برنامه اندروید فوتوبریج');
   el.innerHTML='<img src="/photobridge-favicon-v0140.png" alt=""><div class="pb2346Copy"><b>نسخه اندروید فوتوبریج</b><p>ارسال در پس‌زمینه و اعلان وضعیت سفارش، با همین حساب.</p><div class="pb2346Actions"><a class="pb2346BazaarLink" target="_blank" rel="noopener noreferrer">نصب از بازار</a><button type="button" class="pb2346Already">قبلاً نصب کرده‌ام</button></div></div><button type="button" class="pb2346Dismiss" aria-label="فعلاً نه؛ بستن پیشنهاد نصب">×</button>';
   const link=el.querySelector('a');link.href=url;
   el.querySelector('.pb2346Already').addEventListener('click',()=>dismiss('installed'));
   el.querySelector('.pb2346Dismiss').addEventListener('click',()=>dismiss('dismissed'));
   d.body.append(el);
  }
  const frames=activeFrames(),view=viewport();
  const top=layout(el,frames,view);
  const suspend=view.keyboard||blocked(d)||frames.some(blocked)||top<200;
  if(el.hidden!==!!suspend)el.hidden=!!suspend;
  suppressPrompts(!suspend,!!suspend,frames);
  if(!suspend){
   const height=Math.ceil(el.getBoundingClientRect().height);
   setVar(root.style,'--pb2352-notice-height',height+'px');
  }
 }
 async function checkInstalled(){
  // Only trust an affirmative match from the optional, verified browser API.
  // An empty result is not proof of absence (older APKs/browsers may not support it).
  if(checking||installed||native()||!eligible()||typeof navigator.getInstalledRelatedApps!=='function'||Date.now()-lastCheck<30000)return;
  checking=true;lastCheck=Date.now();
  try{
   const related=await navigator.getInstalledRelatedApps();
   installed=Array.isArray(related)&&related.some(app=>app.platform==='play'&&app.id==='ir.photobridge.preview');
   if(installed)removePoster();
  }catch{}finally{checking=false}
 }
 function label(){
  platform();
  if(native())return;
  for(const el of d.querySelectorAll(controls)){
   if(el.getAttribute('aria-label')!=='دریافت نسخه اندروید از بازار')el.setAttribute('aria-label','دریافت نسخه اندروید از بازار');
   if(el.title!=='دریافت نسخه اندروید از بازار')el.title='دریافت نسخه اندروید از بازار';
   // Preserve React's child structure; the Android-only CSS supplies the visible label.
  }
  const b=d.querySelector('#pbR1726InstallBanner .pbR1726InstallCopy');
  if(b){const strong=b.querySelector('strong'),span=b.querySelector('span');if(strong&&strong.textContent!=='نسخه رسمی اندروید فوتوبریج')strong.textContent='نسخه رسمی اندروید فوتوبریج';if(span&&span.textContent!=='دریافت و نصب از بازار')span.textContent='دریافت و نصب از بازار'}
 }
 function sync(){
  frame=0;label();poster();void checkInstalled();
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(sync)}
 function boot(){
  if(!d.body)return;
  new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open','aria-modal','aria-hidden']});
  w.addEventListener('photobridge-auth-session-changed',schedule);
  for(const event of ['popstate','pageshow','online','focus','resize'])w.addEventListener(event,schedule);
  for(const event of ['visibilitychange','focusin','focusout','change'])d.addEventListener(event,schedule);
  w.visualViewport?.addEventListener('resize',schedule);w.visualViewport?.addEventListener('scroll',schedule);
  d.addEventListener('load',e=>{if(e.target?.tagName==='IFRAME')schedule()},true);
  setInterval(schedule,5000);schedule();
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
