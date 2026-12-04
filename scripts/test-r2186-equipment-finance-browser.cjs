'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const id='11111111-1111-4111-8111-111111111111',shopId='22222222-2222-4222-8222-222222222222';
test('equipment finance mounted controls, date filters, statement totals and scope in Chromium',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<html dir="rtl"><body class="rentalAppReady pb1442StoreFinance"><section id="accounting" class="active"><div id="pb1442StoreBar"><div data-pb1442-mode="payments"><select id="pb1442PaymentCustomer"><option value="">همه عکاسی‌ها</option><option value="'+id+'">Test</option></select><button id="pb1442NewPayment">ثبت دریافت</button></div><div data-pb1442-mode="ledger" hidden><div class="pb856StatementToolbar"><label><select id="accountingLedgerPhotographer"></select></label><label><input id="pb856AccountingFrom"></label><label><input id="pb856AccountingTo"></label><div class="pb856ExportActions"></div></div></div></div><div data-pb842-pane="payments" class="active"><div class="pb856PaymentsList"></div></div><div data-pb842-pane="ledger" hidden></div></section></body></html>');
 await page.evaluate(({id,shopId})=>{
  window.data={shop:{id:shopId,name:'تجهیزات',business_category:'equipment_rental_sale'},photographers:[{user_id:id,name:'Test',mobile:'09120000000',active:true}]};
  window.accountingData={balances:[],invoices:[]};window.requests=[];
  window.pbR17TehranIsoDate=()=> '2026-12-04';window.isoToJalaliInput=v=>v;window.jalaliInputToIso=v=>v;window.pbR17AddIsoDays=()=> '2026-11-04';
  window.api=async url=>{requests.push(url);return url.includes('/ledger')?{openingBalance:800,entries:[{id,entry_date:'2026-12-04',entry_type:'payment',direction:'credit',amount:1000}]}:{entries:[{id,photographer_name:'Test',receipt_day:'2026-12-04',entry_type:'payment',payment_method:'cash',amount:1000}],hasMore:false}};
 },{id,shopId});
 for(const name of ['photobridge-r1442-store-finance.css','photobridge-r2186-equipment-finance.css'])await page.addStyleTag({path:path.resolve('dist/web',name)});
 await page.addScriptTag({path:path.resolve('dist/web/photobridge-r2186-equipment-finance.js')});
 await page.locator('#pb2186Receipts tbody tr').waitFor();
 assert.equal(await page.locator('#pb2186Receipts th').count(),5);
 assert.equal(await page.locator('#pb2186Payment').isVisible(),true);assert.equal(await page.locator('#pb2186Discount').isVisible(),true);
 await page.locator('[data-pb1442-mode=payments] [data-r2186-range=today]').click();
 await page.waitForFunction(()=>requests.some(x=>x.includes('from=2026-12-04')&&x.includes('to=2026-12-04')));
 await page.evaluate(()=>{const p=document.querySelector('[data-pb842-pane=payments]'),l=document.querySelector('[data-pb842-pane=ledger]');p.hidden=true;p.classList.remove('active');l.hidden=false;l.classList.add('active');document.querySelector('[data-pb1442-mode=payments]').hidden=true;document.querySelector('[data-pb1442-mode=ledger]').hidden=false});
 await page.locator('#accountingLedgerPhotographer').selectOption(id);
 await page.locator('#pb2186Statement .pb2186Cards').waitFor();
 assert.equal(await page.locator('.pb2186Cards>div').count(),4);assert.equal(await page.locator('#pb2186Statement th').count(),7);assert.match(await page.locator('.pb2186Cards>div:last-child').innerText(),/بستانکار/);
 await page.evaluate(()=>{data.shop.business_category='frame_chassis';document.body.classList.add('changed')});
 await page.waitForFunction(()=>!document.body.classList.contains('pb2186Equipment'));
 assert.equal(await page.locator('#pb2186Statement').isVisible(),false);assert.deepEqual(errors,[]);
 await page.close();
 }
 }finally{await browser.close()}
});
