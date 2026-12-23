;(()=>{
 if(window.top!==window||window.photoBridgeQueue||/Electron/i.test(navigator.userAgent))return;
 // R2360: new manual installations use only the signed, Win7-compatible channel.
 // The separate modern updater endpoint remains unchanged for installed clients.
 // R2356: detect OS bitness, not browser process bitness (WOW64 is 64-bit OS).
 async function detectWindowsArch(nav){
  const ua=String(nav.userAgent||''),legacy=/Windows NT (?:6\.[123]|5\.)/i.test(ua);
  if(!/Windows/i.test(ua)&&nav.userAgentData?.platform!=='Windows')return {arch:null,legacy:false};
  try{
   if(nav.userAgentData?.getHighEntropyValues){
    const h=await Promise.race([nav.userAgentData.getHighEntropyValues(['architecture','bitness','wow64']),new Promise(r=>setTimeout(()=>r(null),1000))]);
    if(h?.wow64===true)return {arch:'x64',legacy};
    if(h?.architecture==='arm')return {arch:null,legacy};
    if(h?.bitness==='64')return {arch:'x64',legacy};
    if(h?.bitness==='32')return {arch:'ia32',legacy};
   }
  }catch{}
  if(/WOW64|Win64|x64|AMD64/i.test(ua))return {arch:'x64',legacy};
  if(/Win32|(?:^|[ (;])(?:x86|i[3-6]86)(?:[ );]|$)/i.test(ua))return {arch:'ia32',legacy};
  return {arch:null,legacy};
 }
 function pickInstaller(os,variants){
  if(os.arch==='ia32')return variants.ia32||null;
  if(os.arch==='x64')return variants.x64||null;
  return null;
 }
 async function getInstallers(){
  const os=await detectWindowsArch(navigator);
  const read=async(url,arch,legacy=false)=>{try{
   const r=await fetch(url,{cache:'no-store',credentials:'same-origin',...(typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(10000)}:{})});if(!r.ok)return null;
   const m=await r.json();if(!/^\d+\.\d+\.\d+$/.test(m.version)||legacy&&(m.channel!=='photographer-legacy'||m.arch!==arch))return null;
   return {version:m.version,arch,legacy,url:url+'/download'};
  }catch{return null}};
  const [ia32,x64]=await Promise.all([read('/api/public/photographer-legacy-ia32','ia32',true),read('/api/public/photographer-legacy-x64','x64',true)]);
  const variants={ia32,x64},primary=pickInstaller(os,variants);
  const choices=[ia32,x64].filter(Boolean);
  return primary?{...primary,choices}:!os.arch&&choices.length?{version:null,url:null,arch:null,choices}:null;
 }
 function label(item){return 'دانلود ویندوز '+(item.arch==='ia32'?'۳۲':'۶۴')+' بیتی · '+item.version}
 function pickDialog(choices){
  if(document.getElementById('pbWinArchPicker'))return;
  const dialog=document.createElement('dialog');dialog.id='pbWinArchPicker';dialog.dir='rtl';
  dialog.innerHTML='<section><h2>انتخاب نسخه ویندوز</h2><p>نوع سیستم را از Settings → System → About یا Computer → Properties بررسی کنید.</p></section><footer></footer>';
  const footer=dialog.querySelector('footer');
  for(const item of choices){const a=document.createElement('a');a.className='pbWinDownload';a.href=item.url;a.textContent=label(item);a.onclick=()=>dialog.close();footer.append(a)}
  const close=document.createElement('button');close.textContent='بستن';close.onclick=()=>dialog.close();footer.append(close);
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
 }
 const photographerRoute=()=>/^\/photographer(?:\/|$)/.test(location.pathname)&&!/^\/photographer\/(?:login|signup|register|invite|forgot-password|reset-password)(?:\/|$)/.test(location.pathname);
 let ready=null,busy=false,account='',checkedAt=0,releaseCheckedAt=0,generation=0,wasInside=false,scheduled=false,shown=new Set();
 const target=()=>{for(const selector of ['#pb1126DesktopHeader .pb1124PrimaryActions','#photographerRoleHeaderV710 .roleHeaderToolButtons','#photographerRoleHeaderV710 .pb1124PrimaryActions','#photographerRoleHeaderV710,#photographerStoreRoleHeader']){const el=document.querySelector(selector);if(el&&(!el.getClientRects||el.getClientRects().length)&&(!el.ownerDocument?.defaultView||el.ownerDocument.defaultView.getComputedStyle(el).visibility!=='hidden'))return el}return null};
 function clear(){
  document.querySelectorAll('a.pbWinDownload,button.pbWinArchOptions').forEach(el=>el.remove());
  const picker=document.getElementById('pbWinArchPicker');if(picker){try{picker.close()}catch{}picker.remove()}
  const poster=document.getElementById('pbWinPoster');if(poster){try{if(poster.open)poster.close()}catch{}poster.remove()}
 }
 function invalidate(){generation++;account='';checkedAt=0;releaseCheckedAt=0;ready=null;clear()}
 async function mount(){
  if(!photographerRoute()){if(wasInside){wasInside=false;invalidate()}return}
  wasInside=true;
  const header=target();if(!header||busy)return;
  if(account&&header.querySelector('a.pbWinDownload')&&Date.now()-checkedAt<60000&&Date.now()-releaseCheckedAt<60000){const key='pb:photographer:windows-intro:portal:r2336:'+account;let seen=shown.has(key);try{seen=seen||localStorage.getItem(key)==='1'}catch{}if(seen||document.getElementById('pbWinPoster')||document.querySelector('dialog[open],[aria-modal="true"]'))return;}
  if(!account&&checkedAt&&Date.now()-checkedAt<5000)return;
  busy=true;const token=generation;
  try{
   if(!account||Date.now()-checkedAt>=60000){
    const res=await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store',headers:{'x-photobridge-portal':'photographer'}});
    if(!res.ok&&res.status!==401&&res.status!==403)return;
    const me=res.ok?await res.json():null;
    if(token!==generation||!photographerRoute())return;
    checkedAt=Date.now();
    const user=me?.user,role=user?.labRole,identity=user?.userId||user?.id||user?.mobile;
    if(role!=='customer'||!identity){account='';clear();return}
    const id=String(identity);if(account&&account!==id)clear();account=id;
   }
   if(!releaseCheckedAt||Date.now()-releaseCheckedAt>=(ready?60000:15000)){
    releaseCheckedAt=Date.now();
    try{ready=await getInstallers()}catch{ready=null}
   }
   if(token!==generation||!photographerRoute()||!account||!header.isConnected||target()!==header)return;
   let link=header.querySelector('a.pbWinDownload');
   if(ready&&!link){document.querySelectorAll('a.pbWinDownload:not(#pbWinPoster a):not(#pbWinArchPicker a)').forEach(el=>el.remove());link=document.createElement('a');link.className='pbWinDownload';header.prepend(link)}
   let manual=header.querySelector('button.pbWinArchOptions');
   if(ready&&link){
    const href=ready.url||'#',caption=ready.url?'↓ ویندوز '+(ready.arch==='ia32'?'۳۲':'۶۴')+' بیتی':'انتخاب نسخه ویندوز';
    if(link.getAttribute('href')!==href)link.setAttribute('href',href);
    if(link.textContent!==caption)link.textContent=caption;
    link.title=ready.url?label(ready)+' (سازگار با ویندوز ۷ و جدیدتر)':caption;
    link.onclick=ready.url?null:e=>{e.preventDefault();if(ready)pickDialog(ready.choices)};
    if(ready.url)link.setAttribute('download','');else link.removeAttribute('download');
    if(ready.url&&ready.choices.length>1){
     if(!manual){document.querySelectorAll('button.pbWinArchOptions').forEach(el=>el.remove());manual=document.createElement('button');manual.type='button';manual.className='pbWinArchOptions';manual.textContent='۳۲ / ۶۴';manual.title='انتخاب دستی نسخه ویندوز';manual.setAttribute('aria-label',manual.title);header.prepend(manual)}
     manual.onclick=()=>{if(ready)pickDialog(ready.choices)};
    }else manual?.remove();
   }else{link?.remove();manual?.remove();link=null}

   const openPoster=document.getElementById('pbWinPoster');
   if(openPoster&&!ready)openPoster.querySelector('a.pbWinDownload')?.remove();
   if(openPoster&&ready&&link&&openPoster.querySelector('a.pbWinDownload')){
    const previous=openPoster.querySelector('a.pbWinDownload');previous.href=ready.url||'#';previous.textContent=ready.url?label(ready):'انتخاب نسخه ویندوز';
   }
   if(openPoster&&ready&&link&&!openPoster.querySelector('a.pbWinDownload')){
    const download=link.cloneNode(true);download.textContent=ready.url?label(ready):'انتخاب نسخه ویندوز';
    download.onclick=e=>{if(!ready.url)e.preventDefault();openPoster.close();if(!ready.url)pickDialog(ready.choices)};openPoster.querySelector('footer').prepend(download);
   }
   const key='pb:photographer:windows-intro:portal:r2336:'+account;
   let seen=shown.has(key);try{seen=seen||localStorage.getItem(key)==='1'}catch{}
   if(seen||document.getElementById('pbWinPoster')||document.querySelector('dialog[open],[aria-modal="true"]'))return;
   const poster=document.createElement('dialog');
   poster.dir='rtl';poster.id='pbWinPoster';poster.setAttribute('aria-labelledby','pbWinTitle');
   poster.innerHTML=`<section><button aria-label="بستن">×</button><b dir="ltr">PhotoBridge • Windows</b><img src="/photobridge-favicon-v0140.png" alt=""><h2 id="pbWinTitle">فوتوبریج روی میز کار عکاس</h2><p>عکس‌ها را انتخاب کنید و سفارش چاپ را حتی در زمان قطعی اینترنت آماده کنید.</p></section><ul><li>ارسال خودکار سفارش‌های در صف پس از اتصال</li><li>دسترسی آفلاین به اطلاعات ذخیره‌شدهٔ لابراتوار</li><li>اعلان تغییر تعرفه، وضعیت سفارش و صدور فاکتور</li></ul><footer><button>فعلاً نه</button></footer>`
   if(ready&&link){const download=link.cloneNode(true);download.textContent=ready.url?label(ready):'انتخاب نسخه ویندوز';poster.querySelector('footer').prepend(download)}
   poster.querySelectorAll('button,a').forEach(el=>el.onclick=e=>{if(el.matches?.('a')&&!ready?.url)e.preventDefault();poster.close();if(el.matches?.('a')&&!ready?.url)pickDialog(ready.choices)});
   if(ready?.url&&ready.choices.length>1){const other=document.createElement('button');other.type='button';other.textContent='سایر نسخه‌ها';other.onclick=()=>{poster.close();pickDialog(ready.choices)};poster.querySelector('footer').append(other)}
   poster.onclose=()=>poster.remove()
   document.body.append(poster);try{poster.showModal()}catch{poster.remove();return}shown.add(key);try{localStorage.setItem(key,'1')}catch{}
  }catch{}finally{busy=false}
 }
 function update(){
  if(!photographerRoute()){if(wasInside){wasInside=false;invalidate()}return}
  if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;void mount()})
 }
 new MutationObserver(update).observe(document.documentElement,{childList:true,subtree:true});
 window.addEventListener('popstate',update);
 window.addEventListener('photobridge-auth-session-changed',()=>{invalidate();update()});
 window.addEventListener('online',()=>{checkedAt=0;releaseCheckedAt=0;update()});
 setInterval(update,5000);
 update();
})()

