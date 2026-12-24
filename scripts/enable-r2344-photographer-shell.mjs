import fs from 'node:fs';
import {patchNativeNav,patchTabs,patchOfflineState,patchStore} from './r2353-legacy-stability.mjs';
import path from 'node:path';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import shell from '../apps/photographer-desktop/ui-shell.cjs';

const font='/assets/photobridge-handover-vazirmatn.woff2';
const logo='/photobridge-favicon-r1222.png';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2344 anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
export function patchNav(s){
 if(s.includes('/* R2344 native header */'))return s;
 s=once(s,"if(!matchMedia('(min-width:821px)').matches)return;","/* R2344 native header */const pb2344Native=/PhotoBridgePhotographerDesktop\\//.test(navigator.userAgent);let pb2344AuthDenied=false;if(!matchMedia('(min-width:821px)').matches&&!pb2344Native)return;");
 // The R1311/R1966 writers have their own account and panel lifecycle.
 // Observe the event independently rather than replacing that handler.
 s=once(s,"if(!chrome){","if(!chrome||!chrome.isConnected){");
 s=once(s,"function render(){","function render(){if(pb2344Native&&pb2344AuthDenied){scheduled=false;return;}");
 // Recover if the SPA replaces its root or emits identity readiness after first paint.
 const anchor="window.addEventListener('photobridge-desktop-identity-ready',schedule);";
 s=once(s,anchor,anchor+String.raw`
 if(pb2344Native){
  window.addEventListener('photobridge-auth-session-changed',event=>{
   pb2344AuthDenied=event.detail?.labRole!=='customer';
   if(pb2344AuthDenied){
    chrome?.parentElement?.remove();chrome=null;
    settings={tabs:{ai:false,album:false,instagram:false,customers:false,calendar:false}};
    walletBalance=null;
   }
   // Existing listeners still own panel restoration, permission and wallet refresh.
   queueMicrotask(schedule);
  });
  window.addEventListener('focus',schedule);window.addEventListener('pageshow',schedule);
  const observe=()=>{
   const host=document.body;if(!host)return;
   new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.('#pb1126ChromeHost,.pb1126ContentPanel,.pb1126UtilityOverlay')))schedule()}).observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['data-pb1168-identity-ready']});
   // The account event can precede this script. Bounded recovery, no perpetual polling.
   let attempts=0;const timer=setInterval(()=>{if(++attempts>40||document.querySelector('#pb1126DesktopHeader [data-pb1126-kind="store"]'))clearInterval(timer);schedule()},250);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',observe,{once:true});else observe();
 }
 `);
 return s;
}
export function patchOffline(s){
 if(s.includes('!bridge.nativeUiBundle&&'))return s;
 return once(s,'if((window===window.top||crm||storeFrame)&&navigator.serviceWorker){','if(!bridge.nativeUiBundle&&(window===window.top||crm||storeFrame)&&navigator.serviceWorker){');
}
const boot=String.raw`(()=>{
 if(!/PhotoBridgePhotographerDesktop\//.test(navigator.userAgent))return;
 const root=document.documentElement;root.classList.add('pb2344Native');
 // R2351: old Chromium uses the same server UI, with a single outer header.
 if(window!==window.top&&new URLSearchParams(location.search).get('pbDesktopContent')==='1')root.classList.add('pb2376Child');
 const legacy=/\bChrome\/108\./.test(navigator.userAgent);
 if(legacy){
  root.classList.add('pb2351Legacy');
  try{
   if(window!==window.top&&(new URLSearchParams(location.search).get('pbDesktopContent')==='1'||window.frameElement?.closest('.pb1126ContentPanel,.pb1126UtilityFrames')))root.classList.add('pb2351LegacyEmbedded');
  }catch{}
 }

 if(window!==window.top||!/^\/photographer(?:\/|$)/.test(location.pathname))return;
 root.classList.add('pb2344Booting');
 let done=false,observer,timer,cover;
 // R2345: reuse the exact same shadow-DOM logo animation as panelBrand.
 if(!document.getElementById('pb2285Paint')&&typeof window.pb2287Brand==='function'){
  cover=document.createElement('div');cover.id='pb2345StartupBrand';cover.setAttribute('role','status');cover.setAttribute('aria-label','در حال بارگذاری فوتوبریج');
  window.pb2287Brand(cover.attachShadow({mode:'open'}),0);root.append(cover);
 }
 // Keep the same painted SVG until the first workspace is ready. Don't
 // switch to a newly mounted logo just because the tabs arrived first.
 let pending=false;
 const reveal=(force=false)=>{
  if(done||pending&&!force)return;
  pending=true;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   pending=false;if(done)return;
   const panel=document.querySelector('.pb1126ContentPanel:not([hidden])');
   if(!force&&cover&&!document.querySelector('#root input[type=password],#root input[type=tel]')&&
      (panel?.querySelector('.pb1126Loading:not([hidden]):not(:has(button))')||
       (!panel&&new URLSearchParams(location.search).has('pbDesktopPanel'))))return;
   done=true;observer?.disconnect();clearTimeout(timer);
   root.classList.remove('pb2344Booting');cover?.remove();
  }));
 };
 const ready=()=>{
  const header=document.querySelector('#pb1126DesktopHeader [data-pb1126-kind="store"]');
  const login=document.querySelector('#root input[type=password],#root input[type=tel]');
  // Store and login shells are ready independently of the slower account/portfolio data.
  if((header&&(!legacy||root.dataset.pb2353TabsVerified==='1'))||login){const f=document.fonts?.load('500 15px "PB2344 Project"');Promise.race([Promise.resolve(f).catch(()=>{}),new Promise(r=>setTimeout(r,450))]).then(()=>reveal())}
 };
 const start=()=>{observer=new MutationObserver(ready);observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});observer.observe(root,{attributes:true,attributeFilter:['data-pb2353-tabs-verified']});ready()};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 timer=setTimeout(()=>reveal(true),legacy?8000:4500);
})();`;
const css=`
@font-face{font-family:"PB2344 Project";src:url("${font}") format("woff2");font-style:normal;font-weight:100 900;font-display:block}
html.pb2344Native body{font-family:"PB2344 Project",Vazirmatn,Tahoma,sans-serif!important}
html.pb2344Native body :is(button,input,select,textarea,label,legend,option,h1,h2,h3,h4,h5,h6,p,a,li,th,td,caption,small,strong,b,span,div):not(:is(svg,svg *,i,[class*="icon" i],[class*="icon" i] *,[class*="material-symbol" i],[class*="fa-"],[aria-hidden="true"],[aria-hidden="true"] *,[contenteditable],[contenteditable] *,[data-font-family],[data-font-family] *,[data-custom-font],[data-custom-font] *,[class*="artboard" i],[class*="artboard" i] *,[class*="canvas" i],[class*="canvas" i] *,[class*="preview" i],[class*="preview" i] *)){font-family:"PB2344 Project",Vazirmatn,Tahoma,sans-serif!important}
html.pb2344Native body :is(#pb1126ChromeHost #pb1126DesktopHeader,#photographerRoleHeaderV710,#photographerStoreRoleHeader,.photographerHeaderRefined,.photographerStoreIdentityBar,.pb1126UtilityBar) :is(button,a,h1,h2,p,small,label,span,nav,div,strong,b):not(:is(svg,svg *,i,[class*="icon" i],[class*="material-symbol" i],[class*="fa-"],[aria-hidden="true"])){font-family:"PB2344 Project",Vazirmatn,Tahoma,sans-serif!important}
html.pb2344Native #pb1126DesktopHeader .pb1126MainNav{min-width:0!important;overflow-x:auto!important;scrollbar-width:none;flex-wrap:nowrap!important}
html.pb2344Native #pb1126DesktopHeader .pb1126MainNav>button{flex-shrink:1!important;min-width:0!important;white-space:nowrap!important;padding-inline:clamp(5px,.6vw,12px)!important;font-size:clamp(11px,1vw,14px)!important}
html.pb2344Native #pb1126DesktopHeader .pb1126MainNav>[data-pb1126-kind="store"]{flex-shrink:0!important;visibility:visible!important;display:inline-flex!important}
/* R2355: all native main tabs use identical vertical geometry. No font changes. */
html.pb2344Native body #pb1126ChromeHost #pb1126DesktopHeader>.pb1126MainNav{align-items:center!important}
html.pb2344Native body #pb1126ChromeHost #pb1126DesktopHeader>.pb1126MainNav>button[data-pb1126-kind]{display:inline-flex!important;align-items:center!important;justify-content:center!important;align-self:center!important;box-sizing:border-box!important;height:44px!important;min-height:44px!important;max-height:44px!important;margin-block:0!important;padding-block:0!important;vertical-align:middle!important;top:auto!important;bottom:auto!important}

html.pb2344Native.pb2344Booting body{background:#f8fbff!important}
html.pb2344Native.pb2344Booting :is(#root,#pb1126ChromeHost,#pbAppSplashV780){visibility:hidden!important}
html.pb2344Native.pb2344Booting #pb2345StartupBrand{position:fixed;inset:0;z-index:2147483640;background:#eff4ff;pointer-events:none}
html.pb2344Native.pb2344Booting body::before{content:none!important}
html.pb2344Native body #pb1126ChromeHost #pb1126DesktopHeader .pb1126MainNav>button[data-pb1126-kind]{font-family:"PB2344 Project",Vazirmatn,Tahoma,sans-serif!important;font-size:clamp(11px,1vw,14px)!important;font-weight:800!important;line-height:1.35!important}

html.pb2344Native .pb1126ContentPanel:not([hidden]) iframe{animation:none!important;transition:none!important}


/* R2376 Prepaint rules remain available while external CSS is downloading. */
html.pb2344Native.pb2344Booting #pb2345StartupBrand{z-index:2147483647!important;transition:none!important}
html.pb2344Native.pb2344Booting body :is(#pb1126ChromeHost,#pbR1361MobileSplash,#pbAppSplashV780,.pb2287Loading){opacity:0!important;pointer-events:none!important}
html.pb2344Native:is(.pb2344Booting,.pb2376Child,.pb1126Embedded,.pb1126Desktop) body :is(#photographerRoleHeaderV710,#pbF37PhotographerHeader,#pbSharedPhotographerHeader,#photographerStoreRoleHeader):not(#pb1126DesktopHeader){visibility:hidden!important;pointer-events:none!important}
html.pb2344Native.pb2376Child body :is(#pb1126ChromeHost,#pbR1361MobileSplash,#pbAppSplashV780){display:none!important}
html.pb2344Native body #pbR99LabChooser#pbR99LabChooser,
html.pb2344Native body #root main.photographerMain.photographerPrintWorkspace>.photographerRolePageScrollArea,
html.pb2344Native body #root .photographerRolePageScrollArea:has(.clientGalleryWorkspace){
 overflow-y:auto!important;overflow-x:hidden!important;scrollbar-width:auto!important;scrollbar-gutter:stable!important;overscroll-behavior-y:contain!important;touch-action:pan-y!important
}
html.pb2344Native:is(.pb2376Child,.pb1126Embedded) body #pbR99LabChooser#pbR99LabChooser{position:fixed!important;inset:0!important;min-height:0!important;height:auto!important;max-height:100vh!important;box-sizing:border-box!important}
html.pb2344Native body #pbR99LabChooser#pbR99LabChooser>.pbR99LabWrap{height:auto!important;max-height:none!important;overflow:visible!important;padding-bottom:48px!important}
html.pb2344Native body #pbR99LabChooser#pbR99LabChooser::-webkit-scrollbar,
html.pb2344Native body #root#root main.photographerMain>.photographerRolePageScrollArea::-webkit-scrollbar{display:block!important;width:12px!important;height:12px!important;background:#f1f4fa!important}
html.pb2344Native body #pbR99LabChooser#pbR99LabChooser::-webkit-scrollbar-thumb,
html.pb2344Native body #root#root main.photographerMain>.photographerRolePageScrollArea::-webkit-scrollbar-thumb{background:#8294b3!important;border:2px solid #f1f4fa!important;border-radius:10px!important;min-height:36px!important}
/* R2375 Only the outer window owns Store navigation on desktop. */
html.pb2344Native body #photographerStoreBottomNav,
html.pb2344Native body #photographerStoreBottomNav>.photographerBottomAppNavGrid,
html.pb2344Native:is(.pb1126Embedded,.pb2351LegacyEmbedded) body:has(#photographerStoreBottomNav) nav.photographerBottomAppNav,
html.pb2344Native:is(.pb1126Embedded,.pb2351LegacyEmbedded) body:has(#photographerStoreBottomNav) .pb1126MainNav{display:none!important;visibility:hidden!important;pointer-events:none!important}
/* R2351: keep the embedded Store content-only, with the original desktop header in the parent. */
html.pb2351LegacyEmbedded body #pb1126ChromeHost,
html.pb2351LegacyEmbedded body #photographerStoreRoleHeader,
html.pb2351LegacyEmbedded body #photographerRoleHeaderV710,
html.pb2351LegacyEmbedded body #pbF37PhotographerHeader,
html.pb2351LegacyEmbedded body #pbSharedPhotographerHeader,
html.pb2351LegacyEmbedded body .photographerHomeModeNav{display:none!important;visibility:hidden!important;pointer-events:none!important}
html.pb2351Legacy.pb1126PanelOpen body:has(> #pb1126ChromeHost) > :is(#pbF37PhotographerHeader,#pbSharedPhotographerHeader,#photographerRoleHeaderV710),
html.pb2351Legacy.pb1126PanelOpen body > #pb1126ChromeHost ~ #pb1126ChromeHost{visibility:hidden!important;pointer-events:none!important}
html.pb2351Legacy.pb1126Desktop body #pb1126ChromeHost #pb1126DesktopHeader>.pb1126MainNav>button[data-pb1126-kind]{font-size:13px!important;font-weight:800!important;line-height:1.35!important}
/* One visible indicator while the native lab entry brand owns the screen. */
html.pb2344Native:is(.pb2344Booting,:has(> #pb2285Paint),:has(.pb1126Loading:not([hidden]):not(:has(button))+.pb2287Loading))::after,
html.pb2344Native:is(.pb2344Booting,:has(> #pb2285Paint),.pbR100F37LabEnterBoot) body::after,
html.pb2344Native:is(.pb2344Booting,:has(> #pb2285Paint)) #pb2253LabFeedback>i,
html.pb2344Native .pb1126Loading:not([hidden]):has(+.pb2287Loading)::after,
html.pb2351Legacy.pb2344Booting::after,
html.pb2351Legacy:has(> #pb2285Paint)::after{content:none!important;display:none!important}
html.pb2351Legacy.pb2344Booting #pbR1361MobileSplash,
html.pb2351Legacy.pb2344Booting #pbAppSplashV780{display:none!important}
html.pb2351Legacy .pb1126ContentPanel > .pb1126Loading:not([hidden]):not(:has(button)) {color:transparent!important}
html.pb2351Legacy .pb1126ContentPanel > .pb1126Loading:has(button)+.pb2287Loading{display:none!important}
html.pb2351Legacy #pb2345StartupBrand{contain:layout paint;transition:none!important}
`;
export function patchPage(s){
 if(s.includes('id="pb2344NativePrepaint"'))return s;
 if(!/<head(?:\s[^>]*)?>/i.test(s))throw Error('R2344 missing document head');
 const markup='<style id="pb2344NativePrepaint">'+css+'</style><script>'+boot+'</script>';
 // The prepaint script must follow the production shared brand factory.
 const shared=/<script id="pb2285Boot">[\s\S]*?<\/script>/;
 if(shared.test(s))return s.replace(shared,m=>m+markup);
 return s.replace(/<head(?:\s[^>]*)?>/i,h=>h+markup);
}

