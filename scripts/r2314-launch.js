;(()=>{
 if(window.top!==window||window.photoBridgeQueue||!/Windows NT/i.test(navigator.userAgent)||/Mobile|Android|Windows Phone|Electron/i.test(navigator.userAgent)||navigator.userAgentData?.mobile)return
 const path='/api/public/photographer-desktop-release'
 let ready=false,busy=false
 async function mount(){
  const header=document.querySelector('#pbCanonicalHeaderV624 .pbCanonicalAccounts')
  if(!header||busy||header.querySelector('.pbWinDownload'))return
  busy=true
  try{
   if(!ready){
    const r=await fetch(path,{cache:'no-store'})
    if(!r.ok)return
    const release=await r.json()
    if(release.channel!=='photographer'||!release.signature||!/^\d+\.\d+\.\d+$/.test(release.version))return
    ready=release
   }
   if(!header.isConnected)return
   const link=document.createElement('a')
   link.className='pbWinDownload';link.href=path+'/download';link.textContent='↓ دانلود نسخه ویندوز';link.setAttribute('download','')
   header.prepend(link)
   const key='pb:photographer:windows-intro'
   if(localStorage.getItem(key)||document.getElementById('pbWinPoster'))return
   const poster=document.createElement('dialog')
   poster.dir='rtl';poster.id='pbWinPoster';poster.setAttribute('aria-labelledby','pbWinTitle')
   poster.innerHTML=`<section><button aria-label="بستن">×</button><b dir="ltr">PhotoBridge • Windows</b><img src="/photobridge-favicon-v0140.png" alt=""><h2 id="pbWinTitle">فوتوبریج روی میز کار عکاس</h2><p>عکس‌ها را انتخاب کنید و سفارش چاپ را حتی در زمان قطعی اینترنت آماده کنید.</p></section><ul><li>ارسال خودکار سفارش‌های در صف پس از اتصال</li><li>دسترسی آفلاین به اطلاعات ذخیره‌شدهٔ لابراتوار</li><li>اعلان تغییر تعرفه، وضعیت سفارش و صدور فاکتور</li></ul><footer><button>فعلاً نه</button></footer>`
   const download=link.cloneNode(true)
   download.textContent='دانلود برای ویندوز ۶۴ بیتی · '+ready.version
   poster.querySelector('footer').prepend(download)
   poster.querySelectorAll('button,a').forEach(el=>el.onclick=()=>poster.close())
   poster.onclose=()=>poster.remove()
   document.body.append(poster);poster.showModal();localStorage.setItem(key,'1')
  }catch{}finally{busy=false}
 }
 let seen
 const update=()=>{
  const header=document.querySelector('#pbCanonicalHeaderV624 .pbCanonicalAccounts')
  if(header&&header!==seen){seen=header;void mount()}
 }
 new MutationObserver(update).observe(document.documentElement,{childList:true,subtree:true})
 update()
 window.addEventListener('online',mount)
})()


// Native photographer UI: compare the deployed HTML revision without touching
// the encrypted offline snapshots, session or upload queue. Never reload an editor.
;(()=>{
 if(window.top!==window||!window.photoBridgeQueue)return;
 let busy=false,available='',lastInput=Date.now();
 const current=()=>document.querySelector('meta[name="pb-photo-ui-revision"]')?.content||'';
 const valid=v=>/^20\d{2}-\d{2}-\d{2}-r\d+[-\w]*$/.test(v);
 const idle=()=>Date.now()-lastInput>5000;
 // Confirm an automatic UI reload with the revision actually loaded, not
 // merely the one advertised by the server.
 function announceApplied(){
  const revision=current();
  if(!valid(revision))return;
  try{
   if(sessionStorage.getItem('pb2317-ui-reload')!==revision)return;
   sessionStorage.removeItem('pb2317-ui-reload');
  }catch{return}
  const note=document.createElement('div');
  note.className='pb2318UiApplied';note.dir='rtl';note.setAttribute('role','status');
  note.textContent='ظاهر برنامه به‌روز شد · '+(revision.match(/r\d+/)?.[0].toUpperCase()||revision);
  document.body.append(note);setTimeout(()=>note.remove(),6500);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',announceApplied,{once:true});else announceApplied();
 function safe(){
  if(!idle()||document.hidden||!navigator.onLine||document.documentElement.classList.contains('pb1635SettingsOpen')||
    document.querySelector('dialog[open],.globalModalLayer,#pb1635SettingsPanel,#pb2313PrintLoad,input[type=file]'))return false;
  const path=location.pathname;
  if(/^\/photographer(?:\/login)?\/?$/.test(path)&&!document.querySelector('#pb1126DesktopHeader'))return !document.querySelector('input:focus');
  const panel=document.querySelector('.pb1126ContentPanel:not([hidden])');
  if(panel){
   const doc=panel.querySelector('iframe')?.contentDocument;
   if(!doc||panel.querySelector('.pb1126Loading:not([hidden])')||doc.querySelector('dialog[open],.globalModalLayer,input:focus'))return false;
   if(panel.dataset.panel==='print')return !!doc.querySelector('#pbR99LabChooser[data-pb2248-ready]')?.offsetHeight;
   if(panel.dataset.panel==='store')return doc.body.classList.contains('pbR96ChoosingStore')&&!!doc.querySelector('#storeChooserListR96')?.offsetHeight;
   return false;
  }
  return !!document.querySelector('#pbR99LabChooser[data-pb2248-ready]')?.offsetHeight;
 }
 function apply(){
  if(!available||!safe())return;
  // A session marker prevents repeated reloads if the deployment is rolling out.
  try{
   if(sessionStorage.getItem('pb2317-ui-reload')===available)return;
   sessionStorage.setItem('pb2317-ui-reload',available);
  }catch{return}
  location.reload();
 }
 async function check(){
  if(busy||!navigator.onLine||!valid(current()))return;
  busy=true;
  try{
   const res=await fetch('/photographer?pbUiRevisionCheck=1',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});
   const next=res.headers.get('x-photobridge-deploy-revision')||'';
   await res.body?.cancel();
   if(res.ok&&!res.redirected&&valid(next)&&next!==current()){available=next;apply()}
  }catch{}finally{busy=false}
 }
 for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,()=>{lastInput=Date.now()},{capture:true,passive:true});
 window.addEventListener('online',check);
 window.addEventListener('focus',check);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void check()});
 setInterval(check,120000);setInterval(apply,5000);
 void check();
})()
