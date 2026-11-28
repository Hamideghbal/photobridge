import fs from 'node:fs';
import zlib from 'node:zlib';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2119 anchor '+a.slice(0,120));return s.replace(a,()=>b)}
export function galleryRoute(kind){return kind==='gallery'?'/photographer/gallery':kind==='store'?'/equipment-rental/book':'/photographer/orders/flow'}
export function galleryReady(doc){return !!doc?.querySelector('.clientGalleryWorkspace,.clientGalleryManager,.clientGalleryListHead,.clientGalleryEmpty')}
export function waitGallery(frame,loading,isCurrent){
 let observer=null,timer=null,settled=false;
 const finish=()=>{if(settled)return;settled=true;observer?.disconnect();clearTimeout(timer)};
 const inspect=()=>{if(!isCurrent()){finish();return}try{if(galleryReady(frame.contentDocument)){loading.hidden=true;finish()}}catch{}};
 inspect();if(settled)return;
 try{observer=new MutationObserver(inspect);observer.observe(frame.contentDocument.documentElement,{subtree:true,childList:true})}catch{}
 timer=setTimeout(()=>{if(settled)return;finish();if(!isCurrent())return;loading.hidden=false;loading.textContent='دریافت گالری طول کشید.';const retry=document.createElement('button');retry.type='button';retry.textContent='تلاش دوباره';retry.onclick=()=>{loading.textContent='در حال دریافت گالری…';frame.src=frame.dataset.pb2099Entry};loading.append(retry)},20000);
}
export function patchPanel(s){
 if(s.includes('PB2119 persistent mobile gallery'))return s;
 s=once(s,"function feature(el){","/* PB2119 persistent mobile gallery */\n"+galleryRoute.toString()+"\n"+galleryReady.toString()+"\n"+waitGallery.toString()+"\nfunction feature(el){");
 s=once(s,"?'store':/^چاپ$/.test(name.trim())?'print':null","?'store':/^چاپ$/.test(name.trim())?'print':/^گالری$/.test(name.trim())?'gallery':null");
 s=once(s,"['store','print'].includes(key)?key:null","['store','print','gallery'].includes(key)?key:null");
 s=once(s,"(kind==='store'?url.pathname==='/equipment-rental/book':/^\\/photographer\\/(?:orders|upload|album|archive|finance)(?:\\/|$)/.test(url.pathname))","(kind==='gallery'?/^\\/photographer\\/gallery(?:\\/|$)/.test(url.pathname):kind==='store'?url.pathname==='/equipment-rental/book':/^\\/photographer\\/(?:orders|upload|album|archive|finance)(?:\\/|$)/.test(url.pathname))");
 s=once(s,"if(selected===kind){if(choose)showChooser(panels.get(kind),kind);return;}","if(selected===kind){if(choose&&kind!=='gallery')showChooser(panels.get(kind),kind);return;}");
 s=once(s,"panel.id=kind==='store'?'pb1106StorePanel':'pb1106PrintPanel'","panel.id=kind==='gallery'?'pb2119GalleryPanel':kind==='store'?'pb1106StorePanel':'pb1106PrintPanel'");
 s=once(s,"panel.setAttribute('aria-label',kind==='store'?'فروشگاه':'چاپ')","panel.setAttribute('aria-label',kind==='gallery'?'گالری':kind==='store'?'فروشگاه':'چاپ')");
 s=once(s,"loading.id=kind==='store'?'pb1106StoreLoading':'pb1106PrintLoading'","loading.id=kind==='gallery'?'pb2119GalleryLoading':kind==='store'?'pb1106StoreLoading':'pb1106PrintLoading'");
 s=once(s,"loading.textContent=kind==='store'?'در حال دریافت فروشگاه…':'در حال دریافت چاپ…'","loading.textContent=kind==='gallery'?'در حال دریافت گالری…':kind==='store'?'در حال دریافت فروشگاه…':'در حال دریافت چاپ…'");
 s=once(s,"frame.title=kind==='store'?'فروشگاه تجهیزات':'چاپ'","frame.title=kind==='gallery'?'گالری مشتریان':kind==='store'?'فروشگاه تجهیزات':'چاپ'");
 s=once(s,"if(validFrame(kind,url)){loading.hidden=true;return}","if(validFrame(kind,url)){if(kind==='gallery'){waitGallery(frame,loading,()=>epoch===frameEpoch&&panel.isConnected);return}loading.hidden=true;return}");
 s=once(s,"new URLSearchParams(kind==='store'?(choose?'':/* PB2111 live Store query */new URLSearchParams(location.search).get('pbStoreQuery')||''):'workspace=print&pbLabChooser=1')","new URLSearchParams(kind==='gallery'?'pbMobileGallery=1&pbEntryDone=gallery':kind==='store'?(choose?'':/* PB2111 live Store query */new URLSearchParams(location.search).get('pbStoreQuery')||''):'workspace=print&pbLabChooser=1')");
 s=once(s,"frame.dataset.pb2099Entry=(kind==='store'?'/equipment-rental/book':'/photographer/orders/flow')+'?'+q;installEarlyDirectory(frame,kind,q);","frame.dataset.pb2099Entry=galleryRoute(kind)+'?'+q;if(kind!=='gallery')installEarlyDirectory(frame,kind,q);");
 s=once(s,"if(choose)showChooser(panel,kind);const frame=","if(choose&&kind!=='gallery')showChooser(panel,kind);const frame=");
 s=once(s,"open(kind,true,true);return}","if(kind==='gallery'&&location.pathname==='/photographer/gallery'&&galleryReady(document)){if(selected)close();return}open(kind,true,kind!=='gallery');return}");
 // Scope loading overlay so button/label don't occupy separate grid tracks.
 s=once(s,"\ndocument.head.append(style);","\nstyle.textContent+=' html[data-pb2099-panel=gallery] body>#pbR99LabChooser,html[data-pb2099-panel=gallery] body>#pbR100F18RouteCover{display:none!important;visibility:hidden!important;pointer-events:none!important} .pb1106ContentPanel#pb2119GalleryPanel .pb1106ContentLoading:not([hidden]){display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}.pb1106ContentPanel#pb2119GalleryPanel .pb1106ContentLoading button{padding:10px 18px;border:1px solid #ccd9ed;border-radius:10px;background:white;color:#315efb;font:inherit;cursor:pointer}';document.head.append(style);");
 return s;
}
export function patchTabs(s){
 if(s.includes('PB2119 preserve embedded gallery'))return s;
 // The Print-first redirect must not steal an explicitly selected embedded Gallery.
 return once(s,"!['pbDesktopPanel','pbCrmTab','pbStorePanel','pbDesktopContent','view'].some(key=>new URLSearchParams(location.search).has(key))","!['pbDesktopPanel','pbCrmTab','pbStorePanel','pbDesktopContent','view','pbMobileGallery'].some(key=>new URLSearchParams(location.search).has(key))/* PB2119 preserve embedded gallery */");
}
function write(p,s){const b=Buffer.from(s);fs.writeFileSync(p,b);for(const [ext,enc,dec] of [['.br',zlib.brotliCompressSync,zlib.brotliDecompressSync],['.gz',zlib.gzipSync,zlib.gunzipSync]])if(fs.existsSync(p+ext)){fs.writeFileSync(p+ext,enc(b));if(!dec(fs.readFileSync(p+ext)).equals(b))throw Error('R2119 stale '+p+ext)}}
export function run(){
 for(const [p,patch] of [['dist/web/photobridge-r1106-mobile-store-panel.js',patchPanel],['dist/web/photobridge-r1099-photographer-tabs.js',patchTabs]]){
  const s=patch(fs.readFileSync(p,'utf8'));new Function(s);write(p,s);
 }
 for(const p of ['dist/web/index.html','dist/api/equipment-rental-book.html']){
  let s=fs.readFileSync(p,'utf8');s=s.replace(/photobridge-(?:r1106-mobile-store-panel|r1099-photographer-tabs)\.js(?:\?[^"'<>\s]*)?/g,u=>u.includes('galleryDock=r2119')?u:u+(u.includes('?')?'&':'?')+'galleryDock=r2119');write(p,s);
 }
 console.log('[R2119] Gallery uses the persistent mobile dock and content-only loading, with a retained authenticated Gallery frame');
}
if(process.argv[1]?.endsWith('enable-r2119-mobile-gallery-dock.mjs'))run();
