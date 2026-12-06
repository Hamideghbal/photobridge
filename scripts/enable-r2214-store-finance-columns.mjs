// R2214 — aligned Store finance tables, sticky sortable headers, full-result receipt sorting.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
const css="\n/* R2214: single scroll owner and an identical RTL grid for header and data. */\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting [data-pb842-pane=\"invoices\"]{min-height:0!important;padding-bottom:0!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices{\n display:block!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;\n max-height:var(--pb2214-list-height,max(160px,calc(100vh - 270px)))!important;overflow:auto!important;overscroll-behavior-y:contain;scrollbar-gutter:stable;direction:rtl!important;position:relative!important;isolation:isolate;padding:0!important;margin:0!important;gap:0!important;\n}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow){\n display:grid!important;grid-template-columns:minmax(75px,.8fr) minmax(115px,1.3fr) minmax(120px,1.25fr) minmax(80px,.75fr) minmax(95px,.9fr) minmax(105px,1fr) minmax(105px,1fr) minmax(235px,2fr)!important;\n grid-template-rows:auto!important;grid-auto-flow:row!important;direction:rtl!important;box-sizing:border-box!important;width:100%!important;min-width:1050px!important;max-width:none!important;margin:0!important;padding:9px 10px!important;gap:8px!important;border-inline:0!important;align-items:center!important;text-align:center!important;justify-items:stretch!important;\n}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>.pb2213InvoiceHead{position:sticky!important;top:0!important;z-index:10!important;background:#e5f2ff!important;border-radius:0!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>*{box-sizing:border-box!important;min-width:0!important;max-width:100%!important;width:100%!important;margin:0!important;grid-row:1!important;justify-self:stretch!important;text-align:center!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>:nth-child(1){grid-column:1!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>:nth-child(2){grid-column:2!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>:nth-child(3){grid-column:3!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>:nth-child(4){grid-column:4!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>:nth-child(5){grid-column:5!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>:nth-child(6){grid-column:6!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>:nth-child(7){grid-column:7!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices>:is(.pb2213InvoiceHead,.pb2180InvoiceRow.pb855FinanceInvoiceRow)>:nth-child(8){grid-column:8!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices .pb2180Cell{overflow:hidden!important;padding-inline:4px!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices .pb2180Cell b{display:block!important;max-width:100%!important;font-variant-numeric:tabular-nums;white-space:nowrap!important}\nhtml:root body.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb855FinanceInvoices .pb2180InvoiceRow>.pb890AccountingAction{grid-column:8!important;grid-row:1!important;justify-content:center!important;flex-wrap:wrap!important}\nhtml:root body.rentalAppReady.pb2186Equipment #app #accounting #pb2186Receipts>.pb2186TableWrap{height:auto!important;min-height:0!important;max-height:var(--pb2214-list-height,max(160px,calc(100vh - 330px)))!important;overflow:auto!important;overscroll-behavior-y:contain;scrollbar-gutter:stable;position:relative!important;isolation:isolate}\nhtml:root body.rentalAppReady.pb2186Equipment #app #accounting #pb2186Receipts .pb2186ReceiptTable{border-collapse:separate!important;border-spacing:0!important;min-width:670px!important;table-layout:fixed!important}\nhtml:root body.rentalAppReady.pb2186Equipment #app #accounting #pb2186Receipts .pb2186ReceiptTable thead th{position:sticky!important;top:0!important;z-index:10!important;background:#e5f2ff!important;color:#173b6c!important;white-space:normal!important}\nhtml:root body.rentalAppReady.pb2186Equipment #app #accounting #pb2186Receipts .pb2186ReceiptTable td:last-child{text-align:center!important}\nhtml:root body.rentalAppReady.pb2186Equipment #app #accounting #pb2186Receipts .pb2186ReceiptTable th button[data-pb2214-receipt-sort]{display:inline-flex!important;justify-content:center!important;align-items:center!important;gap:5px!important;width:100%!important;min-width:0!important;margin:0!important;padding:4px 0!important;border:0!important;background:transparent!important;color:inherit!important;font:inherit!important;white-space:normal!important;cursor:pointer!important}\nhtml:root body.rentalAppReady.pb2186Equipment #app #accounting #pb2186Receipts .pb2186ReceiptTable th:first-child button{justify-content:flex-start!important}\nhtml:root body.rentalAppReady.pb2186Equipment #app #accounting #pb2186Receipts .pb2186ReceiptTable th[aria-sort]:not([aria-sort=\"none\"]) button{color:#315efb!important}\n";
const layoutRuntime="(()=>{if(window.pb2214FinanceLayout)return;window.pb2214FinanceLayout=true;let frame=0;function measure(){frame=0;for(const [selector,reserve] of [['#pb855FinanceInvoices',24],['#pb2186Receipts>.pb2186TableWrap',64]]){const el=document.querySelector(selector);if(!el||!el.getClientRects().length)continue;const y=el.getBoundingClientRect().top;const height=Math.max(140,Math.floor((window.innerHeight||document.documentElement.clientHeight)-Math.max(0,y)-reserve));const value=height+'px';if(el.style.getPropertyValue('--pb2214-list-height')!==value)el.style.setProperty('--pb2214-list-height',value)}}function schedule(){if(!frame)frame=requestAnimationFrame(measure)}function start(){const accounting=document.querySelector('#accounting');if(accounting)new MutationObserver(schedule).observe(accounting,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden']});new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});window.addEventListener('resize',schedule);window.addEventListener('pageshow',schedule);document.addEventListener('click',schedule,true);if(document.fonts?.ready)document.fonts.ready.then(schedule);schedule()}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start()})();";
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2214 missing or repeated anchor: '+a.slice(0,120));return s.replace(a,()=>b)}

