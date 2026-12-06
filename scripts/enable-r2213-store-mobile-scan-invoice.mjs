// R2213: final Store UI fixes, preserve original operational and finance handlers.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2213 anchor count: '+a.slice(0,100));return s.replace(a,()=>b)};
const addStyle=(s,id,css)=>{if(s.includes('id="'+id+'"'))return s;const at=s.lastIndexOf('</body>');if(at<0)throw Error('R2213 body missing');return s.slice(0,at)+'<style id="'+id+'">'+css+'</style>'+s.slice(at)};
const mobileCss=`
@media(max-width:850px){
 html body #storePhotographerWorkspace #items .item,html body #items .item{
  display:grid!important;grid-template-columns:22px 58px minmax(0,1fr)!important;grid-template-rows:auto auto!important;align-items:center!important;gap:7px!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important;writing-mode:horizontal-tb!important
 }
 html body #items .item>.pick{grid-column:1!important;grid-row:1!important;width:18px!important;min-width:0!important;margin:0!important}
 html body #items .item>:is(.pb834ShopGalleryBtn,.itemPhotoPlaceholder){grid-column:2!important;grid-row:1!important;width:58px!important;height:58px!important;min-width:0!important;max-width:58px!important;overflow:hidden!important;box-sizing:border-box!important;padding:0!important}
 html body #items .item .itemPhoto{display:block!important;width:100%!important;height:100%!important;min-width:0!important;max-width:100%!important;object-fit:cover!important;overflow:hidden!important;font-size:0!important;background:#f1f5f9}
 html body #items .item>.itemInfo{grid-column:3!important;grid-row:1!important;min-width:0!important;width:100%!important;max-width:100%!important;writing-mode:horizontal-tb!important;white-space:normal!important;word-break:normal!important;overflow-wrap:break-word!important}
 html body #items .item>.itemInfo :is(b,small){display:block!important;min-width:0!important;max-width:100%!important;white-space:normal!important;word-break:normal!important;overflow-wrap:break-word!important;writing-mode:horizontal-tb!important}
 html body #items .item>.qtyWrap{grid-column:3!important;grid-row:2!important;justify-self:end!important;width:auto!important;max-width:100%!important;min-width:0!important}
}
`;
const portalCss=`
html body:has(.pbR85ScanBack) #storeNoticeBackdrop:not([hidden]){z-index:2147483647!important}
html body #preRegisterRentalPhotographer{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:8px!important;min-height:42px!important;padding:9px 16px!important;border:1px solid #c5d8f8!important;border-radius:11px!important;background:linear-gradient(180deg,#f6f9ff,#eaf2ff)!important;color:#244b89!important;font:750 12px/1.6 Vazirmatn,Tahoma,sans-serif!important;box-shadow:0 2px 6px #163a7310!important;cursor:pointer!important}
html body #preRegisterRentalPhotographer:before{content:'＋';display:grid;place-items:center;width:22px;height:22px;border-radius:7px;background:#d9e7ff;color:#315efb;font-size:15px}
html body #preRegisterRentalPhotographer:disabled{opacity:.55!important;cursor:wait!important}
html body.rentalAppReady.pb2180EquipmentFinance #app>.panel.active{background-image:linear-gradient(180deg,#e5f2ff 0%,#f5faff 140px,#fff 450px)!important;background-repeat:no-repeat!important}
html body.rentalAppReady.pb2181InvoicesActive #accounting [data-pb842-pane="invoices"]{background:transparent!important}
html body.rentalAppReady.pb1830CameraDesktop::before{display:none!important}
@media(min-width:851px){
 html.pb1824CameraScroll body.rentalAppReady:not(.storeNoticeOpen):not(.rentalItemModalOpen):not(.saleItemModalOpen) #app>.panel:is(#settings,#sms).active,
 html.pb1824CameraScroll body.rentalAppReady :is(#settings,#sms) .pb842SubPane.active:not([hidden]){
 height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;
 }
}
html body.rentalAppReady.pb2180EquipmentFinance #accounting #pb855FinanceInvoices{display:block!important;overflow:auto!important;max-height:max(220px,calc(100dvh - 270px))!important;min-height:0!important;scrollbar-gutter:stable;background:#fff!important;padding:0!important}
html body.rentalAppReady.pb2180EquipmentFinance #accounting #pb855FinanceInvoices :is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow){display:grid!important;grid-template-columns:minmax(75px,.8fr) minmax(120px,1.3fr) minmax(130px,1.25fr) minmax(85px,.75fr) minmax(85px,.8fr) minmax(85px,.8fr) minmax(90px,.8fr) minmax(245px,2fr)!important;grid-template-rows:auto!important;min-width:990px!important;align-items:center!important;gap:8px!important;padding:9px 5px!important;box-sizing:border-box!important;text-align:center!important}
html body.rentalAppReady.pb2180EquipmentFinance #accounting #pb855FinanceInvoices .pb2213InvoiceHead{position:sticky!important;top:0!important;z-index:5!important;background:#e5f2ff!important;border-bottom:1px solid #cbdced!important;min-height:42px!important;font:750 11px/1.6 Vazirmatn,Tahoma,sans-serif;color:#173b6c}
.pb2213InvoiceHead button{border:0!important;background:transparent!important;font:inherit!important;color:inherit!important;cursor:pointer!important;min-width:0!important;padding:6px 0!important;white-space:normal!important}
.pb2213InvoiceHead button[aria-pressed=true]{color:#315efb!important}
html body.rentalAppReady.pb2180EquipmentFinance #accounting #pb855FinanceInvoices .pb2180InvoiceRow.pb855FinanceInvoiceRow{background:white!important}
html body.rentalAppReady.pb2180EquipmentFinance #accounting #pb855FinanceInvoices .pb2180InvoiceRow>.pb2180Cell>small:first-child{display:none!important}
html body.rentalAppReady.pb2180EquipmentFinance #accounting #pb855FinanceInvoices .pb2180InvoiceRow.pb855FinanceInvoiceRow>div{grid-row:1!important;grid-column:auto!important}
html body.rentalAppReady.pb2180EquipmentFinance #accounting #pb855FinanceInvoices .pb2180InvoiceRow.pb855FinanceInvoiceRow>.pb890AccountingAction{grid-column:8!important;grid-row:1!important;flex-wrap:nowrap!important}
`;
export function patchBook(s){return addStyle(s,'pb2213MobileEquipmentLayout',mobileCss)}
export function patchPortal(s){
 if(s.includes('id="pb2213StoreLayout"'))return s;
 const gate="||(tab==='settings'&&(window.__PB_DESKTOP_APP__===true||document.body.classList.contains('pb1830CameraDesktop')))";
 s=once(s,gate,"||tab==='settings'||tab==='sms'");
 const anchor="host.innerHTML=rows.length?rows.map(x=>{\n      const custom=window.pb2180?.row(x,invoiceEquipmentSummary(x));";
 s=once(s,anchor,"if(window.pb2180?.active()&&window.pb2180.sortInvoices)window.pb2180.sortInvoices(rows);\n    host.innerHTML=(window.pb2180?.active()&&window.pb2180.invoiceHeader?window.pb2180.invoiceHeader():'')+(rows.length?rows.map(x=>{\n      const custom=window.pb2180?.row(x,invoiceEquipmentSummary(x));");
 s=once(s,"}).join(''):'<div class=\"empty\">فاکتوری در این بازه برای نمایش وجود ندارد.</div>';\n    host.querySelectorAll('[data-pb922-invoice-open]')","}).join(''):'<div class=\"empty\">فاکتوری در این بازه برای نمایش وجود ندارد.</div>');\n    host.querySelectorAll('[data-pb922-invoice-open]')");
 s=s.replace(/photobridge-r2180-equipment-invoice\.js(?:\?[^"'<>\s]*)?/g,'photobridge-r2180-equipment-invoice.js?v=r2180&r2181&r2213');
 return addStyle(s,'pb2213StoreLayout',portalCss);
}
export function patchInvoice(s){
 if(s.includes('function sortInvoices('))return s;
 const anchor='window.pb2180={row,active,invoiceDay,withinRange,invoiceDate};';
 const runtime=String.raw`
let invoiceSort={key:'issued_at',dir:-1};
const sortKeys={invoice_number:'شماره فاکتور',photographer_name:'نام عکاس',rental_start:'بازه آفیش',issued_at:'تاریخ صدور',total_amount:'مبلغ فاکتور',invoice_paid_amount:'پرداخت مستقیم',due:'مانده مستقیم'};
function sortValue(x,key){
 if(key==='due')return due(x);
 if(key==='total_amount'||key==='invoice_paid_amount')return Number(x[key]||0);
 if(key==='issued_at'||key==='rental_start')return Date.parse(x[key]||'')||0;
 return String(x[key]||'');
}
function sortInvoices(list){
 const {key,dir}=invoiceSort,collator=new Intl.Collator('fa',{numeric:true,sensitivity:'base'});
 return list.sort((a,b)=>{const x=sortValue(a,key),y=sortValue(b,key);return dir*(typeof x==='number'?x-y:collator.compare(x,y))||collator.compare(String(a.id||''),String(b.id||''))});
}
function invoiceHeader(){return '<div class="pb2213InvoiceHead" role="group" aria-label="مرتب‌سازی ستون‌های فاکتورها">'+Object.entries(sortKeys).map(([key,label])=>'<button type="button" data-pb2213-sort="'+key+'" aria-pressed="'+(invoiceSort.key===key)+'">'+label+(invoiceSort.key===key?(invoiceSort.dir===1?' ↑':' ↓'):' ↕')+'</button>').join('')+'<span>عملیات</span></div>'}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pb2213-sort]');if(!b||!active())return;e.preventDefault();const key=b.dataset.pb2213Sort;if(!Object.hasOwn(sortKeys,key))return;invoiceSort={key,dir:invoiceSort.key===key?-invoiceSort.dir:1};const host=q('#pb855FinanceInvoices'),left=host?.scrollLeft||0;pb855RenderAdminInvoices();if(host)host.scrollLeft=left;host?.querySelector('[data-pb2213-sort="'+key+'"]')?.focus({preventScroll:true})});
window.pb2180={row,active,invoiceDay,withinRange,invoiceDate,sortInvoices,invoiceHeader};
`;
 return once(s,anchor,runtime);
}
export function patchServer(s){
 if(s.includes('/* R2213 approval notification before SMS */'))return s;
 const publish="if (newlyApproved && approvedBooking?.photographer_id) publishRentalBookingStatus(String(approvedBooking.photographer_id), { bookingId, status:nextStatus, shopId:shop.id, shopName:String(shop.name||'فروشگاه تجهیزات'), invoiceId:invoice?.id||null, invoiceNumber:invoice?.invoice_number||null, total:Number(approvedBooking?.total_amount||0) });";
 s=once(s,publish,'');
 const anchor="let sms = newlyApproved ? { sent:false, skipped:true, reason:'no_mobile' }";
 s=once(s,anchor,"/* R2213 approval notification before SMS */\n            "+publish+"\n            "+anchor);
 const start=s.indexOf('function publishRentalBookingStatus('),end=s.indexOf('async function equipmentRentalEnsurePhotographerLink(',start);
 if(start<0||end<=start)throw Error('R2213 notification scope');
 const old=s.slice(start,end);
 const updated=once(old,'.catch(()=>{});',".catch(e=>console.warn('[rental-notification] recipient check failed',String(e?.message||e).slice(0,180)));");
 return s.slice(0,start)+updated+s.slice(end);
}
function write(file,s){const b=Buffer.from(s);fs.writeFileSync(file,b);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(b));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(b))}
export function run(){
 const read=f=>fs.readFileSync(f,'utf8');
 const book='dist/api/equipment-rental-book.html',portal='dist/api/equipment-rental-portal.html',invoice='dist/web/photobridge-r2180-equipment-invoice.js',server='dist/api/server.js';
 write(book,patchBook(read(book)));write(portal,patchPortal(read(portal)));write(invoice,patchInvoice(read(invoice)));write(server,patchServer(read(server)));
 for(const f of [invoice,server])execFileSync(process.execPath,['--check',f],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2213] fixed mobile gear layout, scan notice stacking, store scrolling, finance sorting and approval event timing');
}
