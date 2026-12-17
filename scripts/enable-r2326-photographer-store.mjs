import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2326 anchor: '+a.slice(0,100));return s.replace(a,()=>b)};
export function patchNav(s){
 if(s.includes('/* R2326 explicit Store chooser */'))return s;
 const anchor='function openStoreChooser(doc){';
 return once(s,anchor,anchor+"/* R2326 explicit Store chooser */try{if(window.photoBridgeQueue&&typeof doc?.defaultView?.pb2326ReturnStoreChooser==='function'){doc.defaultView.pb2326ReturnStoreChooser();return true}}catch{}");
}
export const runtime=String.raw`
(()=>{
 if(typeof window.enterStoreChooserR96!=='function')return;
 let native=false;try{native=!!window.top.photoBridgeQueue&&new URLSearchParams(location.search).get('pbDesktopFrameStore')==='1'}catch{}
 if(!native)return;
 window.pb2326ReturnStoreChooser=()=>{
  if(!shopId&&document.body.classList.contains('pbR96ChoosingStore'))return;
  ++shopSelectionEpoch;++shopLoadToken;shopId='';items=[];
  const root=document.getElementById('items');if(root)root.replaceChildren();
  enterStoreChooserR96('store');
  if(typeof pb2319RetryStore==='function')pb2319RetryStore(true);
 };
 const safeUrl=v=>{const s=String(typeof v==='string'?v:v?.url||'').trim();return /^(https?:\/\/|\/(?!\/))/i.test(s)?s:''};
 const list=v=>{if(typeof v==='string'){try{v=JSON.parse(v)}catch{v=[]}}return Array.isArray(v)?v:[]};
 const distinct=v=>[...new Set(v.map(safeUrl).filter(Boolean))];
 const originalUrls=pb834ShopUrls;
 pb834ShopUrls=row=>distinct([...list(row?.image_urls),row?.image_url,...originalUrls(row)]).slice(0,8);
 pb853ShopPrimaryThumb=row=>safeUrl(row?.thumbnail_url)||safeUrl(list(row?.thumbnail_urls)[0])||pb834ShopUrls(row)[0]||'';
 const attempts=new WeakMap();
 function recover(img){
  const card=img.closest('#items .item');if(!card||!img.isConnected)return;
  const id=card.querySelector('.pick')?.value,row=items.find(i=>String(i.id)===String(id));if(!row)return;
  let tried=attempts.get(img);if(!tried){tried=new Set();attempts.set(img,tried)}
  tried.add(img.getAttribute('src')||'');
  const next=distinct([row.thumbnail_url,...list(row.thumbnail_urls),row.image_url,...pb834ShopUrls(row)]).find(u=>!tried.has(u));
  if(next){tried.add(next);img.src=next;return}
  img.alt='تصویر در دسترس نیست';img.classList.add('pb2326ImageUnavailable');
 }
 document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement&&e.target.matches('#items .itemPhoto'))recover(e.target)},true);
 const originalRender=renderItems;let paintedShop='',paintedRows=null,loadingToken=-1,failedToken=-1;
 const current=(id,token)=>token===shopLoadToken&&String(shopId)===String(id)&&!document.body.classList.contains('pbR96ChoosingStore');
 const showListState=text=>{const root=document.getElementById('items');if(!root)return;const note=document.createElement('div');note.className='empty';note.setAttribute('role','status');note.textContent=text;root.replaceChildren(note)};
 window.pb2326LoadRentalItems=async(id,token)=>{
  if(!current(id,token)||loadingToken===token)return;
  loadingToken=token;failedToken=-1;items=[];paintedRows=null;
  showListState('در حال دریافت فهرست تجهیزات…');
  try{
   for(let attempt=0;attempt<2;attempt++){
    if(!current(id,token))return;
    try{
     const data=await api('/api/customer/equipment-rental/items?shopId='+encodeURIComponent(id));
     if(!current(id,token))return;
     if(!Array.isArray(data?.items))throw {status:0};
     items=data.items;renderItems();return;
    }catch(error){
     if(!current(id,token))return;
     const status=Number(error?.status||0);
     if(!attempt&&navigator.onLine&&(!status||status>=500||[408,425,429].includes(status))){await new Promise(r=>setTimeout(r,1200));continue}
     failedToken=token;showListState(status===403?'دسترسی تجهیزات این فروشگاه فعال نیست.':'فهرست تجهیزات دریافت نشد؛ اتصال اینترنت بررسی می‌شود.');
     return;
    }
   }
  }finally{if(loadingToken===token)loadingToken=-1}
 };
 window.addEventListener('online',()=>{if(shopId&&failedToken===shopLoadToken)void window.pb2326LoadRentalItems(shopId,shopLoadToken)});
 // Prioritize rental catalog. Start finance/bookings/sales on demand if the
 // user opens one during the catalog fetch; otherwise prefetch afterwards.
 window.pb2326StoreExtras=(itemTask,token)=>{
  const jobs=new Map(),start=(panel,fn)=>{if(token!==shopLoadToken||!shopId||jobs.has(panel))return;jobs.set(panel,Promise.resolve().then(()=>{if(token===shopLoadToken&&shopId)return fn()}))};
  const tasks={bookingsPanel:loadBookings,financePanel:loadFinance,salesPanel:loadSales};
  const active=()=>{for(const [panel,fn] of Object.entries(tasks))if(document.getElementById(panel)?.classList.contains('mobileActive'))start(panel,fn)};
  const observer=new MutationObserver(active);
  for(const panel of Object.keys(tasks)){const el=document.getElementById(panel);if(el)observer.observe(el,{attributes:true,attributeFilter:['class']})}
  active();
  void Promise.resolve(itemTask).finally(()=>{observer.disconnect();for(const [panel,fn] of Object.entries(tasks))start(panel,fn);void Promise.allSettled([...jobs.values()])}).catch(()=>{});
 };
 const promote=()=>{
  const panel=document.getElementById('equipmentPanel');
  if(!panel?.classList.contains('pbR63OfficeOpen')||document.body.classList.contains('pbR96ChoosingStore'))return;
  const cards=[...document.querySelectorAll('#items .item:not([hidden])')].filter(c=>c.style.display!=='none');
  cards.slice(0,8).forEach(c=>{const img=c.querySelector('img.itemPhoto');if(img){img.loading='eager';img.fetchPriority='auto';if(img.complete&&!img.naturalWidth&&!img.classList.contains('pb2326ImageUnavailable'))recover(img)}});
 };
 renderItems=function(){
  const root=document.getElementById('items');if(!root)return;
  originalRender();paintedShop=String(shopId);paintedRows=items;promote();
 };
 // Only calendar entry reuses the already rendered snapshot. Explicit renders
 // (e.g. after a submitted booking) must still clear or refresh selections.
 window.pb2326OpenRentalList=()=>{
  if(loadingToken===shopLoadToken)return;
  if(failedToken===shopLoadToken){if(navigator.onLine&&shopId)void window.pb2326LoadRentalItems(shopId,shopLoadToken);return}
  const root=document.getElementById('items');
  if(paintedShop===String(shopId)&&paintedRows===items&&root?.childElementCount){promote();return}
  renderItems();
 };
 const panel=document.getElementById('equipmentPanel');
 if(panel)new MutationObserver(promote).observe(panel,{attributes:true,attributeFilter:['class']});
 document.addEventListener('click',e=>{if(e.target.closest?.('#pbR63RentalCalendar .pbR63OfficeBtn,#pbR68FilterSheet'))requestAnimationFrame(promote)},true);
})();
`;
export function patchBook(s){
 if(s.includes('id="pb2326StoreNativeRuntime"'))return s;
 const a=s.indexOf('function renderItems(){'),b=s.indexOf('\nfunction selected()',a);
 if(a<0||b<a)throw Error('R2326 rental renderer missing');
 let part=s.slice(a,b);
 part=once(part,'i.image_url?','pb853ShopPrimaryThumb(i)?');
 s=s.slice(0,a)+part+s.slice(b);
 const itemAnchor="const itemTask=(pbProductionStore(target)?";
 s=once(s,itemAnchor,"const itemTask=(!pbProductionStore(target)&&typeof window.pb2326LoadRentalItems==='function')?window.pb2326LoadRentalItems(id,token):(pbProductionStore(target)?");
 const extras="void Promise.allSettled([itemTask,loadBookings(),loadFinance(),loadSales()])";
 s=once(s,extras,"if(!pbProductionStore(target)&&typeof window.pb2326StoreExtras==='function')window.pb2326StoreExtras(itemTask,token);else "+extras);
 const head=s.indexOf('</head>'),end=s.lastIndexOf('</body>');
 if(head<0||end<head)throw Error('R2326 HTML boundary');
 const style='<style id="pb2326StoreChooserScope">body:not(.pbR96ChoosingStore) #storeChooserFiltersR1231,body:not(.pbR96ChoosingStore) .pbR96StoreFilters,body:has(#equipmentPanel.mobileActive) #storeChooserFiltersR1231,body:has(#equipmentPanel.mobileActive) .pbR96StoreFilters{display:none!important;visibility:hidden!important;pointer-events:none!important}#items .pb2326ImageUnavailable{object-fit:contain;opacity:.65}</style>';
 s=s.slice(0,end)+'<script id="pb2326StoreNativeRuntime">'+runtime+'</script>'+s.slice(end);
 return s.slice(0,head)+style+s.slice(head);
}
export function patchCalendar(s){
 if(s.includes('/* R2326 reuse warmed rental cards */'))return s;
 return once(s,"if(typeof window.renderItems==='function')window.renderItems()","/* R2326 reuse warmed rental cards */if(typeof window.pb2326OpenRentalList==='function')window.pb2326OpenRentalList();else if(typeof window.renderItems==='function')window.renderItems()");
}
export function patchIndex(s){
 if(s.includes('id="pb2326LoadedRevision"'))return s;
 const script=String.raw`(()=>{
 if(!window.photoBridgeQueue||window!==window.top)return;
 const revision=()=>document.querySelector('meta[name="pb-photo-ui-revision"]')?.content?.match(/r\d+/i)?.[0]?.toUpperCase()||'';
 const paint=()=>{const v=revision();if(!v||!/^\/photographer(?:\/|$)/.test(location.pathname)||/^\/photographer\/(login|signup|register)/.test(location.pathname))return;
 let el=document.getElementById('pb2326LoadedRevisionLabel');if(!el){el=document.createElement('span');el.id='pb2326LoadedRevisionLabel';el.dir='ltr';el.style.cssText='position:fixed;left:8px;bottom:5px;z-index:100;pointer-events:none;color:#788594;font:10px Vazirmatn,Tahoma,Arial,sans-serif;';document.body.append(el)}el.textContent='UI '+v;el.title='Loaded UI revision'};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint,{once:true});else paint();
 window.addEventListener('popstate',paint);
})();`;
 return once(s,'</head>','<script id="pb2326LoadedRevision">'+script+'</script></head>');
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
function bust(s){s=s.replace(/pb-photo-offline\.js\?v=2325/g,'pb-photo-offline.js?v=2326');return s.replace(/(photobridge-r1126-desktop-navigation\.js\?[^"'<> \t\r\n]+)/g,u=>u.includes('r2326=1')?u:u+'&r2326=1')}
export function run(){
 const nav='dist/web/photobridge-r1126-desktop-navigation.js',book='dist/api/equipment-rental-book.html',index='dist/web/index.html';
 const calendar='dist/web/photobridge-r63-photographer-store.js';
 const cal=patchCalendar(fs.readFileSync(calendar,'utf8'));
 const n=patchNav(fs.readFileSync(nav,'utf8')),b=bust(patchBook(fs.readFileSync(book,'utf8'))).replace(/(photobridge-r63-photographer-store\.js\?[^"'<> \t\r\n]+)/g,u=>u.includes('r2326=1')?u:u+'&r2326=1'),i=bust(patchIndex(fs.readFileSync(index,'utf8')));
 new Function(cal);write(calendar,cal);
 new Function(n);for(const s of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(s[1].trim())new Function(s[1]);
 new Function(runtime);
 write(nav,n);write(book,b);write(index,i);
 console.log('[R2326] native Store explicit chooser, scoped chips, stable rental list and image fallback; actual loaded UI revision');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