// R2345: replace only the photographer's pending rental cancel confirmation, not other confirm() calls.
const cancelRuntime="function pb2345BookingDialog(message,confirmCancellation=true){\n return new Promise(resolve=>{\n  if(document.getElementById('pb2345BookingDialog')){resolve(false);return}\n  const prior=document.activeElement,dialog=document.createElement('dialog');\n  dialog.id='pb2345BookingDialog';dialog.dir='rtl';dialog.setAttribute('aria-labelledby','pb2345BookingTitle');dialog.setAttribute('aria-describedby','pb2345BookingMessage');\n  const title=document.createElement('h2');title.id='pb2345BookingTitle';title.textContent=confirmCancellation?'لغو درخواست آفیش':'وضعیت درخواست آفیش';\n  const detail=document.createElement('p');detail.id='pb2345BookingMessage';detail.textContent=message;\n  const actions=document.createElement('div');actions.className='pb2345BookingActions';\n  const back=document.createElement('button');back.type='button';back.className='pb2345BookingBack';back.textContent=confirmCancellation?'انصراف':'متوجه شدم';back.autofocus=true;\n  const yes=document.createElement('button');yes.type='button';yes.className='pb2345BookingConfirm';yes.textContent='لغو سفارش';\n  const finish=value=>{dialog.close(value?'yes':'no')};\n  back.onclick=()=>finish(false);yes.onclick=()=>finish(true);\n  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false)});\n  dialog.addEventListener('close',()=>{const result=dialog.returnValue==='yes';dialog.remove();if(prior?.isConnected)prior.focus({preventScroll:true});resolve(result)},{once:true});\n  actions.append(back);if(confirmCancellation)actions.append(yes);dialog.append(title,detail,actions);document.body.append(dialog);\n  try{dialog.showModal();back.focus({preventScroll:true})}catch{dialog.remove();resolve(false)}\n });\n}";
const cancelCSS="#pb2345BookingDialog{box-sizing:border-box;width:min(420px,calc(100% - 32px));max-height:calc(100% - 32px);overflow:auto;border:1px solid #e4e7ec;border-radius:20px;padding:22px;background:#fff;color:#101828;box-shadow:0 24px 70px #10182838;font-family:\"PB2344 Project\",Vazirmatn,Tahoma,sans-serif;margin:auto;direction:rtl;text-align:right}\n#pb2345BookingDialog::backdrop{background:rgba(15,23,42,.48)}\n#pb2345BookingDialog h2{font-size:17px;font-weight:800;margin:0 0 10px}\n#pb2345BookingDialog p{font-size:13px;font-weight:500;line-height:1.95;color:#475467;margin:0 0 20px}\n#pb2345BookingDialog .pb2345BookingActions{display:flex;gap:8px;justify-content:flex-end}\n#pb2345BookingDialog button{font-family:inherit!important;font-size:13px!important;font-weight:750!important;min-height:44px;padding:9px 18px;border:1px solid #d0d5dd;border-radius:11px;cursor:pointer;background:#fff;color:#344054}\n#pb2345BookingDialog .pb2345BookingConfirm{background:#b42318;border-color:#b42318;color:#fff}\n#pb2345BookingDialog button:focus-visible{outline:2px solid #315efb;outline-offset:3px}";
export function patchBook(s){
 if(s.includes('id="pb2345BookingDialogRuntime"'))return s;
 s=once(s,"if(!confirm('درخواست آفیش لغو شود؟'))return;","if(!await pb2345BookingDialog('آیا از لغو این درخواست آفیش اطمینان دارید؟'))return;");
 s=once(s,"alert('این آفیش توسط فروشگاه تأیید شده و لغو آن فقط توسط فروشگاه امکان‌پذیر است.');","await pb2345BookingDialog('این آفیش توسط فروشگاه تأیید شده و لغو آن فقط توسط فروشگاه امکان‌پذیر است.',false);");
 s=once(s,"catch{alert('این درخواست دیگر قابل لغو نیست.')}","catch{await pb2345BookingDialog('این درخواست دیگر قابل لغو نیست.',false)}");
 new Function(cancelRuntime);
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2345 missing outer body');
 return s.slice(0,end)+'<style id="pb2345BookingDialogStyle">'+cancelCSS+'</style><script id="pb2345BookingDialogRuntime">'+cancelRuntime+'</script>'+s.slice(end);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
function list(dir,base=''){
 if(!fs.existsSync(dir))return [];
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?list(path.join(dir,d.name),base+d.name+'/'):d.isFile()?[base+d.name]:[]);
}
export function generate(web,api,revision){
 if(!shell.revision(revision))throw Error('missing deploy revision');
 const dst=path.join(web,'pb-native-shell');fs.mkdirSync(dst,{recursive:true});
 const docs=[['/photographer','photographer-entry.html',path.join(web,'index.html')],['/equipment-rental/book','rental-entry.html',path.join(api,'equipment-rental-book.html')],['/customer-crm.html','crm-entry.html',path.join(web,'customer-crm.html')]];
 const files=[];
 const add=(key,src,bytes)=>files.push({path:key,source:src,sha256:shell.hash(bytes),size:bytes.length});
 for(const [key,name,p] of docs){
  let html=fs.readFileSync(p,'utf8').replace(/<meta\b[^>]*\bname=["']pb-photo-ui-revision["'][^>]*>/gi,'');
  if(!/<\/head>/i.test(html))throw Error('R2344 missing document head end');
  html=html.replace(/<meta\b[^>]*\bname=["']robots["'][^>]*>/gi,'').replace(/<\/head>/i,'<meta name="robots" content="noindex,nofollow,noarchive"><meta name="pb-photo-ui-revision" content="'+revision+'"></head>');
  const bytes=Buffer.from(html);fs.writeFileSync(path.join(dst,name),bytes);add(key,'/pb-native-shell/'+name,bytes);
 }
 // All static JS/CSS/fonts in the deployed web root and compiled asset folders.
 // Include only local referenced artwork, not account files or media libraries.
 const candidates=new Set([...fs.readdirSync(web,{withFileTypes:true}).filter(x=>x.isFile()).map(x=>x.name),...list(path.join(web,'assets'),'assets/'),...list(path.join(web,'fonts'),'fonts/')]);
 const selected=new Set([...candidates].filter(name=>/\.(?:m?js|css|woff2?|ttf|otf)$/i.test(name)&&shell.staticPath('/'+name)));
 const refs=new Set([logo.slice(1)]);
 const scan=s=>{for(const m of s.matchAll(/(?:\/|["'(])((?:assets\/|fonts\/)?[A-Za-z0-9._-]+\.(?:svg|png|jpe?g|webp|ico|gif))/gi))refs.add(m[1])};
 for(const [,,p] of docs)scan(fs.readFileSync(p,'utf8'));
 for(const f of selected)if(/\.(?:m?js|css)$/i.test(f))scan(fs.readFileSync(path.join(web,f),'utf8'));
 for(const f of refs)if(candidates.has(f)&&shell.staticPath('/'+f))selected.add(f);
 for(const f of [...selected].sort()){const b=fs.readFileSync(path.join(web,f));if(b.length)add('/'+f,'/'+f,b)}
 const manifest=shell.validate({format:1,revision,files});fs.writeFileSync(path.join(dst,'manifest.json'),JSON.stringify(manifest));fs.writeFileSync(path.join(dst,'revision.txt'),revision+'\n');
 console.log('[R2344] local photographer shell: '+files.length+' files, '+Math.round(files.reduce((n,f)=>n+f.size,0)/1048576)+' MiB · '+revision);
 return manifest;
}
export function run(){
 const web='dist/web',api='dist/api';
 const nav=path.join(web,'photobridge-r1126-desktop-navigation.js'),offline=path.join(web,'pb-photo-offline.js');
 const n=patchNativeNav(patchNav(fs.readFileSync(nav,'utf8'))),o=patchOfflineState(patchOffline(fs.readFileSync(offline,'utf8')));
 const tabs=path.join(web,'photobridge-r1099-photographer-tabs.js');const t=patchTabs(fs.readFileSync(tabs,'utf8'));new Function(t);write(tabs,t);
 new Function(n);new Function(o);write(nav,n);write(offline,o);
 for(const p of [path.join(web,'index.html'),path.join(api,'equipment-rental-book.html'),path.join(web,'customer-crm.html')]){
  const original=fs.readFileSync(p,'utf8');
  if(p.endsWith('index.html')&&!original.includes('id="pb2285Boot"'))throw Error('R2345 shared tab brand unavailable');
  let s=patchPage(original);
  const deployed=fs.readFileSync('DEPLOY_REVISION.txt','utf8').trim();
  s=s.replace(/<meta\b[^>]*\bname=["']pb-photo-ui-revision["'][^>]*>/gi,'').replace(/<\/head>/i,'<meta name="pb-photo-ui-revision" content="'+deployed+'"></head>');
  if(p.endsWith('equipment-rental-book.html'))s=patchStore(patchBook(s));
  s=s.replace(/((?:photobridge-r1126-desktop-navigation|pb-photo-offline)\.js)(\?[^"'<> \t\r\n]*)?/g,(all,name,q)=>q?.includes('r2345=1')?all:name+(q?q+'&':'?')+'r2344=1&r2345=1');
  s=s.replace(/((?:pb-photo-offline|photobridge-r1126-desktop-navigation|photobridge-r1124-photographer-desktop-header)\.js|(?:photobridge-r1126-desktop-navigation|photobridge-r1124-photographer-desktop-header)\.css)(\?[^"'<> \t\r\n]*)?/g,(all,name,q)=>q?.includes('legacyCompat=r2351')?all:name+(q?q+'&':'?')+'legacyCompat=r2351');
  s=s.replace(/((?:pb-photo-offline|photobridge-r1126-desktop-navigation|photobridge-r1099-photographer-tabs)\.js)(\?[^"'<> \t\r\n]*)?/g,(all,name,q)=>q?.includes('accountStability=r2353')?all:name+(q?q+'&':'?')+'accountStability=r2353');
  write(p,s);
 }
 generate(web,api,fs.readFileSync('DEPLOY_REVISION.txt','utf8').trim());
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();