// R2319: independent, observable server UI check. Ignore hidden file inputs
// and wait for an idle safe chooser rather than interrupt a draft.
;(()=>{
 if(window.top!==window||!window.photoBridgeQueue)return;
 let busy=false,available='',availableSince=0,lastInput=Date.now(),lastAttempt=0;
 const current=()=>document.querySelector('meta[name="pb-photo-ui-revision"]')?.content||'';
 const valid=v=>/^20\d{2}-\d{2}-\d{2}-r\d+[-\w]*$/.test(v);
 const visible=el=>!!el?.getClientRects().length&&el.ownerDocument.defaultView.getComputedStyle(el).visibility!=='hidden';
 const any=(doc,selector)=>Array.from(doc.querySelectorAll(selector)).some(visible);
 const recordKey='pb2319-ui-reload';
 function announceApplied(){
  const revision=current();if(!valid(revision))return;
  try{
   const marker=JSON.parse(sessionStorage.getItem(recordKey)||'null');
   if(marker?.revision!==revision&&sessionStorage.getItem('pb2317-ui-reload')!==revision)return;
   sessionStorage.removeItem(recordKey);sessionStorage.removeItem('pb2317-ui-reload');
  }catch{return}
  const note=document.createElement('div');note.className='pb2318UiApplied';note.dir='rtl';note.setAttribute('role','status');
  note.textContent='ظاهر برنامه به‌روز شد · '+(revision.match(/r\d+/)?.[0].toUpperCase()||revision);
  document.body.append(note);setTimeout(()=>note.remove(),8000);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',announceApplied,{once:true});else announceApplied();
 const watched=new WeakSet();
 function watch(doc){
  if(!doc||watched.has(doc))return;watched.add(doc);
  for(const event of ['pointerdown','keydown','input','change'])doc.addEventListener(event,()=>{lastInput=Date.now()},{capture:true,passive:true});
 }
 watch(document);
 function safe(allowHidden=false){
  if(document.readyState!=='complete'||Date.now()-lastInput<5000||(!allowHidden&&document.hidden)||!navigator.onLine||document.documentElement.classList.contains('pb1635SettingsOpen'))return false;
  const blocked='dialog[open],.globalModalLayer > *,#pb1635SettingsPanel,#pb2313PrintLoad,.clientGalleryCreateForm,.clientGalleryManager,[aria-modal=true],#rentalRequestModalV809.open,#rentalDateConfirmModalV811.open,#jalaliCalendarPopover.open,#pbR68FilterSheet.open,#saleCartDrawer.open';
  const dirty='input[type=file],.pick:checked,.pbR63Day.inRange,.pbR63Day.edge,#notes';
  function editing(doc){
   if(any(doc,blocked)||any(doc,'textarea:focus,[contenteditable=true]:focus,input:focus:not([readonly])'))return true;
   return Array.from(doc.querySelectorAll(dirty)).some(el=>el.matches('input[type=file]')?!!el.files?.length:el.matches('.pick:checked')?true:el.matches('#notes')?!!el.value?.trim():visible(el));
  }
  if(editing(document))return false;
  const panel=Array.from(document.querySelectorAll('.pb1126ContentPanel:not([hidden])')).find(visible);
  if(panel){
   const doc=panel.querySelector('iframe')?.contentDocument;watch(doc);
   if(!doc||doc.readyState!=='complete'||any(document,'.pb1126ContentPanel:not([hidden]) .pb1126Loading:not([hidden])')||editing(doc))return false;
   if(panel.dataset.panel==='print'){
    if(any(doc,'#pbR99LabChooser[data-pb2248-ready]'))return true;
    if(any(doc,'.simplePrintPilot,.clientGalleryCreateForm,.clientGalleryManager,form textarea,form input:not([readonly]):not([type=hidden])'))return false;
    return any(doc,'.financeWorkspace,.photographerPrintWorkspace .ordersList,.photographerPrintWorkspace .orderList,.photographerPrintWorkspace .archiveWorkspace');
   }
   if(panel.dataset.panel==='store'){
    if(doc.body?.classList.contains('pbR96ChoosingStore')&&any(doc,'#storeChooserListR96'))return true;
    const active=doc.querySelector('.rentalPanel.mobileActive');
    if(!active||!visible(active))return false;
    if(['financePanel','bookingsPanel','storePanel'].includes(active.id))return !any(doc,'#saleCartDrawer.open,.pick:checked');
    if(active.id==='salesPanel')return !any(doc,'#saleCartDrawer.open')&&Number((doc.querySelector('#saleCartCount')?.textContent||'0').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))===0;
    return active.id==='equipmentPanel'&&!active.classList.contains('pbR63OfficeOpen')&&any(doc,'#pbR63RentalCalendar')&&!active.querySelector('.pbR63Day.inRange,.pbR63Day.edge,.pick:checked');
   }
   if(['archive','finance'].includes(panel.dataset.panel))return true;
   if(panel.dataset.panel==='gallery')return any(doc,'.clientGalleryListHead,.clientGalleryEmpty');
   return false;
  }
  if(any(document,'#pbR99LabChooser[data-pb2248-ready],.clientGalleryListHead,.clientGalleryEmpty,.financeWorkspace'))return true;
  if(/^\/photographer\/?$/.test(location.pathname)&&!any(document,'form textarea,form input:not([readonly]):not([type=hidden]),.simplePrintPilot,.clientGalleryCreateForm,.clientGalleryManager'))return true;
  return /^\/photographer\/(?:login|signup)\/?$/.test(location.pathname)&&!any(document,'form input:not([type=hidden])');
 }
 window.pb2324UiSafe=(allowHidden=false)=>{try{return safe(allowHidden===true)}catch{return false}};
 // The installed native checker gets the first chance. Do not disable the
 // server-delivered recovery path when it cannot complete an automatic update.
 // This also repairs already-installed builds after their next normal page load.
 if(window.photoBridgeQueue.nativeUiBundle)return;
 const nativeUpdater=!!window.photoBridgeQueue.nativeUiUpdater;
 function apply(){
  if(!available||available===current()||!safe(nativeUpdater)||Date.now()-lastAttempt<60000||(nativeUpdater&&Date.now()-availableSince<15000))return;
  try{
   const marker=JSON.parse(sessionStorage.getItem(recordKey)||'null');
   if(marker?.revision===available&&Date.now()-marker.at<120000)return;
   sessionStorage.setItem(recordKey,JSON.stringify({revision:available,at:Date.now()}));
  }catch{return}
  lastAttempt=Date.now();location.reload();
 }
 async function check(){
  if(busy||!navigator.onLine||!valid(current()))return;
  busy=true;
  try{
   const res=await fetch('/photographer?pbUiRevisionCheck='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});
   const html=await res.text();
   const next=new DOMParser().parseFromString(html,'text/html').querySelector('meta[name="pb-photo-ui-revision"]')?.content||res.headers.get('x-photobridge-deploy-revision')||'';
   if(res.ok&&valid(next)){const target=next===current()?'':next;if(target!==available){available=target;availableSince=Date.now()}apply()}
  }catch{}finally{busy=false}
 }
 window.addEventListener('online',check);window.addEventListener('focus',check);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void check()});
 setInterval(()=>{try{watch(document.querySelector('.pb1126ContentPanel:not([hidden]) iframe')?.contentDocument)}catch{}apply()},2000);
 setInterval(check,15000);void check();
})()