function patchReceipts(s){
 if(s.includes('const pb2214ReceiptSortKeys='))return s;
 const anchor='function receiptMarkup(rows){';
 const runtime=`const pb2214ReceiptSortKeys={photographer:'عکاس / شرح',day:'تاریخ',method:'روش دریافت',amount:'مبلغ'};
let pb2214ReceiptSort={key:'day',dir:'desc'};
function pb2214ReceiptHeader(){return Object.entries(pb2214ReceiptSortKeys).map(([key,label])=>{const selected=pb2214ReceiptSort.key===key,dir=pb2214ReceiptSort.dir;return '<th scope="col" aria-sort="'+(selected?(dir==='asc'?'ascending':'descending'):'none')+'"><button type="button" data-pb2214-receipt-sort="'+key+'">'+label+' <span aria-hidden="true">'+(selected?(dir==='asc'?'↑':'↓'):'↕')+'</span></button></th>'}).join('')+'<th scope="col">عملیات</th>'}
`;
 s=once(s,anchor,runtime+anchor);
 s=once(s,'<th>عکاس / شرح</th><th>تاریخ</th><th>روش دریافت</th><th>مبلغ</th><th>عملیات</th>',"'+pb2214ReceiptHeader()+'");
 s=once(s,'const query=new URLSearchParams({photographerId:sel.value,from:receiptRange.from,to:receiptRange.to});','const query=new URLSearchParams({photographerId:sel.value,from:receiptRange.from,to:receiptRange.to,sort:pb2214ReceiptSort.key,sortDir:pb2214ReceiptSort.dir});');
 const old="function renderReceipts(){const h=receiptHost();if(!h)return;writeStable(h,receiptMarkup(receiptRows)+(receiptMore?'<button type=\"button\" id=\"pb2186More\">نمایش موارد بیشتر</button>':''))}";
 const replacement="function renderReceipts(){const h=receiptHost();if(!h)return;const previous=h.querySelector('.pb2186TableWrap'),top=previous?.scrollTop||0,left=previous?.scrollLeft||0;writeStable(h,receiptMarkup(receiptRows)+(receiptMore?'<button type=\"button\" id=\"pb2186More\">نمایش موارد بیشتر</button>':''));const next=h.querySelector('.pb2186TableWrap');if(next&&next!==previous){next.scrollTop=top;next.scrollLeft=left}}";
 s=once(s,old,replacement);
 const click="if(b.matches('[data-r2186-range]'))";
 s=once(s,click,`if(b.matches('[data-pb2214-receipt-sort]')){
  const key=b.dataset.pb2214ReceiptSort;if(!Object.hasOwn(pb2214ReceiptSortKeys,key))return;
  const oldWrap=receiptHost()?.querySelector('.pb2186TableWrap'),left=oldWrap?.scrollLeft||0;
  pb2214ReceiptSort={key,dir:pb2214ReceiptSort.key===key&&pb2214ReceiptSort.dir==='asc'?'desc':'asc'};
  void loadReceipts().then(()=>{const wrap=receiptHost()?.querySelector('.pb2186TableWrap');if(wrap){wrap.scrollLeft=left;wrap.querySelector('[data-pb2214-receipt-sort="'+key+'"]')?.focus({preventScroll:true})}});return;
 }
 `+click);
 s=once(s,"if(nextShop!==shopKey){shopKey=nextShop;","if(nextShop!==shopKey){pb2214ReceiptSort={key:'day',dir:'desc'};shopKey=nextShop;");
 return s;
}

