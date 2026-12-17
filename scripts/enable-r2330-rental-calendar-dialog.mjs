import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2330 anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
// Reuse the same date buttons on selection. A month change alone replaces them.
export function paintDays(days,markup,key,start,end,choose){
 if(days.dataset.pb2330Month!==key||!days.querySelector('[data-date]')){
  days.innerHTML=markup;days.dataset.pb2330Month=key;
  days.querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>choose(b.dataset.date));
 }
 days.querySelectorAll('[data-date]').forEach(b=>{
  const iso=b.dataset.date,on=!!start&&iso>=start&&iso<=(end||start);
  b.classList.toggle('inRange',on);b.classList.toggle('edge',on&&(iso===start||iso===end));
  b.classList.toggle('pb2330SelectedDay',on);b.setAttribute('aria-pressed',String(on));
 });
}
export function patchCalendar(s){
 if(s.includes('function paintDays(days,markup,key,start,end,choose)'))return s;
 const anchor="days.innerHTML=h;days.querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>choose(b.dataset.date));";
 s=once(s,anchor,"paintDays(days,h,first,rs,re,choose);");
 return once(s,'function render(){',paintDays.toString()+'\n  function render(){');
}
export function patchNav(s){
 if(s.includes('/* R2330 clickable store title */'))return s;
 s=once(s,"const title=document.createElement('strong');title.className='pb1126FrameStoreTitle';","/* R2330 clickable store title */const title=document.createElement('button');title.type='button';title.className='pb1126FrameStoreTitle';title.setAttribute('aria-label','بازگشت به انتخاب فروشگاه');title.title='انتخاب فروشگاه دیگر';title.onclick=()=>{const current=currentDocument();if(current&&current===doc){openStoreChooser(current);schedule()}};");
 s=once(s,'function openStoreChooser(doc){','function openStoreChooser(doc){/* R2330 title return */try{if(typeof doc?.defaultView?.pb2330ReturnStoreChooser==="function")return doc.defaultView.pb2330ReturnStoreChooser()}catch{}');
 return s;
}
export function titleRuntime(){
 window.pb2330ReturnStoreChooser=()=>{
  if((typeof pb2328Sending!=='undefined'&&pb2328Sending)||(typeof pb2100Submitting!=='undefined'&&pb2100Submitting))return false;
  if(document.body.classList.contains('pbR96ChoosingStore')&&!shopId)return true;
  if(typeof window.pb2329ReturnStoreChooser==='function')return window.pb2329ReturnStoreChooser();
  ++shopSelectionEpoch;++shopLoadToken;shopId='';items=[];saleItems=[];
  enterStoreChooserR96('store');return true;
 };
 // Capture on the actual title, including clicks on the nested store name.
 window.addEventListener('click',e=>{
  if(!e.target.closest?.('#storeIdentityToggle,[data-store-home],[data-change-store-r96]'))return;
  e.preventDefault();e.stopImmediatePropagation();window.pb2330ReturnStoreChooser();
 },true);
}
export const style=[
 '@font-face{font-family:"PB2330 Project";src:url("/assets/photobridge-handover-vazirmatn.woff2") format("woff2");font-style:normal;font-weight:100 900;font-display:swap}',
 'html body #photographerStoreIdentityBar #storeIdentityToggle{pointer-events:auto!important;cursor:pointer!important}',
 'html body #photographerStoreIdentityBar #storeIdentityToggle:focus-visible{outline:2px solid currentColor;outline-offset:2px}',
 'html body #pbR63RentalCalendar .pbR63Day,html body #pbR63RentalCalendar .pbR63Day *{animation:none!important;transition:none!important;transform:none!important;filter:none!important;box-shadow:none!important}',
 'html body #pbR63RentalCalendar .pbR63Day.inRange,html body #pbR63RentalCalendar .pbR63Day.edge,html body #pbR63RentalCalendar .pbR63Day.pb2330SelectedDay{background:#315efb!important;background-image:none!important;border-color:#315efb!important;color:#fff!important;opacity:1!important}',
 'html body #pbR63RentalCalendar .pbR63Day.inRange span,html body #pbR63RentalCalendar .pbR63Day.edge span,html body #pbR63RentalCalendar .pbR63Day.pb2330SelectedDay span,html body #pbR63RentalCalendar .pbR63Day.pb2330SelectedDay.today::after{color:#fff!important}',
 'html body #pbR63RentalCalendar .pbR63Day:not(.inRange):not(.edge):not(.pb2330SelectedDay):not(:disabled){background:#fff!important;color:#344054!important}',
 'html body #pbR63RentalCalendar .pbR63Day::before{animation:none!important;transition:none!important;transform:none!important}',
 'html body #rentalFilterBarR68,html body #rentalFilterBarR68 *,html body #pbR68FilterSheet,html body #pbR68FilterSheet *,html body #pbR1095CustomerNote,html body #pbR1095CustomerNote *,html body #rentalRequestModalV809,html body #rentalRequestModalV809 *,html body #rentalDateConfirmModalV811,html body #rentalDateConfirmModalV811 *{font-family:"PB2330 Project",Vazirmatn,Tahoma,sans-serif!important}',
 'html body #pbR1095CustomerNote{box-sizing:border-box!important;margin:5px 0 8px!important;padding:7px 10px!important;line-height:1.75!important;font-size:11px!important;font-weight:500!important;border-radius:9px!important;white-space:normal!important;overflow-wrap:anywhere}',
 'html body #rentalRequestModalV809.open{align-items:center!important;padding:8px!important;box-sizing:border-box!important}',
 'html body #rentalRequestModalV809 .rentalRequestCardV809{display:flex!important;flex-direction:column!important;gap:7px!important;box-sizing:border-box!important;width:min(640px,100%)!important;max-height:calc(100dvh - 16px)!important;max-height:calc(100dvh - max(16px,env(safe-area-inset-top,0px) + env(safe-area-inset-bottom,0px)))!important;overflow:hidden!important;padding:14px!important}',
 'html body #rentalRequestModalV809 .rentalRequestCardV809>*{flex:0 0 auto!important;min-width:0!important}',
 'html body #rentalRequestModalV809 .rentalRequestCardV809>#rentalRequestLinesV809{display:flex!important;flex-direction:column!important;flex:0 1 auto!important;min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important;scrollbar-width:thin;gap:5px!important}',
 'html body #rentalRequestModalV809 #rentalRequestLinesV809>article{flex:0 0 auto!important;padding:7px 9px!important}',
 'html body #rentalRequestModalV809 .rentalRequestCardV809>header{padding-bottom:7px!important}',
 'html body #rentalRequestModalV809 #rentalRequestSummaryV809{padding:3px 0!important;gap:4px!important}',
 'html body #rentalRequestModalV809 .rentalRequestTotalsV809{margin:0!important;gap:6px!important}',
 'html body #rentalRequestModalV809 .rentalRequestTotalsV809 span{padding:6px 9px!important}',
 'html body #rentalRequestModalV809 .rentalRequestNoticeV809{margin:0!important;padding:7px 9px!important;line-height:1.75!important;font-size:11px!important}',
 'html body #rentalRequestModalV809 .rentalRequestConsentV809{margin:0!important;padding:8px 9px!important;border:1px solid #dce5f1;border-radius:9px;background:#f8fafc;line-height:1.7!important;font-size:11px!important;align-items:flex-start!important;position:static!important}',
 'html body #rentalRequestModalV809 #rentalRequestConsentV809{appearance:auto!important;width:18px!important;height:18px!important;min-width:18px!important;margin:2px 0 0!important;accent-color:#315efb;cursor:pointer}',
 'html body #rentalRequestModalV809 .rentalRequestActionsV809{position:static!important;padding:0!important;gap:6px!important}',
 'html body #rentalRequestModalV809 #rentalRequestMsgV809:empty{display:none!important}',
 'html body #rentalRequestModalV809 #rentalRequestMsgV809 .msg{margin:0!important;padding:4px 7px!important;font-size:10px!important;line-height:1.5!important}',
 '@media(max-width:820px){html body #rentalRequestModalV809 .rentalRequestCardV809{padding:10px!important;gap:5px!important}html body #rentalRequestModalV809 .rentalRequestNoticeV809,html body #rentalRequestModalV809 .rentalRequestConsentV809{font-size:10.5px!important;padding:6px 8px!important}}',
 '@media(max-height:500px){html body #rentalRequestModalV809 .rentalRequestCardV809{padding:7px!important;gap:3px!important}html body #rentalRequestModalV809 .rentalRequestNoticeV809,html body #rentalRequestModalV809 .rentalRequestConsentV809{font-size:10px!important;line-height:1.45!important;padding:4px 6px!important}html body #rentalRequestModalV809 .rentalRequestActionsV809 .btn{min-height:36px!important}}'
].join('\n');
export function patchBook(s){
 if(s.includes('id="pb2330RentalStyle"'))return s;
 // Legacy code explicitly disabled the original title both on synchronization
 // and on closing the deprecated dropdown. Keep it an enabled chooser button.
 s=once(s,"btn.setAttribute('aria-expanded','false');btn.disabled=true","btn.setAttribute('aria-expanded','false');btn.disabled=false;btn.removeAttribute('aria-haspopup');btn.setAttribute('aria-label','بازگشت به انتخاب فروشگاه')");
 s=once(s,"btn.disabled=true;btn.setAttribute('aria-label','فروشگاه فعال')","btn.disabled=false;btn.setAttribute('aria-label','بازگشت به انتخاب فروشگاه');btn.title='انتخاب فروشگاه دیگر'");
 s=once(s,'<b>این ثبت نهایی نیست.</b> ارسال آفیش به معنی رزرو قطعی نیست. با ارسال این درخواست، آفیش برای بررسی فروشگاه فرستاده می‌شود. فروشگاه موجودی تجهیزات را در بازه انتخابی بررسی می‌کند و می‌تواند درخواست را تأیید یا رد کند؛ فقط بعد از تأیید فروشگاه رزرو قطعی می‌شود.','<b>درخواست آفیش موقت است.</b> فروشگاه موجودی تجهیزات را بررسی و درخواست را تأیید یا رد می‌کند. رزرو فقط پس از تأیید فروشگاه قطعی می‌شود.');
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2330 body missing');
 return s.slice(0,end)+'<style id="pb2330RentalStyle">'+style+'</style><script id="pb2330RentalRuntime">('+titleRuntime.toString()+')();</script>'+s.slice(end);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const book='dist/api/equipment-rental-book.html',nav='dist/web/photobridge-r1126-desktop-navigation.js',cal='dist/web/photobridge-r63-photographer-store.js',css='dist/web/photobridge-r1126-desktop-navigation.css',index='dist/web/index.html';
 const bust=s=>s.replace(/((?:photobridge-r1126-desktop-navigation|photobridge-r63-photographer-store)\.(?:js|css)\?[^"'<> \t\r\n]+)/g,u=>u.includes('r2330=1')?u:u+'&r2330=1');
 const b=bust(patchBook(fs.readFileSync(book,'utf8')));
 for(const m of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 for(const [file,fn] of [[nav,patchNav],[cal,patchCalendar]]){const s=fn(fs.readFileSync(file,'utf8'));new Function(s);write(file,s)}
 const source=fs.readFileSync(css,'utf8'),titleCss='/* R2330 clickable store title */\nhtml body #pb1126ChromeHost #pb1126DesktopHeader .pb1126Secondary>button.pb1126FrameStoreTitle{appearance:none!important;background:transparent!important;border:0!important;cursor:pointer!important;pointer-events:auto!important;box-shadow:none!important;padding:5px 8px!important;z-index:2}html body #pb1126ChromeHost #pb1126DesktopHeader .pb1126Secondary>button.pb1126FrameStoreTitle:focus-visible{outline:2px solid #315efb;outline-offset:2px}';
 if(!source.includes('/* R2330 clickable store title */'))write(css,source+'\n'+titleCss+'\n');
 write(book,b);write(index,bust(fs.readFileSync(index,'utf8')));
 console.log('[R2330] real store-title chooser, stable solid selected dates, project font and fixed consent footer');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
