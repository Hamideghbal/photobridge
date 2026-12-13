'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright');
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
  window.testReceiptAmount=1000;window.testLedgerAmount=1000;window.api=async url=>{requests.push(url);const ledger=url.includes('/ledger');if(ledger&&window.testPauseLedger){await new Promise(resolve=>window.releaseLedger=resolve)}if(!ledger&&window.testPauseReceipt){await new Promise(resolve=>window.releaseReceipt=resolve)}return ledger?{openingBalance:800,entries:[{id,entry_date:'2026-12-04',entry_type:'payment',direction:'credit',amount:window.testLedgerAmount}]}:{entries:[{id,photographer_name:'Test',receipt_day:'2026-12-04',entry_type:'payment',payment_method:'cash',amount:window.testReceiptAmount}],hasMore:false}};
 },{id,shopId});
 for(const name of ['photobridge-r1442-store-finance.css','photobridge-r2186-equipment-finance.css'])await page.addStyleTag({path:path.resolve('dist/web',name)});
 await page.addScriptTag({path:path.resolve('dist/web/photobridge-r2186-equipment-finance.js')});
 await page.locator('#pb2186Receipts tbody tr').waitFor();
 assert.equal(await page.locator('#pb2186Receipts th').count(),5);
 await page.evaluate(()=>{window.savedReceipt=document.querySelector('#pb2186Receipts tbody tr');window.beforeReads=requests.length;accountingData=JSON.parse(JSON.stringify(accountingData));pb2186.schedule()});
 await page.waitForTimeout(150);
 assert(await page.evaluate(()=>requests.length===window.beforeReads&&window.savedReceipt===document.querySelector('#pb2186Receipts tbody tr')),'identical financial snapshot must not reload receipts');
 await page.evaluate(()=>{window.testReceiptAmount=1700;window.testPauseReceipt=true;accountingData={...accountingData,entries:[{id:'new',amount:1700}]};pb2186.schedule()});
 await page.waitForFunction(()=>typeof window.releaseReceipt==='function');
 assert(await page.evaluate(()=>window.savedReceipt===document.querySelector('#pb2186Receipts tbody tr')),'old receipt stays visible during refresh');
 await page.evaluate(()=>{window.testPauseReceipt=false;window.releaseReceipt()});
 await page.locator('#pb2186Receipts tbody tr').getByText((1700).toLocaleString('fa-IR')).waitFor();
 assert.equal(await page.locator('#pb2186Payment').isVisible(),true);assert.equal(await page.locator('#pb2186Discount').isVisible(),true);
 await page.locator('[data-pb1442-mode=payments] [data-r2186-range=today]').click();
 await page.waitForFunction(()=>requests.some(x=>x.includes('from=2026-12-04')&&x.includes('to=2026-12-04')));
 await page.evaluate(()=>{const p=document.querySelector('[data-pb842-pane=payments]'),l=document.querySelector('[data-pb842-pane=ledger]');p.hidden=true;p.classList.remove('active');l.hidden=false;l.classList.add('active');document.querySelector('[data-pb1442-mode=payments]').hidden=true;document.querySelector('[data-pb1442-mode=ledger]').hidden=false});
 await page.locator('#accountingLedgerPhotographer').selectOption(id);
 await page.locator('#pb2186Statement .pb2186Cards').waitFor();
 assert.equal(await page.locator('.pb2186Cards>div').count(),4);assert.equal(await page.locator('#pb2186Statement th').count(),7);assert.match(await page.locator('.pb2186Cards>div:last-child').innerText(),/بستانکار/);
 await page.evaluate(()=>{window.savedLedger=document.querySelector('#pb2186Statement article');window.beforeReads=requests.length;accountingData=JSON.parse(JSON.stringify(accountingData));pb2186.schedule()});
 await page.waitForTimeout(150);
 assert(await page.evaluate(()=>requests.length===window.beforeReads&&window.savedLedger===document.querySelector('#pb2186Statement article')),'identical financial snapshot must not reload ledger');
 await page.evaluate(()=>{window.testLedgerAmount=1900;window.testPauseLedger=true;accountingData={...accountingData,entries:[{id:'new',amount:1900}]};pb2186.schedule()});
 await page.waitForFunction(()=>typeof window.releaseLedger==='function');
 assert(await page.evaluate(()=>window.savedLedger===document.querySelector('#pb2186Statement article')),'old ledger stays visible during refresh');
 await page.evaluate(()=>{window.testPauseLedger=false;window.releaseLedger()});
 await page.locator('#pb2186Statement tbody').getByText((1900).toLocaleString('fa-IR'),{exact:true}).waitFor();
 await page.evaluate(()=>{data.shop.business_category='frame_chassis';document.body.classList.add('changed')});
 await page.waitForFunction(()=>document.body.classList.contains('pb2186Equipment')&&pb2186.active());
 assert.equal(await page.locator('#pb2186Statement').isVisible(),true);assert.deepEqual(errors,[]);
 await page.close();
 }
 }finally{await browser.close()}
});

