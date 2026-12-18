import fs from 'node:fs';
import path from 'node:path';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import shell from '../apps/photographer-desktop/ui-shell.cjs';

const font='/assets/photobridge-handover-vazirmatn.woff2';
const logo='/photobridge-favicon-r1222.png';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2344 anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
export function patchNav(s){
 if(s.includes('/* R2344 native header */'))return s;
 s=once(s,"if(!matchMedia('(min-width:821px)').matches)return;","/* R2344 native header */const pb2344Native=/PhotoBridgePhotographerDesktop\\//.test(navigator.userAgent);if(!matchMedia('(min-width:821px)').matches&&!pb2344Native)return;");
 // Do not wait for wallet/network completion to create the full native menu.
 s=once(s,"if(!chrome){","if(!chrome||!chrome.isConnected){");
 s=once(s,"if(e.detail?.labRole==='customer'){authenticated=true;void refreshWallet();return;}","if(e.detail?.labRole==='customer'){authenticated=true;schedule();void refreshWallet();return;}");
 // Account-specific balance requests cannot paint a previous account after logout.
 s=once(s,"let walletBalance=null,walletRefreshing=false;","let walletBalance=null,walletRefreshing=false,pb2344WalletEpoch=0;");
 s=once(s,"walletRefreshing=true;try{","walletRefreshing=true;const pb2344Epoch=pb2344WalletEpoch;try{");
 s=once(s,"if(Number.isFinite(Number(w.balance))){","if(pb2344Epoch===pb2344WalletEpoch&&Number.isFinite(Number(w.balance))){");
 s=once(s,"finally{walletRefreshing=false;}","finally{if(pb2344Epoch===pb2344WalletEpoch)walletRefreshing=false;}");
 // A prior account's chrome must never survive logout.
 s=once(s,"if(!authenticated)return;authenticated=false;walletBalance=null;","if(!authenticated&&!chrome)return;authenticated=false;walletBalance=null;++pb2344WalletEpoch;walletRefreshing=false;settings={tabs:{ai:false,album:false,instagram:false}};chrome?.parentElement?.remove();chrome=null;");
 // Recover if the SPA replaces its root or emits identity readiness after first paint.
 const anchor="window.addEventListener('photobridge-desktop-identity-ready',schedule);";
 s=once(s,anchor,anchor+String.raw`
 if(pb2344Native){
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
 if(window!==window.top||!/^\/photographer(?:\/|$)/.test(location.pathname))return;
 root.classList.add('pb2344Booting');
 let done=false,observer,timer;
 const reveal=()=>{if(done)return;done=true;observer?.disconnect();clearTimeout(timer);requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('pb2344Booting')))};
 const ready=()=>{
  const header=document.querySelector('#pb1126DesktopHeader [data-pb1126-kind="store"]');
  const login=document.querySelector('#root input[type=password],#root input[type=tel]');
  // Store and login shells are ready independently of the slower account/portfolio data.
  if(header||login){const f=document.fonts?.load('500 15px "PB2344 Project"');Promise.race([Promise.resolve(f).catch(()=>{}),new Promise(r=>setTimeout(r,450))]).then(reveal)}
 };
 const start=()=>{observer=new MutationObserver(ready);observer.observe(document.body,{subtree:true,childList:true});ready()};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 timer=setTimeout(reveal,4500);
})();`;
const css=`
@font-face{font-family:"PB2344 Project";src:url("${font}") format("woff2");font-style:normal;font-weight:100 900;font-display:block}
html.pb2344Native body{font-family:"PB2344 Project",Vazirmatn,Tahoma,sans-serif!important}
html.pb2344Native body :is(button,input,select,textarea,label,legend,option,h1,h2,h3,h4,h5,h6,p,a,li,th,td,caption,small,strong,b,span,div):not(:is(svg,svg *,i,[class*="icon" i],[class*="icon" i] *,[class*="material-symbol" i],[class*="fa-"],[aria-hidden="true"],[aria-hidden="true"] *,[contenteditable],[contenteditable] *,[data-font-family],[data-font-family] *,[data-custom-font],[data-custom-font] *,[class*="artboard" i],[class*="artboard" i] *,[class*="canvas" i],[class*="canvas" i] *,[class*="preview" i],[class*="preview" i] *)){font-family:"PB2344 Project",Vazirmatn,Tahoma,sans-serif!important}
html.pb2344Native body :is(#pb1126DesktopHeader,#photographerRoleHeaderV710,#photographerStoreRoleHeader,.photographerHeaderRefined) :is(button,a,h1,h2,p,small,label,span):not(:is(svg,svg *,i,[class*="icon" i],[class*="material-symbol" i],[class*="fa-"],[aria-hidden="true"])){font-family:"PB2344 Project",Vazirmatn,Tahoma,sans-serif!important}
html.pb2344Native #pb1126DesktopHeader .pb1126MainNav{min-width:0!important;overflow-x:auto!important;scrollbar-width:none;flex-wrap:nowrap!important}
html.pb2344Native #pb1126DesktopHeader .pb1126MainNav>button{flex-shrink:1!important;min-width:0!important;white-space:nowrap!important;padding-inline:clamp(5px,.6vw,12px)!important;font-size:clamp(11px,1vw,14px)!important}
html.pb2344Native #pb1126DesktopHeader .pb1126MainNav>[data-pb1126-kind="store"]{flex-shrink:0!important;visibility:visible!important;display:inline-flex!important}
html.pb2344Native.pb2344Booting body{background:#f8fbff!important}
html.pb2344Native.pb2344Booting :is(#root,#pb1126ChromeHost,#pbAppSplashV780){visibility:hidden!important}
html.pb2344Native.pb2344Booting body::before{content:"";position:fixed;inset:0;z-index:2147483640;background:#f8fbff url("${logo}") center/70px 70px no-repeat;pointer-events:none}
html.pb2344Native .pb1126ContentPanel:not([hidden]) iframe{animation:none!important;transition:none!important}
`;
export function patchPage(s){
 if(s.includes('id="pb2344NativePrepaint"'))return s;
 if(!/<head(?:\s[^>]*)?>/i.test(s))throw Error('R2344 missing document head');
 return s.replace(/<head(?:\s[^>]*)?>/i,h=>h+'<style id="pb2344NativePrepaint">'+css+'</style><script>'+boot+'</script>');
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
  html=html.replace(/<\/head>/i,'<meta name="pb-photo-ui-revision" content="'+revision+'"></head>');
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
 const n=patchNav(fs.readFileSync(nav,'utf8')),o=patchOffline(fs.readFileSync(offline,'utf8'));
 new Function(n);new Function(o);write(nav,n);write(offline,o);
 for(const p of [path.join(web,'index.html'),path.join(api,'equipment-rental-book.html'),path.join(web,'customer-crm.html')]){
  let s=patchPage(fs.readFileSync(p,'utf8'));
  s=s.replace(/((?:photobridge-r1126-desktop-navigation|pb-photo-offline)\.js)(\?[^"'<> \t\r\n]*)?/g,(all,name,q)=>q?.includes('r2344=1')?all:name+(q?q+'&':'?')+'r2344=1');
  write(p,s);
 }
 generate(web,api,fs.readFileSync('DEPLOY_REVISION.txt','utf8').trim());
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
