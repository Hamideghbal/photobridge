// R2212: Windows equipment Store scroll + actionable incoming request reasons.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2212 missing/repeated anchor '+a.slice(0,120));return s.replace(a,()=>b)};
const css=`
@media(min-width:851px){
 html.pb1824CameraScroll body.rentalAppReady.pb1830CameraDesktop:not(.storeNoticeOpen):not(.rentalItemModalOpen):not(.saleItemModalOpen) #app>.panel:is(#sales,#settings).active,
 html.pb1824CameraScroll body.rentalAppReady.pb1830CameraDesktop :is(#sales,#settings) .pb842SubPane.active:not([hidden]){
  height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;
 }
}
html body.rentalAppReady.pb1830CameraDesktop:has(#accounting.panel.active) #pbStoreStatusHome,
html body.rentalAppReady.pb1830CameraDesktop:has(#accounting.panel.active) #desktopState{display:none!important}
.pbR1095StockDetails.pb2212Blocked{color:#b42318!important}
.pbR1095StockDetails.pb2212Unknown{color:#946419!important}
.pbR1095StockDetails{white-space:pre-line!important}
#bookings [data-pb2212-blocked]:disabled{cursor:not-allowed!important}
`;
export function patchServer(s){
 if(s.includes('/* R2212 pending date guard */'))return s;
 const a="if (current.status !== 'pending_approval') { await c.query('ROLLBACK'); return sendJson(res, 409, { error: 'booking_not_approvable' }); }";
 return once(s,a,a+"\n                    /* R2212 pending date guard */\n                    const pendingStart=equipmentRentalDate(current.rental_start),pendingEnd=equipmentRentalDate(current.rental_end),pendingToday=equipmentRentalTodayTehran();\n                    if(!pendingStart||!pendingEnd||pendingEnd<pendingStart){await c.query('ROLLBACK');return sendJson(res,409,{error:'invalid_rental_dates'});}\n                    if(pendingStart<pendingToday||pendingEnd<pendingToday){await c.query('ROLLBACK');return sendJson(res,409,{error:'past_rental_date',startDate:pendingStart,endDate:pendingEnd,today:pendingToday});}");
}
export function patchPortal(s){
 if(s.includes('id="pb2212StoreRequests"'))return s;
 const old="&&(['bookings','sales','items','photographers'].includes(tab)||tab==='accounting'));const paintToken=++pb853TabPaintToken;";
 s=once(s,old,"&&(['bookings','sales','items','photographers'].includes(tab)||tab==='accounting'||(tab==='settings'&&(window.__PB_DESKTOP_APP__===true||document.body.classList.contains('pb1830CameraDesktop')))));const paintToken=++pb853TabPaintToken;");
 const anchor="const labels={cancelled:'لغو آفیش',";
 s=once(s,anchor,"if(status==='reserved'&&booking?.status==='pending_approval'&&String(booking.rental_start||'').slice(0,10)<pbR17TehranIsoDate()){pb920BookingActions.delete(key);storeNotice('تاریخ شروع درخواست گذشته است؛ این درخواست قابل تأیید نیست. برای تاریخ جدید آفیش تازه ثبت کنید.','درخواست منقضی');return;}\n const labels={cancelled:'لغو آفیش',");
 s=once(s,"const errors={booking_not_approvable:","const errors={past_rental_date:'تاریخ درخواست گذشته است و تأیید آن امکان‌پذیر نیست.',invalid_rental_dates:'تاریخ‌های درخواست معتبر نیستند.',sync_pending:'ابتدا همگام‌سازی تغییرات محلی را کامل کنید.',online_connection_required:'برای تأیید درخواست به ارتباط با سرور نیاز است.',subscription_inactive:'اشتراک فروشگاه فعال نیست.',booking_not_approvable:");
 const tags=[...s.matchAll(/<script\b[^>]*src="\/photobridge-r1095-owner-stock\.js(?:\?[^"]*)?"[^>]*><\/script>/g)];
 if(tags.length!==1)throw Error('R2212 owner stock loader count '+tags.length);
 s=s.replace(tags[0][0],'<script defer src="/photobridge-r2212-owner-stock.js?v=r2212"></script>');
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2212 missing body');
 return s.slice(0,end)+'<style id="pb2212StoreRequests">'+css+'</style>'+s.slice(end);
}
export function patchStock(s){
 const a=s.indexOf('function stamp(b)'),b=s.indexOf('function cards()',a);
 if(a<0||b<=a)throw Error('R2212 stock functions missing');
 const body=String.raw`
function dateState(b,today=pbR17TehranIsoDate()){
 const start=String(b.rental_start||'').slice(0,10),end=String(b.rental_end||'').slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||end<start)return 'invalid_rental_dates';
 return end<today?'expired':start<today?'past_rental_date':null;
}
function itemLines(b){return (b.items||[]).map(x=>({itemId:String(x.itemId||x.item_id||''),quantity:Number(x.quantity??x.requested??1)}))}
function stamp(b){return [b.id,b.status,b.rental_start,b.rental_end,JSON.stringify(itemLines(b))].join('|')}
function validLines(lines){return lines.length>0&&lines.every(x=>x.itemId&&Number.isSafeInteger(x.quantity)&&x.quantity>0)}
async function fetchOne(b){
 const dateError=dateState(b);if(dateError)return {error:dateError};
 const id=String(b.id),key=stamp(b),owner=shopId,lines=itemLines(b),cache=store.get(id);
 if(!validLines(lines))return {error:'booking_items_missing'};
 if(cache?.key===key&&Date.now()-cache.time<(native()?60000:18000))return cache.value;
 if(working.has(id))return cache?.key===key?cache.value:null;
 working.add(id);
 try{
  const response=await api('/api/rental/availability',{method:'POST',body:JSON.stringify({
   startDate:String(b.rental_start).slice(0,10),endDate:String(b.rental_end).slice(0,10),excludeBookingId:id,items:lines
  })});
  const rows=Array.isArray(response?.items)?response.items:[];
  if(response?.error)return {error:response.error};
  if(typeof response?.available!=='boolean'||lines.some(line=>!rows.some(x=>String(x.itemId||x.item_id)===line.itemId)))return {error:'invalid_server_response'};
  if(owner===shopId&&String(data?.shop?.id||'')===owner)store.set(id,{key,value:response,time:Date.now()});
  return response;
 }catch(e){return {error:String(e?.error||e?.message||'availability_failed')}}finally{working.delete(id)}
}
function describe(b,res){
 const dateError=dateState(b);
 if(dateError==='expired')return {blocked:true,kind:'blocked',text:'مهلت این آفیش گذشته است؛ این درخواست دیگر قابل تأیید نیست. برای تاریخ جدید درخواست تازه ثبت کنید.'};
 if(dateError==='past_rental_date')return {blocked:true,kind:'blocked',text:'تاریخ شروع آفیش گذشته است؛ تأیید درخواست برای بازه گذشته امکان‌پذیر نیست.'};
 if(dateError||res?.error==='invalid_rental_dates')return {blocked:true,kind:'blocked',text:'تاریخ‌های این درخواست معتبر نیستند.'};
 if(res?.error==='past_rental_date')return {blocked:true,kind:'blocked',text:'طبق تاریخ سرور، مهلت تأیید این درخواست گذشته است.'};
 const errors={booking_items_missing:'اقلام درخواست هنوز کامل دریافت نشده‌اند؛ همگام‌سازی کنید.',sync_pending:'تغییرات محلی در صف هستند؛ ابتدا همگام‌سازی را کامل کنید.',online_connection_required:'برای بررسی موجودی واقعی، اتصال به سرور لازم است.',rental_auth_required:'نشست فروشگاه منقضی شده است؛ دوباره وارد شوید.',subscription_inactive:'اشتراک فروشگاه فعال نیست.',invalid_rental_items:'شناسه یا تعداد تجهیزات درخواست معتبر نیست.',invalid_server_response:'پاسخ موجودی سرور کامل نیست.'};
 if(res?.error)return {kind:'unknown',text:(errors[res.error]||'بررسی موجودی انجام نشد؛ اتصال به سرور را بررسی کنید.')+' هنگام تأیید، سرور دوباره موجودی را کنترل می‌کند.'};
 if(!res)return {kind:'unknown',text:validLines(itemLines(b))?'در حال بررسی موجودی این درخواست…':errors.booking_items_missing};
 const invalid=(res.items||[]).filter(x=>x.valid===false),short=(res.items||[]).filter(x=>x.valid!==false&&Number(x.shortage||0)>0);
 const reason={deleted:'حذف شده',inactive:'غیرفعال',not_found:'پیدا نشد',shop_inactive:'فروشگاه غیرفعال است'};
 const detail=x=>(x.title||'تجهیز')+' — درخواست '+number(x.requested)+'، آزاد '+number(x.available)+'، کسری '+number(x.shortage)+' عدد';
 if(invalid.length)return {blocked:true,kind:'blocked',text:'تجهیز نامعتبر؛ قابل تأیید نیست:\n'+invalid.map(x=>(x.title||'تجهیز')+' — '+(reason[x.reason]||'نامعتبر')).join('\n')+(short.length?'\nکسری سایر تجهیزات:\n'+short.map(detail).join('\n'):'')};
 if(short.length)return {kind:'shortage',text:'موجودی ناقص است:\n'+short.map(detail).join('\n')+'\nبا تأیید، کسری تجهیزات برای تأمین در بخش «کسری آفیش» ثبت می‌شود.'};
 if(res.available!==true)return {kind:'unknown',text:'موجودی هنوز به‌طور قطعی مشخص نشده؛ سرور هنگام تأیید دوباره بررسی می‌کند.'};
 return {kind:'ok',text:'موجودی فعلی این سفارش کامل است؛ کسری ندارد.'};
}
function apply(card,b,res){
 let el=card.querySelector('.pbR1095StockDetails');
 if(!el){el=document.createElement('div');el.className='pbR1095StockDetails';(card.querySelector('.pb854BookingIdentity')||card.firstElementChild)?.append(el)}
 if(!el)return;
 const info=describe(b,res);
 if(el.textContent!==info.text)el.textContent=info.text;
 el.classList.toggle('bad',info.kind==='shortage'||info.blocked===true);el.classList.toggle('ok',info.kind==='ok');
 el.classList.toggle('pb2212Blocked',info.blocked===true);el.classList.toggle('pb2212Unknown',info.kind==='unknown');
 for(const btn of card.querySelectorAll('button[onclick]')){
  const action=btn.getAttribute('onclick')||'';
  if(!action.includes('bookingStatus(')||!action.includes("'reserved'"))continue;
  if(btn.textContent==='در حال ثبت…')continue;
  if(info.blocked){btn.dataset.pb2212Blocked='1';btn.disabled=true;btn.title=info.text;}
  else if(btn.dataset.pb2212Blocked){delete btn.dataset.pb2212Blocked;btn.disabled=false;btn.removeAttribute('title');}
  const label=info.blocked?'غیرقابل تأیید':info.kind==='shortage'?'تأیید با کسری':'تأیید';
  if(btn.textContent!==label)btn.textContent=label;
 }
}
`;
 s=s.slice(0,a)+body+s.slice(b);
 s=once(s,"const b=(id?pending.find(x=>String(x.id)===id):null)||pending[i];","const b=id?pending.find(x=>String(x.id)===id):pending[i];");
 s=once(s,"const pairs=cards();","const pairs=cards();const currentShop=shopId;");
 s=once(s,"apply(card,b,store.get(String(b.id))?.value||null);","apply(card,b,store.get(String(b.id))?.key===stamp(b)?store.get(String(b.id)).value:null);");
 s=once(s,"const pending=pairs.filter(({b})=>(b.items||[]).length).slice(0,50);","const pending=pairs.filter(({b})=>!dateState(b)&&validLines(itemLines(b)));");
 s=once(s,"if(card.isConnected&&(!native()||visiblePending()))apply(card,b,res)","if(card.isConnected&&String(data?.shop?.id||'')===currentShop&&(!native()||visiblePending())&&stamp(b)===stamp(data.bookings.find(x=>String(x.id)===String(b.id))||{}))apply(card,b,res)");
 return s;
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const server='dist/api/server.js',portal='dist/api/equipment-rental-portal.html',stock='dist/web/photobridge-r2212-owner-stock.js';
 const read=p=>fs.readFileSync(p,'utf8');
 write(server,patchServer(read(server)));
 const html=patchPortal(read(portal));write(portal,html);
 const js=patchStock(read('dist/web/photobridge-r1095-owner-stock.js'));new Function(js);write(stock,js);
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].includes("درخواست منقضی"))new Function(m[1]);
 execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2212] Windows Store scroll and finance badge, pending request reasons and authoritative approval date guard');
}