function patchServer(s){
 if(s.includes('const pb2214ReceiptOrder='))return s;
 const start=s.indexOf('async function pb2186ReceiptsRoute(');if(start<0)throw Error('R2214 receipt route missing');
 const end=s.indexOf("const id=url.pathname.slice(root.length+1)",start);if(end<0)throw Error('R2214 receipt route end missing');
 let part=s.slice(start,end);
 const anchor='  const sql="SELECT e.*,to_char(e.entry_date,';
 const runtime=`  // Whitelist expressions: sort the complete filtered result before applying LIMIT/OFFSET.
  const pb2214ReceiptOrder={
   day:'e.entry_date',
   photographer:"COALESCE(NULLIF(COALESCE(pp.studio_name,u.name),''),NULLIF(u.mobile,''),'بدون عکاس')",
   method:"CASE WHEN e.receipt_correction_of IS NOT NULL THEN 'اصلاحیه' WHEN e.entry_type='adjustment_credit' THEN 'تخفیف' WHEN e.payment_method='cash' THEN 'نقدی' WHEN e.payment_method='card' THEN 'کارت‌خوان' WHEN e.payment_method='cheque' THEN 'چک' WHEN e.payment_method='transfer' THEN 'کارت‌به‌کارت / انتقال بانکی' WHEN e.payment_method='other' THEN 'سایر' ELSE '—' END",
   amount:"CASE WHEN e.receipt_correction_of IS NOT NULL AND e.direction='debit' THEN -e.amount ELSE e.amount END"
  };
  const sortKey=url.searchParams.get('sort')||'day',sortDir=url.searchParams.get('sortDir')==='asc'?' ASC':' DESC';
  const sortExpression=Object.hasOwn(pb2214ReceiptOrder,sortKey)?pb2214ReceiptOrder[sortKey]:pb2214ReceiptOrder.day;
`;
 part=once(part,anchor,runtime+anchor);
 part=once(part,' ORDER BY e.entry_date DESC,e.created_at DESC,e.id DESC LIMIT 101 OFFSET $',' ORDER BY "+sortExpression+sortDir+",e.entry_date DESC,e.created_at DESC,e.id DESC LIMIT 101 OFFSET $');
 return s.slice(0,start)+part+s.slice(end);
}

function patchPortal(s){
 if(s.includes('id="pb2214FinanceLayout"'))return s;
 const m=s.match(/<script id="pb2187EquipmentFinanceRuntime">([\s\S]*?)<\/script>/g);if(m?.length!==1)throw Error('R2214 receipt inline runtime count');
 const inner=m[0].slice('<script id="pb2187EquipmentFinanceRuntime">'.length,-'</script>'.length);
 s=once(s,m[0],'<script id="pb2187EquipmentFinanceRuntime">'+patchReceipts(inner)+'</script>');
 s=s.replace(/photobridge-r2186-equipment-finance\.js(?:\?[^"'<> \t\r\n]*)?/g,'photobridge-r2186-equipment-finance.js?v=r2186&r2187&r2190&r2214');
 const at=s.lastIndexOf('</body>');if(at<0)throw Error('R2214 closing body missing');
 return s.slice(0,at)+'<style id="pb2214FinanceLayout">'+css+'</style><script id="pb2214FinanceMeasure">'+layoutRuntime+'</script>'+s.slice(at);
}
export {patchReceipts,patchServer,patchPortal};
function write(file,s){const b=Buffer.from(s);fs.writeFileSync(file,b);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(b));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(b))}
export function run(){
 const portal='dist/api/equipment-rental-portal.html',receipt='dist/web/photobridge-r2186-equipment-finance.js',server='dist/api/server.js',read=f=>fs.readFileSync(f,'utf8');
 const p=patchPortal(read(portal)),r=patchReceipts(read(receipt)),s=patchServer(read(server));
 new Function(r);new Function(layoutRuntime);new Function(p.match(/<script id="pb2187EquipmentFinanceRuntime">([\s\S]*?)<\/script>/)[1]);
 write(portal,p);write(receipt,r);write(server,s);execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2214] aligned finance columns and sticky sortable headers; receipt pagination ordered on server');
}
