import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2329 anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
export function matchesFilter(category,brand,wantedCategory,wantedBrand){
 const cat=v=>String(v||'other').trim().toLowerCase().replace(/\s+/g,'_');
 const br=v=>String(v||'').trim().toLowerCase();
 return (wantedCategory==='all'||cat(category)===cat(wantedCategory))&&(wantedBrand==='all'||br(brand)===br(wantedBrand));
}
export function filterRuntime(){
 function apply(kind){
  const rental=kind==='rental',cat=rental?itemCategory:saleCategory,brand=rental?itemBrand:saleBrand;
  const selector=rental?'#items .item[data-category]':'#saleItems .saleItemCard[data-category]';
  document.querySelectorAll(selector).forEach(el=>{
   const show=matchesFilter(el.dataset.category,el.dataset.brand,cat,brand);
   el.hidden=!show;
   if(show)el.style.removeProperty('display');else el.style.setProperty('display','none','important');
  });
  syncFilterButtonsR68(kind);
 }
 applyItemCategory=()=>apply('rental');
 applySaleCategory=()=>apply('sale');
 function labels(){
  for(const kind of ['rental','sale']){
   syncFilterButtonsR68(kind);
   for(const suffix of ['Category','Brand']){
    const b=document.getElementById(kind+suffix+'BtnR68'),v=b?.querySelector('b');
    if(v)b.title=v.textContent;
   }
  }
 }
 const original=syncFilterButtonsR68;
 // Keep the text on actual filter buttons (and the moved sale button) in sync.
 syncFilterButtonsR68=function(kind){original(kind);for(const suffix of ['Category','Brand']){const b=document.getElementById(kind+suffix+'BtnR68'),v=b?.querySelector('b');if(v)b.title=v.textContent}};
 const root=document.getElementById('items');
 if(root){
  // The card is a label containing a checkbox and independent photo/quantity
  // controls. Handle non-control row clicks once, without toggling on gallery/stepper.
  root.addEventListener('click',e=>{
   const card=e.target.closest?.('label.item');
   if(!card||card.hidden||e.defaultPrevented||e.target.closest('button,input,select,textarea,a,[role=button]'))return;
   const pick=card.querySelector('.pick');if(!pick||pick.disabled)return;
   e.preventDefault();pick.click();
  });
  const selectedStyle=()=>root.querySelectorAll('label.item').forEach(card=>card.classList.toggle('pb2329Selected',!!card.querySelector('.pick')?.checked));
  root.addEventListener('change',selectedStyle);new MutationObserver(selectedStyle).observe(root,{childList:true});
 }
 // Direct method for embedded navigation and the mobile bottom Store button.
 window.pb2329ReturnStoreChooser=()=>{
  if(typeof pb2328Sending!=='undefined'&&pb2328Sending)return false;
  ++shopSelectionEpoch;++shopLoadToken;shopId='';items=[];saleItems=[];
  itemCategory=itemBrand=saleCategory=saleBrand='all';
  closeFilterSheetR68();closeRentalRequestV809();closeSaleCart();
  document.getElementById('items')?.replaceChildren();
  document.getElementById('equipmentPanel')?.classList.remove('pbR63OfficeOpen');
  updateRentalCartCountV810();labels();
  enterStoreChooserR96('store');
  if(typeof pb2319RetryStore==='function')pb2319RetryStore(true);
  return true;
 };
 document.addEventListener('click',e=>{
  if(!e.target.closest?.('[data-store-home],[data-change-store-r96]'))return;
  e.preventDefault();e.stopImmediatePropagation();window.pb2329ReturnStoreChooser();
 },true);
 apply('rental');apply('sale');labels();
}
export const style=[
 'html body #storePhotographerWorkspace #equipmentPanel #rentalFilterBarR68 .pbR68FilterBtn,html body #storePhotographerWorkspace #equipmentPanel #rentalSubmitBtnR68{height:36px!important;min-height:36px!important;padding:3px 6px!important;gap:4px!important;overflow:hidden!important}',
 'html body #storePhotographerWorkspace #equipmentPanel #rentalFilterBarR68 .pbR68FilterBtn b,html body #storePhotographerWorkspace #equipmentPanel #rentalSubmitBtnR68{font-size:11.5px!important;line-height:1.35!important}',
 'html body #storePhotographerWorkspace #equipmentPanel #rentalFilterBarR68 .pbR68FilterBtn small{font-size:9px!important;line-height:1.35!important;flex-shrink:0}',
 'html body #pbR68FilterSheet .pbR68SheetOption{height:36px!important;min-height:36px!important;font-size:12px!important;font-weight:700!important;padding:4px 10px!important}',
 'html body #pbR68FilterSheet .pbR68SheetOptions{gap:4px!important}',
 '#items label.item:not([hidden]){cursor:pointer}#items label.item.pb2329Selected{outline:2px solid #315efb;outline-offset:-2px}',
 '#items label.item .pick:not(:disabled){pointer-events:auto!important;cursor:pointer}',
 '#pbR68FilterSheet:not(.open){display:none!important;pointer-events:none!important}',
 '@media(max-width:820px){html body #storePhotographerWorkspace #equipmentPanel #rentalFilterBarR68 .pbR68FilterBtn b,html body #storePhotographerWorkspace #equipmentPanel #rentalSubmitBtnR68{font-size:11px!important}}'
].join('\n');
export function patchBook(s){
 if(s.includes('id="pb2329StoreRuntime"'))return s;
 // Preserve same-store selections during catalog repaint but not after confirmed submit.
 const a=s.indexOf('function renderItems(){'),b=s.indexOf('\nfunction selected()',a);
 if(a<0||b<a)throw Error('R2329 rental renderer');
 let part=s.slice(a,b);
 part=once(part,'function renderItems(){','let pb2329RenderedShop="";\nfunction renderItems(){const saved=pb2329RenderedShop===String(shopId)&&!(typeof pb2328Sending!=="undefined"&&pb2328Sending)?selected():[];pb2329RenderedShop=String(shopId);');
 part=once(part,'applyItemCategory();updateRentalCartCountV810()}','const previous=new Map(saved.map(x=>[String(x.itemId),x.quantity]));for(const card of $$("#items label.item")){const pick=card.querySelector(".pick"),qty=card.querySelector(".qty");if(pick&&qty&&previous.has(pick.value)){pick.checked=true;qty.value=String(previous.get(pick.value))}}applyItemCategory();updateRentalCartCountV810()}');
 s=s.slice(0,a)+part+s.slice(b);
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2329 book end');
 const runtime=matchesFilter.toString()+'\n('+filterRuntime.toString()+')();';
 return s.slice(0,end)+'<style id="pb2329StoreStyle">'+style+'</style><script id="pb2329StoreRuntime">if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{'+runtime+'},{once:true});else{'+runtime+'}</script>'+s.slice(end);
}
export function patchNav(s){
 if(s.includes('/* R2329 direct chooser */'))return s;
 s=once(s,'function openStoreChooser(doc){','function openStoreChooser(doc){/* R2329 direct chooser */try{if(typeof doc?.defaultView?.pb2329ReturnStoreChooser==="function"){doc.defaultView.pb2329ReturnStoreChooser();return true}}catch{}');
 // Avoid returning success for a top-level document instead of its actual Store frame.
 const old="if(selected==='store'&&openStoreChooser(currentDocument()))return;";
 if(s.includes(old))s=once(s,old,"if(selected==='store'){const frame=panels.get('store')?.querySelector('iframe');if(frame&&openStoreChooser(frame.contentDocument))return;}");
 return s;
}
export function patchStock(s){
 if(s.includes('/* R2329 pending stock */'))return s;
 s=once(s,"const desc=!dated?'ابتدا تاریخ آفیش را انتخاب کنید.':anyShort?'اقلام انتخابی را بررسی کنید.':'';","/* R2329 pending stock */const desc=!dated?'ابتدا تاریخ آفیش را انتخاب کنید.':!itemsData?'در حال بررسی موجودی تجهیزات…':anyShort?'اقلام انتخابی را بررسی کنید.':'';");
 s=once(s,"if(serial===seq){if(!result)update(null);status(","if(serial===seq){if(!result){update(null);lastFetch=0}status(");
 // Preserve strict stock checks; prevent stale availability replies from sending
 // a changed cart and delegate the final write to the R2328 submission lock.
 s=once(s,'await submitRentalBooking(true);','if(typeof cartKey==="function"&&cartKey(b)!==cartKey(body()))return;if(typeof pb2328Send==="function"){await pb2328Send()}else await submitRentalBooking(true);');
 s=once(s,'finally{busy=false;if(btn)btn.disabled=false}','finally{busy=false;if(btn)btn.disabled=!q("#rentalRequestConsentV809")?.checked||!body()?.items?.length}');
 return s;
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const book='dist/api/equipment-rental-book.html',nav='dist/web/photobridge-r1126-desktop-navigation.js',stock='dist/web/photobridge-r1095-customer-stock.js',index='dist/web/index.html';
 const bust=s=>s.replace(/((?:photobridge-r1126-desktop-navigation|photobridge-r1095-customer-stock)\.js\?[^"'<> \t\r\n]+)/g,u=>u.includes('r2329=1')?u:u+'&r2329=1');
 const b=bust(patchBook(fs.readFileSync(book,'utf8')));
 for(const m of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 for(const [path,patch] of [[nav,patchNav],[stock,patchStock]]){const s=patch(fs.readFileSync(path,'utf8'));new Function(s);write(path,s)}
 write(book,b);write(index,bust(fs.readFileSync(index,'utf8')));
 console.log('[R2329] compact live filters, reliable rental selection, explicit Store chooser and stock retry');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
