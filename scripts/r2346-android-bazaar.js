/* Android web/PWA migration. Native APKs 0.6.3+ expose PBAndroidTransfer at document start. */
(()=>{
 'use strict';
 const w=window,d=document,root=d.documentElement;
 const android=/Android/i.test(navigator.userAgent||'')||navigator.userAgentData?.platform==='Android';
 if(!android)return;
 const native=()=>!!(w.pbAndroidInstalled||w.pbAndroidBazaar||w.PBAndroidTransfer||w.PBAndroidPolicyUi);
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
 const auth=()=>w===w.top&&/^\/photographer(?:\/|$)/.test(location.pathname)&&
  d.body?.classList.contains('pbAuthenticatedPhotographerPortal')&&
  !d.querySelector('#root .unifiedLoginPage,#root .passwordResetCard');
 const blocked=()=>d.hidden||d.querySelector('dialog[open],[aria-modal="true"],.globalModalLayer > *,input[type=file]:focus,textarea:focus,[contenteditable=true]:focus')||
  Array.from(d.querySelectorAll('input[type=file]')).some(x=>x.files?.length);
 const seenHere=new Set();
 const keyFor=id=>'pb:photographer:android-intro:r2346:'+id;
 let account='',lastCheck=0,busy=false,generation=0,frame=0;
 function seen(key){try{return seenHere.has(key)||localStorage.getItem(key)==='1'}catch{return seenHere.has(key)}}
 function mark(key){seenHere.add(key);try{localStorage.setItem(key,'1')}catch{}}
 function closePoster(){const dlg=d.getElementById('pb2346AndroidPoster');if(dlg){if(dlg.open)dlg.close();dlg.remove()}}
 function poster(id){
  const key=keyFor(id);
  if(native()||!auth()||seen(key)||blocked()||d.getElementById('pb2346AndroidPoster'))return;
  const dlg=d.createElement('dialog');dlg.id='pb2346AndroidPoster';dlg.dir='rtl';
  dlg.setAttribute('aria-labelledby','pb2346Title');
  dlg.innerHTML='<section><button type="button" aria-label="بستن">×</button><b dir="ltr">PhotoBridge • Android</b><img src="/photobridge-favicon-v0140.png" alt=""><h2 id="pb2346Title">فوتوبریج، این بار با برنامه اندروید</h2><p>نسخه رسمی را از بازار دریافت کنید و با همان حساب عکاسی وارد شوید.</p></section><ul><li>ارسال عکس‌ها در پس‌زمینه با صف ارسال برنامه</li><li>ادامه ارسال سفارش‌های در صف پس از اتصال اینترنت</li><li>دسترسی به اطلاعات ذخیره‌شده در زمان قطعی اینترنت</li><li>اعلان وضعیت سفارش‌ها و دسترسی مستقیم از صفحه گوشی</li></ul><p class="pb2346Hint">قبل از کنار گذاشتن نسخه تحت وب، ارسال سفارش‌های در حال انجام را کامل کنید.</p><footer><a class="pb2346BazaarLink" target="_blank" rel="noopener noreferrer">دریافت از بازار</a><button type="button">فعلاً نه</button></footer>';
  dlg.querySelector('a').href=url;
  dlg.querySelectorAll('button,a').forEach(el=>el.addEventListener('click',()=>dlg.close()));
  dlg.addEventListener('close',()=>dlg.remove(),{once:true});
  d.body.append(dlg);
  try{dlg.showModal();mark(key)}catch{dlg.remove()}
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
 async function sync(){
  frame=0;label();
  if(native()||!auth()){if(account){account='';generation++;lastCheck=0}closePoster();return}
  if(account){poster(account);return}
  if(busy||Date.now()-lastCheck<5000||!navigator.onLine)return;
  busy=true;lastCheck=Date.now();const token=generation;
  try{
   const r=await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store',headers:{'x-photobridge-portal':'photographer'}});
   if(!r.ok||token!==generation||!auth())return;
   const data=await r.json(),u=data?.user;
   if(token!==generation||!auth()||u?.labRole!=='customer')return;
   const id=u.userId||u.id||u.mobile;
   if(id){account=String(id);poster(account)}
  }catch{}finally{busy=false}
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(sync)}
 function reset(){generation++;account='';lastCheck=0;closePoster();schedule()}
 function boot(){
  if(!d.body)return;
  new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  w.addEventListener('photobridge-auth-session-changed',reset);
  w.addEventListener('popstate',schedule);w.addEventListener('pageshow',schedule);
  w.addEventListener('online',schedule);d.addEventListener('visibilitychange',schedule);
  setInterval(schedule,5000);schedule();
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