test('R2187 real final portal markup plus real finance toolbar lifecycle activates late and accepts legacy equipment categories',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const html=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8');
 // Use the real final accounting section, not a precreated pb1442 toolbar.
 const a=html.indexOf('<section class="panel pb855FinancePanel pb856FinancePanel" id="accounting">');
 const b=html.indexOf('</section>',a);
 assert(a>=0&&b>a,'final accounting section missing');
 const section=html.slice(a,b+10);
 const inline=html.match(/<script id="pb2187EquipmentFinanceRuntime">([\s\S]*?)<\/script>/)?.[1];
 const style=html.match(/<style id="pb2187EquipmentFinanceStyle">([\s\S]*?)<\/style>/)?.[1];
 assert(inline&&style,'final inline assets missing');
 await page.setContent('<html dir="rtl"><body><div id="pb856FinanceHeaderContext"><div class="pb856FinanceTabs">'+['debtors','invoices','payments','ledger'].map(x=>'<button data-pb842-tab="'+x+'">'+x+'</button>').join('')+'</div></div>'+section+'</body></html>');
 await page.evaluate(({id,shopId})=>{
  window.data=null;window.accountingData=null;window.requests=[];
  window.pbR17TehranIsoDate=()=> '2026-12-04';window.isoToJalaliInput=v=>v;window.jalaliInputToIso=v=>v;window.pbR17AddIsoDays=()=> '2026-11-04';
  window.api=async url=>{requests.push(url);return url.includes('/ledger')?{openingBalance:800,entries:[{id,entry_date:'2026-12-04',entry_type:'payment',direction:'credit',amount:1000}]}:{entries:[{id,photographer_name:'Test',receipt_day:'2026-12-04',entry_type:'payment',payment_method:'cash',amount:1000}],hasMore:false}};
  window.pb857SetAccountingTab=name=>{
   document.querySelectorAll('[data-pb842-tab]').forEach(x=>x.classList.toggle('active',x.dataset.pb842Tab===name));
   document.querySelectorAll('#accounting [data-pb842-pane]').forEach(x=>{const on=x.dataset.pb842Pane===name;x.classList.toggle('active',on);x.hidden=!on;x.style.display=on?'block':'none'});
  };
  document.querySelector('#pb856FinanceHeaderContext').addEventListener('click',e=>{if(e.target.dataset.pb842Tab)pb857SetAccountingTab(e.target.dataset.pb842Tab)});
  window.testLogin=category=>{window.data={shop:{id:shopId,name:'تجهیزات',business_category:category},photographers:[{user_id:id,name:'Test',mobile:'09120000000',active:true}]};window.accountingData={balances:[],invoices:[]};document.querySelector('#accPhotographer').innerHTML='<option value="'+id+'">Test</option>';document.querySelector('#accounting').classList.add('active');document.body.classList.add('rentalAppReady')};
 },{id,shopId});
 await page.addStyleTag({path:path.resolve('dist/web/photobridge-r1442-store-finance.css')});
 await page.addStyleTag({content:style});await page.addScriptTag({content:inline});
 await page.addScriptTag({path:path.resolve('dist/web/photobridge-r1442-store-finance.js')});
 assert.equal(await page.locator('#pb1442StoreBar').count(),0);
 await page.evaluate(()=>testLogin('equipment_rental'));
 await page.locator('#pb1442StoreBar').waitFor({state:'attached'});
 await page.locator('[data-pb842-tab=payments]').click();
 await page.locator('#pb2186Receipts tbody tr').waitFor();
 assert(await page.locator('#pb2186Payment').isVisible());
 assert(await page.locator('#pb2186Discount').isVisible());
 assert.equal(await page.locator('#pb1442NewPayment').isVisible(),false);
 await page.locator('[data-pb842-tab=ledger]').click();
 await page.locator('#accountingLedgerPhotographer').selectOption(id);
 await page.locator('#pb2186Statement .pb2186Cards').waitFor();
 assert.equal(await page.locator('.pb2186Cards>div').count(),4);
 assert(await page.locator('#pb2186Print').isVisible());
 assert.equal(await page.locator('#accountingLedgerEntries').isVisible(),false);
 for(const category of ['equipment_sale','equipment_rental_sale',''])assert(await page.evaluate(c=>pb2186.equipmentCategory({business_category:c}),category));
 await page.evaluate(()=>{data.shop.business_category='frame_chassis';document.body.classList.add('frame-transition')});
 await page.waitForFunction(()=>document.body.classList.contains('pb2186Equipment')&&pb2186.active());
 assert.equal(await page.locator('#pb2186Statement').isVisible(),true);
 assert.deepEqual(errors,[]);
 await page.close();
 }finally{await browser.close()}
});

