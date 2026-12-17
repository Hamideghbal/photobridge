;(()=>{
 if(window.top!==window||window.photoBridgeQueue||!/Windows NT/i.test(navigator.userAgent)||/Mobile|Android|Windows Phone|Electron/i.test(navigator.userAgent)||navigator.userAgentData?.mobile)return;
 const path='/api/public/photographer-desktop-release';
 const photographerRoute=()=>/^\/photographer(?:\/|$)/.test(location.pathname)&&!/^\/photographer\/(?:login|signup|register|invite|forgot-password|reset-password)(?:\/|$)/.test(location.pathname);
 let ready=null,busy=false,account='',checkedAt=0,generation=0,wasInside=false,scheduled=false,shown=new Set();
 const target=()=>document.querySelector('#pb1126DesktopHeader .pb1124PrimaryActions')||document.querySelector('#photographerRoleHeaderV710 .roleHeaderToolButtons');
 function clear(){
  document.querySelectorAll('a.pbWinDownload').forEach(el=>el.remove());
  const poster=document.getElementById('pbWinPoster');if(poster){try{if(poster.open)poster.close()}catch{}poster.remove()}
 }
 function invalidate(){generation++;account='';checkedAt=0;ready=null;clear()}
 async function mount(){
  if(!photographerRoute()){if(wasInside){wasInside=false;invalidate()}return}
  wasInside=true;
  const header=target();if(!header||busy)return;
  if(account&&header.querySelector('a.pbWinDownload')&&Date.now()-checkedAt<60000){const key='pb:photographer:windows-intro:portal:'+account;let seen=shown.has(key);try{seen=seen||localStorage.getItem(key)==='1'}catch{}if(seen||document.getElementById('pbWinPoster')||document.querySelector('dialog[open],[aria-modal="true"]'))return;}
  if(!account&&checkedAt&&Date.now()-checkedAt<5000)return;
  busy=true;const token=generation;
  try{
   if(!account||Date.now()-checkedAt>=60000){
    const res=await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store'});
    const me=res.ok?await res.json():null;
    if(token!==generation||!photographerRoute())return;
    checkedAt=Date.now();
    const user=me?.user,role=user?.labRole;
    if(role!=='customer'||!user.id){account='';clear();return}
    const id=String(user.id);if(account&&account!==id)clear();account=id;
   }
   if(!ready){
    const r=await fetch(path,{cache:'no-store',credentials:'same-origin'});
    if(!r.ok)return;
    const release=await r.json();
    if(release.channel!=='photographer'||!release.signature||!/^\d+\.\d+\.\d+$/.test(release.version))return;
    ready=release;
   }
   if(token!==generation||!photographerRoute()||!account||!header.isConnected||target()!==header)return;
   let link=header.querySelector('a.pbWinDownload');
   if(!link){document.querySelectorAll('a.pbWinDownload').forEach(el=>el.remove());link=document.createElement('a');link.className='pbWinDownload';link.href=path+'/download';link.textContent='↓ دانلود نسخه ویندوز';link.setAttribute('download','');header.prepend(link)}
   const key='pb:photographer:windows-intro:portal:'+account;
   let seen=shown.has(key);try{seen=seen||localStorage.getItem(key)==='1'}catch{}
   if(seen||document.getElementById('pbWinPoster')||document.querySelector('dialog[open],[aria-modal="true"]'))return;
   const poster=document.createElement('dialog');
   poster.dir='rtl';poster.id='pbWinPoster';poster.setAttribute('aria-labelledby','pbWinTitle');
   poster.innerHTML=`<section><button aria-label="بستن">×</button><b dir="ltr">PhotoBridge • Windows</b><img src="/photobridge-favicon-v0140.png" alt=""><h2 id="pbWinTitle">فوتوبریج روی میز کار عکاس</h2><p>عکس‌ها را انتخاب کنید و سفارش چاپ را حتی در زمان قطعی اینترنت آماده کنید.</p></section><ul><li>ارسال خودکار سفارش‌های در صف پس از اتصال</li><li>دسترسی آفلاین به اطلاعات ذخیره‌شدهٔ لابراتوار</li><li>اعلان تغییر تعرفه، وضعیت سفارش و صدور فاکتور</li></ul><footer><button>فعلاً نه</button></footer>`
   const download=link.cloneNode(true)
   download.textContent='دانلود برای ویندوز ۶۴ بیتی · '+ready.version
   poster.querySelector('footer').prepend(download)
   poster.querySelectorAll('button,a').forEach(el=>el.onclick=()=>poster.close())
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
 window.addEventListener('online',()=>{checkedAt=0;update()});
 setInterval(update,5000);
 update();
})()

// R2319: independent, observable server UI check. Ignore hidden file inputs
// and wait for an idle safe chooser rather than interrupt a draft.
;(()=>{
 if(window.top!==window||!window.photoBridgeQueue)return;
 let busy=false,available='',lastInput=Date.now(),lastAttempt=0;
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
  if(Date.now()-lastInput<5000||(!allowHidden&&document.hidden)||!navigator.onLine||document.documentElement.classList.contains('pb1635SettingsOpen'))return false;
  const blocked='dialog[open],.globalModalLayer > *,#pb1635SettingsPanel,#pb2313PrintLoad,.clientGalleryCreateForm,.clientGalleryManager,[aria-modal=true],#rentalRequestModalV809.open,#rentalDateConfirmModalV811.open,#jalaliCalendarPopover.open,#pbR68FilterSheet.open,#saleCartDrawer.open';
  const dirty='input[type=file],.pick:checked,.pbR63Day.inRange,.pbR63Day.edge';
  function editing(doc){
   if(any(doc,blocked)||any(doc,'textarea:focus,[contenteditable=true]:focus,input:focus:not([readonly])'))return true;
   return Array.from(doc.querySelectorAll(dirty)).some(el=>el.matches('input[type=file]')?!!el.files?.length:visible(el));
  }
  if(editing(document))return false;
  const panel=Array.from(document.querySelectorAll('.pb1126ContentPanel:not([hidden])')).find(visible);
  if(panel){
   const doc=panel.querySelector('iframe')?.contentDocument;watch(doc);
   if(!doc||any(document,'.pb1126ContentPanel:not([hidden]) .pb1126Loading:not([hidden])')||editing(doc))return false;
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
 if(window.photoBridgeQueue.nativeUiUpdater){
  setInterval(()=>{try{watch(document.querySelector('.pb1126ContentPanel:not([hidden]) iframe')?.contentDocument)}catch{}},1000);
  return;
 }
 function apply(){
  if(!available||available===current()||!safe()||Date.now()-lastAttempt<60000)return;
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
   if(res.ok&&valid(next)){available=next===current()?'':next;apply()}
  }catch{}finally{busy=false}
 }
 window.addEventListener('online',check);window.addEventListener('focus',check);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void check()});
 setInterval(()=>{try{watch(document.querySelector('.pb1126ContentPanel:not([hidden]) iframe')?.contentDocument)}catch{}apply()},2000);
 setInterval(check,30000);void check();
})()
