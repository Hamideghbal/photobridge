'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const id='11111111-1111-4111-8111-111111111111',shopId='22222222-2222-4222-8222-222222222222';
test('R2188 website final toolbar works without old toolbar and matches lab arrangement',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const html=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8');
 const a=html.indexOf('<section class="panel pb855FinancePanel pb856FinancePanel" id="accounting">'),b=html.indexOf('</section>',a);
 assert(a>=0&&b>a);
 const section=html.slice(a,b+10);
 const inline=html.match(/<script id="pb2187EquipmentFinanceRuntime">([\s\S]*?)<\/script>/)[1];
 const style=html.match(/<style id="pb2188WebFinanceStyle">([\s\S]*?)<\/style>/)[1];
 await page.setContent('<html dir="rtl"><body><header class="top" style="height:75px"></header><div id="rentalHeaderFilterHost"><div id="pb856FinanceHeaderContext"><div class="pb856FinanceTabs">'+['debtors','invoices','payments','ledger'].map(x=>'<button data-pb842-tab="'+x+'">'+x+'</button>').join('')+'</div></div></div>'+section+'</body></html>');
 await page.evaluate(({id,shopId})=>{
  window.data=null;window.accountingData=null;window.requests=[];window.pbR17TehranIsoDate=()=> '2026-12-04';window.isoToJalaliInput=v=>v==='2026-12-04'?'۱۴۰۵/۰۹/۱۳':v==='2026-11-22'?'۱۴۰۵/۰۹/۰۱':v;window.jalaliInputToIso=v=>v==='۱۴۰۵/۰۹/۱۳'?'2026-12-04':v==='۱۴۰۵/۰۹/۰۱'?'2026-11-22':v;window.pbR17AddIsoDays=()=> '2026-11-04';
  window.api=async url=>{requests.push(url);return url.includes('/ledger')?{openingBalance:800,entries:[{id,entry_date:'2026-12-04',entry_type:'payment',direction:'credit',amount:1000}]}:{entries:[{id,photographer_name:'Test',receipt_day:'2026-12-04',entry_type:'payment',payment_method:'cash',amount:1000}],hasMore:false}};
  window.pb857SetAccountingTab=name=>{
   document.querySelectorAll('[data-pb842-tab]').forEach(x=>x.classList.toggle('active',x.dataset.pb842Tab===name));
   document.querySelectorAll('#accounting [data-pb842-pane]').forEach(x=>{const on=x.dataset.pb842Pane===name;x.classList.toggle('active',on);x.hidden=!on;x.style.display=on?'block':'none'});
  };
  document.querySelector('#pb856FinanceHeaderContext').addEventListener('click',e=>{if(e.target.dataset.pb842Tab)pb857SetAccountingTab(e.target.dataset.pb842Tab)});
  window.testLogin=()=>{window.data={shop:{id:shopId,name:'تجهیزات',business_category:'equipment_rental_sale'},photographers:[{user_id:id,name:'Test',mobile:'09120000000',active:true}]};window.accountingData={balances:[],invoices:[]};document.querySelector('#accounting').classList.add('active');document.body.classList.add('rentalAppReady');pb857SetAccountingTab('payments')};
 },{id,shopId});
 for(const name of ['photobridge-r1442-store-finance.css','photobridge-r2186-equipment-finance.css'])await page.addStyleTag({path:path.resolve('dist/web',name)});
 await page.addStyleTag({content:style});await page.addScriptTag({content:inline});
 await page.evaluate(()=>testLogin());
 const bar=page.locator('#pb2188WebBar');
 await page.locator('#pb2186Receipts tbody tr').waitFor();
 assert(await bar.isVisible());assert.equal(await page.locator('#pb1442StoreBar').count(),0);
 assert(await page.locator('#pb2186Payment').isVisible());assert(await page.locator('#pb2186Discount').isVisible());
 assert.equal(await bar.locator('[data-pb1442-mode=payments] button').count(),5);
 assert.equal(await bar.locator('[data-pb1442-mode=payments] input').count(),2);
 const geometry=await bar.evaluate(el=>{let p=el.querySelector('#pb2186Payment'),s=el.querySelector('#pb2188PaymentCustomer');return {p:p.getBoundingClientRect().left,s:s.getBoundingClientRect().left,pHeight:p.getBoundingClientRect().height,sHeight:s.getBoundingClientRect().height,pos:getComputedStyle(el).position,overflow:el.scrollWidth>innerWidth+2}});
 assert.equal(geometry.pos,'fixed');assert.equal(geometry.pHeight,34);assert.equal(geometry.sHeight,34);assert.equal(geometry.overflow,false);
 if(width===1440)assert(geometry.p<geometry.s);
 await bar.locator('[data-pb1442-mode=payments] [data-r2186-range=today]').click();
 await page.waitForFunction(()=>requests.some(x=>x.includes('from=2026-12-04')&&x.includes('to=2026-12-04')));
 await page.locator('[data-pb842-tab=ledger]').click();
 await page.locator('#pb2186Print').waitFor({state:'visible'});assert(await page.locator('#pb2186Print').isDisabled());
 await page.locator('#pb2188LedgerCustomer').selectOption(id);
 await page.locator('#pb2186Statement .pb2186Cards').waitFor();
 assert.equal(await page.locator('.pb2186Cards>div').count(),4);await page.waitForFunction(()=>!document.querySelector('#pb2186Print').disabled);assert(await page.locator('#pb2186Print').isEnabled());
 assert.equal(await page.locator('#pb2188LedgerFrom').inputValue(),'۱۴۰۵/۰۹/۰۱');
 assert.equal(await page.locator('#pb2188LedgerTo').inputValue(),'۱۴۰۵/۰۹/۱۳');
 await bar.locator('[data-pb1442-mode=ledger] [data-r2186-range=all]').click();
 await page.waitForFunction(()=>requests.some(x=>x.includes('/ledger?')&&x.includes('from=&to=')));
 await page.locator('[data-pb842-tab=invoices]').click();await bar.waitFor({state:'hidden'});
 await page.locator('[data-pb842-tab=payments]').click();await bar.waitFor({state:'visible'});
 await page.evaluate(()=>{data.shop.business_category='frame_chassis';document.body.classList.add('frame-transition')});await bar.waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close()}
});