test('equipment accounting route renders the Lab-style finance controls and entry dialogs in the full portal', async () => {
 const browser = await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium', args:['--no-sandbox']});
 try {
  const page = await browser.newPage({viewport:{width:1600,height:950}});
  const requests = [];
  const portal = fs.readFileSync('dist/api/equipment-rental-portal.html');
  const shop = {id:shopId,name:'تجهیزات',business_category:'equipment_rental_sale',sale_enabled:true,rental_enabled:true};
  const photographer = {user_id:id,name:'عکاسی آزمایشی',active:true};
  const invoiceId='33333333-3333-4333-8333-333333333333';
  const invoice={id:invoiceId,photographer_id:id,invoice_number:'42',total_amount:15000,invoice_paid_amount:2000,invoice_discount_amount:3000};
  const entry = {id,photographer_id:id,photographer_name:photographer.name,entry_date:'2026-12-04',entry_type:'payment',direction:'credit',amount:45000};
  await page.route('**/*', async route => {
   const url = new URL(route.request().url());
   if(url.hostname!=='test.photobridge.local')return route.abort();
   if(url.pathname==='/rental/accounting')return route.fulfill({contentType:'text/html; charset=utf-8',body:portal});
   // The shipped portal must open even when separately cached finance files are unavailable.
   const asset = url.pathname.match(/^\/(?:assets\/)?[\w.-]+\.(css|js|woff2)$/);
   if(asset&&!/photobridge-r(?:1442-store|2186-equipment)-finance/.test(url.pathname)){
    const file = path.join('dist/web',url.pathname);
    if(fs.existsSync(file))return route.fulfill({path:file});
   }
   if(!url.pathname.startsWith('/api/'))return route.fulfill({status:404});
   requests.push(url);
   const payloads = {
    '/api/auth/me':{user:{id},rentalShop:shop},
    '/api/rental/overview':{shop,photographers:[photographer],items:[],bookings:[],saleItems:[]},
    '/api/rental/accounting':{entries:[entry],invoices:[invoice],balances:[{...photographer,balance:45000}]},
    '/api/rental/accounting/receipts':{entries:[entry]},
    '/api/rental/accounting/ledger':{entries:[entry],openingBalance:800}
   };
   return route.fulfill({json:payloads[url.pathname]||{}});
  });
  await page.goto('https://test.photobridge.local/rental/accounting');
  const tabs = page.locator('#pb856FinanceHeaderContext');
  const bar = page.locator('#pb1442StoreBar');
  await tabs.getByRole('button',{name:'فاکتورها'}).click();
  const invoiceToolbar = bar.locator('[data-pb1442-mode="invoices"]');
  const invoicePicker = invoiceToolbar.locator('.pb892PickerShell');
  await invoicePicker.waitFor();
  const invoicePickerBox = await invoicePicker.boundingBox();
  await tabs.getByRole('button',{name:'دریافتی‌ها'}).click();
  const payments = bar.locator('[data-pb1442-mode="payments"]');
  await page.locator('#pb2186Receipts').getByText(photographer.name).waitFor();
  const photographerBox = await payments.locator('.pb892PickerShell').boundingBox();
  assert.deepEqual([photographerBox.width,photographerBox.height],[invoicePickerBox.width,invoicePickerBox.height]);
  const paymentBox = await payments.getByRole('button',{name:/ثبت دریافت/}).boundingBox();
  assert(photographerBox.x > paymentBox.x + paymentBox.width);
  const allButton = payments.getByRole('button',{name:'نمایش همه'});
  assert.equal(await allButton.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(49, 94, 251)');
  await Promise.all([
   page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/receipts')),
   payments.getByRole('button',{name:'امروز',exact:true}).click()
  ]);
  assert(requests.some(r=>r.pathname.endsWith('/receipts')&&r.searchParams.get('from')&&r.searchParams.get('from')===r.searchParams.get('to')));
  await payments.getByRole('button',{name:/ثبت دریافت/}).click();
  const dialog = page.getByRole('dialog',{name:'ثبت دریافت از عکاسی'});
  await dialog.getByLabel('فاکتور (اختیاری)').waitFor();
  assert(await dialog.getByLabel('روش دریافت').isVisible());
  assert(await dialog.getByLabel('یادداشت').isVisible());
  const closeBox = await dialog.getByRole('button',{name:'بستن'}).boundingBox();
  const headingBox = await dialog.getByRole('heading').boundingBox();
  assert(closeBox.x < headingBox.x);
  await dialog.getByRole('button',{name:'انصراف'}).click();
  await payments.locator('.pb892PickerButton').click();
  await page.getByRole('listbox').getByRole('option',{name:photographer.name}).click();
  await payments.getByRole('button',{name:/ثبت دریافت/}).click();
  const amount=dialog.getByLabel('مبلغ',{exact:true});
  await dialog.getByLabel('فاکتور (اختیاری)').selectOption(invoiceId);
  assert.equal(await amount.inputValue(),'۱۰٬۰۰۰');
  await amount.fill('۱۲٬۰۰۰');
  const [submitted] = await Promise.all([
   page.waitForRequest(r=>r.method()==='POST'&&new URL(r.url()).pathname==='/api/rental/accounting/invoice-payment'),
   dialog.getByRole('button',{name:'ثبت دریافت',exact:true}).click()
  ]);
  assert.equal(submitted.postDataJSON().photographerId,id);
  assert.equal(submitted.postDataJSON().amount,12000);
  assert.equal(submitted.postDataJSON().invoiceId,invoiceId);
  await dialog.waitFor({state:'hidden'});
  await payments.getByRole('button',{name:/ثبت تخفیف/}).click();
  const discount = page.getByRole('dialog',{name:'ثبت تخفیف حساب'});
  assert(await discount.getByLabel('شرح تخفیف').isVisible());
  assert.equal(await discount.getByLabel('روش دریافت').isVisible(),false);
  assert.equal(await discount.locator('select[name="invoice"]').count(),0);
  await discount.getByLabel('مبلغ تخفیف').fill('۵۰۰');
  const [discountRequest] = await Promise.all([
   page.waitForRequest(r=>r.method()==='POST'&&new URL(r.url()).pathname==='/api/rental/accounting/entries'),
   discount.getByRole('button',{name:'ثبت تخفیف',exact:true}).click()
  ]);
  const discountBody=discountRequest.postDataJSON();
  assert.equal(discountBody.kind,'credit');
  assert.equal(discountBody.amount,500);
  assert.equal(discountBody.photographerId,id);
  assert.equal(discountBody.invoiceId,undefined);
  assert.equal(discountBody.note,'تخفیف حساب');
  await discount.waitFor({state:'hidden'});
  await tabs.getByRole('button',{name:'حساب معین'}).click();
  const ledger = bar.locator('[data-pb1442-mode="ledger"]');
  const range=ledger.getByRole('button',{name:'نمایش بازه'});
  await range.waitFor();
  const statementPickerBox=await ledger.locator('.pb892PickerShell').boundingBox();
  assert.deepEqual([statementPickerBox.width,statementPickerBox.height],[invoicePickerBox.width,invoicePickerBox.height]);
  const fields=['از تاریخ','تا تاریخ'];
  const positions=await Promise.all([
   ...fields.map(name=>ledger.getByLabel(name,{exact:true}).boundingBox()),
   ...['نمایش بازه','امروز','نمایش همه','نمایش ماه آخر','نمایش خلاصه'].map(name=>ledger.getByRole('button',{name,exact:true}).boundingBox())
  ]);
  assert(positions.every((box,index)=>!index||box.x<positions[index-1].x));
  assert(positions.every(box=>box.height===43&&box.x>=0));
  const picker = ledger.locator('#accountingLedgerPhotographer + .pb892Picker .pb892PickerButton');
  if(await picker.isVisible()){
   await picker.click();
   await page.getByRole('listbox').getByRole('option',{name:photographer.name}).click();
  }else await ledger.locator('#accountingLedgerPhotographer').selectOption(id);
  await page.locator('#pb2186Statement .pb2186Cards').waitFor();
  assert(await ledger.getByRole('button',{name:'چاپ',exact:true}).isVisible());
  await ledger.getByRole('button',{name:'نمایش با جزئیات'}).click();
  assert(await ledger.getByRole('button',{name:'نمایش با جزئیات'}).evaluate(el=>el.classList.contains('pb2186Selected')));
 } finally {
  await browser.close();
 }
});
