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
 const oneDay=24*60*60*1000;
 let preference='',installed=false,checking=false,lastCheck=-Infinity,frame=0;
 function eligible(){
  if(w!==w.top)return false;
  const path=location.pathname;
  return /^\/photographer(?:\/|$)/.test(path)||
   (['photobridge.ir','www.photobridge.ir'].includes(location.hostname)&&(/^\/$/.test(path)||/^\/login\/?$/.test(path)));
 }
 function visible(el){
  if(!el||el.hidden||!el.getClientRects().length)return false;
  const style=w.getComputedStyle(el);
  return style.display!=='none'&&style.visibility!=='hidden'&&style.opacity!=='0';
 }
 function blocked(){
  if(d.hidden||d.activeElement?.matches?.('input:not([type=button]):not([type=submit]),textarea,[contenteditable=true]'))return true;
  return Array.from(d.querySelectorAll('dialog[open],[aria-modal="true"],.globalModalLayer > *,#pbR1361MobileSplash,#pbAppSplash')).some(visible)||
   Array.from(d.querySelectorAll('input[type=file]')).some(x=>x.files?.length);
 }
 function hiddenByPreference(){
  let saved=preference;
  try{saved=localStorage.getItem(key)||saved}catch{}
  return saved==='installed'||Number(saved)>Date.now();
 }
 function removePoster(){d.getElementById('pb2346AndroidPoster')?.remove()}
 function dismiss(value){
  preference=value;
  try{localStorage.setItem(key,value)}catch{}
  removePoster();
 }
 function snooze(){dismiss(String(Date.now()+oneDay))}
 function layout(poster){
  let bottom=0;
  // Leave the actual bottom navigation accessible; the notice never has a backdrop.
  for(const nav of d.querySelectorAll('.photographerBottomAppNav,.mobileBottomNav,.pbMobileBottomNav,.pbR63BottomNav')){
   if(!visible(nav))continue;
   const rect=nav.getBoundingClientRect();
   if(rect.bottom>=w.innerHeight-30&&rect.top>=w.innerHeight/2)bottom=Math.max(bottom,w.innerHeight-rect.top);
  }
  poster.style.setProperty('--pb2346-nav-offset',Math.ceil(bottom)+'px');
 }
 function poster(){
  if(native()||installed||!eligible()||hiddenByPreference()||blocked()){removePoster();return}
  let el=d.getElementById('pb2346AndroidPoster');
  if(!el){
   el=d.createElement('aside');el.id='pb2346AndroidPoster';el.dir='rtl';
   el.setAttribute('aria-label','پیشنهاد نصب برنامه اندروید فوتوبریج');
   el.innerHTML='<img src="/photobridge-favicon-v0140.png" alt=""><div class="pb2346Copy"><b>نسخه اندروید فوتوبریج</b><p>ارسال عکس در پس‌زمینه، ادامه خودکار سفارش و اعلان وضعیت؛ با همان حساب عکاسی.</p><div class="pb2346Actions"><a class="pb2346BazaarLink" target="_blank" rel="noopener noreferrer">نصب از بازار</a><button type="button" class="pb2346Already">قبلاً نصب کرده‌ام</button></div></div><button type="button" class="pb2346Dismiss" aria-label="فعلاً نه؛ بستن پیشنهاد نصب">×</button>';
   const link=el.querySelector('a');link.href=url;link.addEventListener('click',snooze);
   el.querySelector('.pb2346Already').addEventListener('click',()=>dismiss('installed'));
   el.querySelector('.pb2346Dismiss').addEventListener('click',snooze);
   d.body.append(el);
  }
  layout(el);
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
  new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open','aria-modal']});
  w.addEventListener('photobridge-auth-session-changed',schedule);
  for(const event of ['popstate','pageshow','online','focus','resize'])w.addEventListener(event,schedule);
  for(const event of ['visibilitychange','focusin','focusout','change'])d.addEventListener(event,schedule);
  w.visualViewport?.addEventListener('resize',schedule);
  setInterval(schedule,5000);schedule();
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
