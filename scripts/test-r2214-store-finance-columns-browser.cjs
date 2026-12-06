'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{chromium}=require('playwright');
const read=p=>fs.readFileSync(p,'utf8');
test('R2214 invoices and receipts keep column centers and sticky headings at narrow and wide viewport',async()=>{
 const portal=read('dist/api/equipment-rental-portal.html'),css=portal.match(/<style id="pb2214FinanceLayout">([\s\S]*?)<\/style>/)[1];
 const final=portal.match(/<style id="pb2215FinalFinance">([\s\S]*?)<\/style>/)[1];
 const theme=portal.match(/<style id="pb2216FinanceTheme">([\s\S]*?)<\/style>/)[1];
 const previous=portal.match(/<style id="pb2213StoreLayout">([\s\S]*?)<\/style>/)[1];
 const invoiceContext=vm.createContext({window:{},data:{shop:{business_category:'equipment_rental'}},document:{readyState:'loading',addEventListener(){}},dateFa:v=>v});
 vm.runInContext(read('dist/web/photobridge-r2180-equipment-invoice.js'),invoiceContext);
 const invoices=invoiceContext.window.pb2180;
 const invoiceRows=Array.from({length:25},(_,i)=>invoices.row({id:String(i),invoice_number:String(i),manual_invoice:true,photographer_name:'عکاس نمونه',issued_at:'2026-12-06',total_amount:123456789,invoice_paid_amount:1234567,invoice_discount_amount:111},''));
 const receiptContext=vm.createContext({window:{},document:{readyState:'loading',addEventListener(){}},isoToJalaliInput:v=>v});
 vm.runInContext(read('dist/web/photobridge-r2186-equipment-finance.js'),receiptContext);
 const receipts=receiptContext.window.pb2186.receiptMarkup(Array.from({length:25},(_,i)=>({id:String(i),photographer_name:'عکاس نمونه',receipt_day:'2026-12-06',entry_type:'payment',payment_method:'cash',amount:123456789})));
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.setContent('<html dir="rtl" class="pb1824CameraScroll"><body class="rentalAppReady pb2180EquipmentFinance pb2181InvoicesActive pb2186Equipment pb1442StoreFinance"><div id="app"><section id="accounting" class="panel active"><section class="pb1442Overview"><h2>داشبورد امور مالی</h2></section><div data-pb842-pane="invoices"><div id="pb855FinanceInvoices" style="--pb2214-list-height:200px">'+invoices.invoiceHeader()+invoiceRows.join('')+'</div></div><div id="pb2186Receipts">'+receipts+'</div></section></div></body></html>');
  for(const style of [read('dist/web/photobridge-r2180-equipment-invoice.css'),read('dist/web/photobridge-r2186-equipment-finance.css'),read('scripts/r2197-store-ui.css'),previous,css,final,theme])await page.addStyleTag({content:style});
  const result=await page.evaluate(()=>{
   const inv=document.querySelector('#pb855FinanceInvoices'),head=inv.querySelector('.pb2213InvoiceHead'),row=inv.querySelector('.pb2180InvoiceRow'),wrap=document.querySelector('#pb2186Receipts>.pb2186TableWrap'),th=wrap.querySelector('th'),td=wrap.querySelector('td');
   wrap.style.setProperty('--pb2214-list-height','200px');
   const center=e=>{const r=e.getBoundingClientRect();return (r.left+r.right)/2};
   const gaps=[...head.children].map((e,i)=>Math.abs(center(e)-center(row.children[i])));
   const valueGaps=[...row.querySelectorAll('.pb2215InvoiceValue')].map((e,i)=>{const range=document.createRange();range.selectNodeContents(e);const r=range.getBoundingClientRect();return Math.abs((r.left+r.right)/2-center(head.children[i]))});
   const invoiceBefore=head.getBoundingClientRect().top,receiptBefore=th.getBoundingClientRect().top;
   inv.scrollTop=150;wrap.scrollTop=150;
   return {theme:{body:getComputedStyle(document.body).backgroundImage,panel:getComputedStyle(document.querySelector('#accounting')).backgroundImage,invoice:getComputedStyle(head).backgroundColor,receipt:getComputedStyle(th).backgroundColor,dashboard:getComputedStyle(document.querySelector('.pb1442Overview>h2')).backgroundColor},gaps,valueGaps,invoiceScroll:inv.scrollTop,receiptScroll:wrap.scrollTop,invoiceDelta:Math.abs(head.getBoundingClientRect().top-invoiceBefore),receiptDelta:Math.abs(th.getBoundingClientRect().top-receiptBefore),receiptColumnDelta:Math.abs(center(th)-center(td))};
  });
  assert.match(result.theme.body,/linear-gradient/);assert.equal(result.theme.panel,'none');for(const c of ['invoice','receipt','dashboard'])assert.equal(result.theme[c],'rgb(220, 228, 236)');
  assert(result.gaps.every(g=>g<1.5),JSON.stringify(result));assert.equal(result.valueGaps.length,7);assert(result.valueGaps.every(g=>g<2),JSON.stringify(result));assert(result.invoiceScroll>0&&result.receiptScroll>0,JSON.stringify(result));assert(result.invoiceDelta<1.5&&result.receiptDelta<1.5,JSON.stringify(result));assert(result.receiptColumnDelta<1.5,JSON.stringify(result));
  await page.close();
 }}finally{await browser.close()}
});

