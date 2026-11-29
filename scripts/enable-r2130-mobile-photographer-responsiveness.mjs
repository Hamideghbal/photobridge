import fs from 'node:fs';
import zlib from 'node:zlib';
import {spawnSync} from 'node:child_process';

function once(s,a,b){if(s.split(a).length!==2)throw Error('R2130 anchor '+a.slice(0,100));return s.replace(a,()=>b)}
export function installLogout(w){
 if(w.pb2130PhotographerLogout||!w.fetch)return;
 const native=w.fetch.bind(w);let busy=false;
 w.pb2130PhotographerLogout=function(){
  if(!w.matchMedia('(max-width:820px)').matches||w.pbNativeStorage||/Electron/i.test(w.navigator?.userAgent||''))return false;
  if(!/^\/photographer(?:\/|$)/.test(w.location.pathname)||/^\/photographer\/(?:login|signup|register|invite)(?:\/|$)/.test(w.location.pathname))return false;
  if(['pbAdminShop','pbStorePreview','pbDesktopContent','pbDesktopPanel','impersonation','maintenance_preview','token','invite','reset','code'].some(k=>new w.URLSearchParams(w.location.search).has(k))||/(?:impersonation|token|reset)=/i.test(w.location.hash||''))return false;
  try{
   if(w.sessionStorage.getItem('lablink_test_session')||w.sessionStorage.getItem('photobridge_admin_impersonation'))return false;
   if(w!==w.top){
    if(new w.URLSearchParams(w.location.search).get('pbEmbeddedStore')!=='1'||w.top.location.origin!==w.location.origin)return false;
    return w.top.pb2130PhotographerLogout?.()===true;
   }
  }catch{return false}
  if(busy)return true;
  busy=true;
  const root=w.document.documentElement;
  root.classList.add('pb2130LogoutPending');
  void (async()=>{
   let timer,cleanupTimer;
   const cleanup=new w.AbortController(),controller=new w.AbortController();
   try{
    // Keep the existing role-aware push cleanup, but never let it block logout.
    if(typeof w.PB783UnsubscribePushForLogout==='function'){
     await Promise.race([Promise.resolve().then(()=>w.PB783UnsubscribePushForLogout(cleanup.signal)).catch(()=>{}),new Promise(resolve=>{cleanupTimer=w.setTimeout(()=>{cleanup.abort();resolve()},1000)})]);
    }
    w.clearTimeout(cleanupTimer);
    timer=w.setTimeout(()=>controller.abort(),10000);
    const response=await native('/api/auth/logout',{method:'POST',credentials:'include',cache:'no-store',headers:{'x-photobridge-portal':'photographer'},signal:controller.signal});
    if(!response.ok||(await response.json()).ok!==true)throw Error('logout_not_confirmed');
    if(typeof w.pb2112FinishPhotographerLogout==='function')w.pb2112FinishPhotographerLogout();
    else{
     try{w.sessionStorage.removeItem('pb2092-account-handoff');if(w.localStorage.getItem('photobridge:pwa:last-portal')==='photographer')w.localStorage.removeItem('photobridge:pwa:last-portal')}catch{}
     w.location.replace('/photographer/login?logged_out=1');
    }
   }catch{root.classList.remove('pb2130LogoutPending');w.alert('خروج تأیید نشد؛ اتصال را بررسی کنید و دوباره تلاش کنید.')}
   finally{w.clearTimeout(timer);w.clearTimeout(cleanupTimer);busy=false}
  })();
  return true;
 };
}
export function patchBundle(s){
 if(s.includes('PB2130 authenticated mobile shell'))return s;
 const start=s.indexOf('function Hf(');
 if(start<0)throw Error('R2130 photographer shell missing');
 const guard='!p)return e.jsx("main",{className:"pageMain",children:"در حال بارگذاری…"});';
 const pos=s.indexOf(guard,start);
 if(pos<0||pos-start>50000)throw Error('R2130 photographer loading guard');
 const button=(label,icon,action)=>'e.jsxs("button",{type:"button","aria-label":'+JSON.stringify(label)+',onClick:'+action+',children:[e.jsx("span",{className:"photographerBottomNavIcon '+icon+'","aria-hidden":"true"}),e.jsx("em",{children:'+JSON.stringify(label)+'})]})';
 const dock='e.jsx("nav",{className:"mobileRoleUtilityRail photographerMobileUtilityRail mobileRoleUtilityRailGrouped photographerBottomAppNav pb2130PendingDock","aria-label":"ناوبری اصلی عکاس",children:e.jsxs("div",{className:"mobileRailPrimaryGroup photographerBottomAppNavGrid",children:['+[button('چاپ','print','()=>Dn("/photographer/labs?intent=print")'),button('گالری','gallery','()=>Le("clients")'),button('فروشگاه','store','()=>location.assign("/equipment-rental/book")')].join(',')+']})})';
 const shell='/* PB2130 authenticated mobile shell */window.matchMedia("(max-width:820px)").matches&&!window.pbNativeStorage?e.jsxs("main",{className:"pageMain photographerMain pb2130PendingHome",children:[e.jsxs("header",{className:"pb2130PendingHeader",children:[e.jsx("b",{children:"حساب عکاس"}),e.jsxs("details",{children:[e.jsx("summary",{children:"منو"}),e.jsx("button",{type:"button",onClick:()=>Le("settings"),children:"تنظیمات"}),e.jsx("button",{type:"button",onClick:a,children:"خروج"})]}),e.jsx("button",{type:"button",onClick:a,children:"خروج"})]}),e.jsxs("section",{className:"pb2130HomeStatus",role:"status",children:[e.jsx("p",{children:"در حال دریافت اطلاعات حساب…"}),e.jsx("button",{type:"button",onClick:()=>{if(!fe.current)void De().catch(()=>{})},children:"تلاش دوباره"})]}),'+dock+']}):e.jsx("main",{className:"pageMain",children:"در حال بارگذاری…"})';
 s=s.slice(0,pos)+s.slice(pos).replace(guard,()=> '!p)return '+shell+';');
 s=once(s,'const L=async()=>{const $=oh()||"";try{await Me("/api/auth/logout"', 'const L=async()=>{const $=oh()||"";if($==="photographer"&&window.pb2130PhotographerLogout?.())return;try{await Me("/api/auth/logout"');
 return s;
}
export function relevantDock(records,dock){
 if(!dock||!dock.isConnected)return true;
 const selector='.photographerBottomAppNav,#photographerStoreBottomNav';
 return records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.(selector)||n.querySelector?.(selector))));
}
export function patchPanel(s){
 if(s.includes('PB2130 scoped dock observer'))return s;
 if(s.includes('/* PB2107 relevant dock mutations */')){
  s=s.replaceAll('pb2107ResizeObserver','resizeObserver');
  const start=s.indexOf('new MutationObserver(records=>{ /* PB2107 relevant dock mutations */');
  const end=s.indexOf('.observe(document.body,{childList:true,subtree:true})',start);
  if(end<start)throw Error('R2130 dock observer boundary missing');
  s=s.slice(0,start)+'new MutationObserver(records=>{if(relevantDock(records,dock))pb2103QueueSync()})'+s.slice(end);
 }else{
  s=once(s,'let dock,dockObserver,selected=null','let dock,dockObserver,resizeObserver,selected=null');
  s=once(s,'dockObserver?.disconnect();dock=nav;new ResizeObserver(size).observe(nav);','dockObserver?.disconnect();resizeObserver?.disconnect();dock=nav;resizeObserver=new ResizeObserver(size);resizeObserver.observe(nav);');
  s=once(s,'dockObserver?.disconnect();dock=null;','dockObserver?.disconnect();resizeObserver?.disconnect();dock=null;');
  s=once(s,'new MutationObserver(pb2103QueueSync).observe(document.body,{childList:true,subtree:true})','new MutationObserver(records=>{if(relevantDock(records,dock))pb2103QueueSync()}).observe(document.body,{childList:true,subtree:true})');
 }
 s=once(s,"const nav=document.querySelector('.photographerBottomAppNav');if(!nav)return;","const nav=[...document.querySelectorAll('#root .photographerBottomAppNav:not(.labBottomAppNav):not([data-pb1318-stale])')].at(-1)||document.querySelector('.photographerBottomAppNav:not(.labBottomAppNav):not([data-pb1318-stale])');if(!nav){dockObserver?.disconnect();resizeObserver?.disconnect();dock=null;return;}");
 s=once(s,'function sync(){','/* PB2130 scoped dock observer */\n'+relevantDock.toString()+'\nfunction sync(){');
 return s;
}
export function patchBook(s){
 if(s.includes('PB2130 inactive Store polling'))return s;
 const a='function refreshVisibleStoreData(force=false){';
 return once(s,a,a+'/* PB2130 inactive Store polling */try{if(window.frameElement?.closest("[hidden]"))return}catch{}');
}
const css='@media(max-width:820px){html:not(.pb2087AccountPending):not([data-pb1106-embedded]).pbR1877DockPending body.pbAuthenticatedPhotographerPortal #root .photographerBottomAppNav:not([data-pb1318-stale]){visibility:visible!important;opacity:1!important;pointer-events:auto!important}html.pbR1877DockPending:not(.pbR1877DockReady) #root .photographerBottomAppNav button:has(.photographerBottomNavIcon.ai,.photographerBottomNavIcon.album,.photographerBottomNavIcon.instagram){visibility:hidden!important;pointer-events:none!important}html:not(.pb2087AccountPending):not([data-pb1106-embedded]) #root .pb2130PendingDock:not([data-pb1318-stale]){visibility:visible!important;opacity:1!important;pointer-events:auto!important;display:block!important;position:fixed!important;bottom:0;left:0;right:0;z-index:2147483100!important;background:white}#root .pb2130PendingDock .photographerBottomAppNavGrid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important}#root .pb2130PendingHeader{display:flex;align-items:center;justify-content:space-between;padding:12px;gap:12px}#root .pb2130PendingHeader details{position:relative}#root .pb2130PendingHeader details[open]{z-index:10}#root .pb2130PendingHeader details button{display:block;margin:8px 0}#root .pb2130HomeStatus{text-align:center;padding:32px 12px}html.pb2130LogoutPending body::after{content:"در حال خروج…";position:fixed;inset:0;display:grid;place-items:center;z-index:2147483647;background:#f5f8ff;color:#315efb;font:700 15px Vazirmatn,Tahoma,sans-serif}}';
export function patchHtml(s){
 if(s.includes('id="pb2130MobileResponsiveness"'))return s;
 const vp=/<meta\b[^>]*\bname=["']viewport["'][^>]*>/i;
 if(!vp.test(s))throw Error('R2130 viewport missing');
 const js='('+installLogout.toString()+')(window);';new Function(js);
 s=s.replace(vp,tag=>tag+'<script id="pb2130LogoutTransport">'+js+'</script><style id="pb2130MobileResponsiveness">'+css+'</style>');
 return s.replace(/(?:index-UIRefine-v655-r84\.js|photobridge-r1106-mobile-store-panel\.js)(?:\?[^"'<>\s]*)?/g,u=>u+(u.includes('?')?'&':'?')+'mobileResponse=r2130');
}
function write(p,s){fs.writeFileSync(p,s);const b=Buffer.from(s);for(const [ext,encode] of [['.br',zlib.brotliCompressSync],['.gz',zlib.gzipSync]])if(fs.existsSync(p+ext))fs.writeFileSync(p+ext,encode(b))}
export function run(){
 const bundle='dist/web/assets/index-UIRefine-v655-r84.js',panel='dist/web/photobridge-r1106-mobile-store-panel.js';
 const next=patchBundle(fs.readFileSync(bundle,'utf8'));write(bundle,next);
 if(spawnSync(process.execPath,['--check',bundle],{stdio:'inherit'}).status!==0)throw Error('R2130 bundle syntax');
 const p=patchPanel(fs.readFileSync(panel,'utf8'));new Function(p);write(panel,p);
 for(const file of ['dist/web/index.html','dist/api/equipment-rental-book.html']){
  let html=fs.readFileSync(file,'utf8');if(file.endsWith('equipment-rental-book.html'))html=patchBook(html);write(file,patchHtml(html));
 }
 console.log('[R2130] mobile shell during home loading, scoped panel observers, hidden Store polling, confirmed bounded Photographer logout');
}
if(process.argv[1]?.endsWith('enable-r2130-mobile-photographer-responsiveness.mjs'))run();