test('R2227 all four Equipment finance views use the marketer table frame and sticky column heads',async()=>{
 const portal=read('dist/api/equipment-rental-portal.html');
 const styles=['pb2213StoreLayout','pb2214FinanceLayout','pb2215FinalFinance','pb2216FinanceTheme','pb2227FinanceTables'].map(id=>portal.match(new RegExp('<style id="'+id+'">([\\s\\S]*?)<\\/style>'))[1]);
 const ctx=vm.createContext({window:{},document:{readyState:'loading',addEventListener(){}},isoToJalaliInput:v=>v});
 vm.runInContext(read('dist/web/photobridge-r2186-equipment-finance.js'),ctx);
 const entries=Array.from({length:40},(_,i)=>({id:String(i),entry_date:'2026-12-06',entry_type:'payment',direction:'credit',amount:1000,photographer_name:'عکاس نمونه',receipt_day:'2026-12-06',payment_method:'cash',description:'دریافت نمونه'}));
 const receipt=ctx.window.pb2186.receiptMarkup(entries);
 const ledger=ctx.window.pb2186.statementHtml({openingBalance:80000,rows:entries},{name:'عکاس نمونه'},[],'فروشگاه نمونه',false);
 const invCtx=vm.createContext({window:{},data:{shop:{business_category:'equipment_rental'}},document:{readyState:'loading',addEventListener(){}},dateFa:v=>v});
 vm.runInContext(read('dist/web/photobridge-r2180-equipment-invoice.js'),invCtx);
 const inv=invCtx.window.pb2180;
 const invoiceRows=entries.map((r,i)=>inv.row({id:r.id,invoice_number:String(i),manual_invoice:true,photographer_name:'عکاس نمونه',issued_at:'2026-12-06',total_amount:100000,invoice_paid_amount:10000,invoice_discount_amount:0},'')).join('');
 const dashboard='<section class="pb1442Overview"><h2>داشبورد امور مالی</h2></section><div data-pb842-pane="debtors" class="pb842SubPane active"><div id="accountingBalances"><div class="tableWrap"><table class="accountingTable"><thead><tr><th>عکاس</th><th>مانده</th></tr></thead><tbody>'+entries.map(()=>'<tr><td>عکاس نمونه</td><td>۱۰۰۰ تومان</td></tr>').join('')+'</tbody></table></div></div></div>';
 const views=[['dashboard',dashboard,'#accountingBalances .tableWrap','th'],['invoice','<div id="pb855FinanceInvoices">'+inv.invoiceHeader()+invoiceRows+'</div>','#pb855FinanceInvoices','.pb2213InvoiceHead'],['receipt','<div id="pb2186Receipts">'+receipt+'</div>','#pb2186Receipts>.pb2186TableWrap','th'],['ledger','<div id="pb2186Statement">'+ledger+'</div>','#pb2186Statement .pb2186TableWrap','th']];
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{for(const width of [1440,390])for(const [name,markup,selector,headSelector] of views){
  const page=await browser.newPage({viewport:{width,height:820}});
  await page.setContent('<html dir="rtl" class="pb1824CameraScroll"><body class="rentalAppReady pb2180EquipmentFinance pb2181InvoicesActive pb2186Equipment pb1442StoreFinance"><header class="top" style="height:120px"></header><div id="app"><section id="accounting" class="panel active">'+markup+'</section></div></body></html>');
  for(const style of [read('dist/web/photobridge-r2180-equipment-invoice.css'),read('dist/web/photobridge-r2186-equipment-finance.css'),read('scripts/r2197-store-ui.css'),...styles])await page.addStyleTag({content:style});
  await page.addScriptTag({content:read('scripts/r2227-equipment-finance-tables.js')});
  await page.waitForFunction(s=>!!document.querySelector(s)?.style.getPropertyValue('--pb2227-list-height'),selector);
  const result=await page.evaluate(({selector,headSelector})=>{
   const wrap=document.querySelector(selector),head=wrap.querySelector(headSelector);
   const before=head.getBoundingClientRect().top;wrap.scrollTop=180;
   const r=getComputedStyle(wrap),h=getComputedStyle(head);
   return {scroll:wrap.scrollTop,delta:Math.abs(head.getBoundingClientRect().top-before),radius:r.borderTopLeftRadius,border:r.borderTopColor,gradient:h.backgroundImage,position:h.position,overflow:r.overflowY,maxHeight:r.maxHeight};
  },{selector,headSelector});
  assert(result.scroll>0,name+' '+JSON.stringify(result));assert(result.delta<2,name+' '+JSON.stringify(result));
  assert.equal(result.position,'sticky');assert.equal(result.radius,'10px');assert.equal(result.border,'rgb(207, 218, 238)');
  assert.match(result.gradient,/linear-gradient/);assert.equal(result.overflow,'auto');
  await page.close();
 }}finally{await browser.close()}
});
