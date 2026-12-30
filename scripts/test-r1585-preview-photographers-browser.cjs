const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{setup}=require('./r1567-browser-fixture.cjs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox'],ignoreDefaultArgs:['--disable-dev-shm-usage']});try{
for(const native of [false,true]){
 const page=await browser.newPage({viewport:{width:native?1280:1920,height:950}})
 const fixture=await setup(page,{native})
 await page.route('**/api/lab/proformas**',r=>r.fulfill({json:{quotes:[]}}))
 await page.goto('http://localhost:49020/lab/finance/invoices')
 const open=page.locator('.pb2392Open')
 try{
 await open.click({timeout:15000})
 await page.locator('dialog.pb2392[open]').getByText('＋ پیش‌فاکتور جدید',{exact:true}).waitFor({timeout:5000})
 assert.ok(await page.locator('.pb1176ManualOpen').isVisible())
 console.log('PASS proforma toolbar',native)
 }catch(err){console.log('toolbar diagnostic',page.url(),fixture.errors.slice(-3),await page.locator('body').innerText().then(s=>s.slice(0,250)));throw err}
 await page.close()
}
for(const native of [false,true]){
 const page=await browser.newPage({viewport:{width:1440,height:950}})
 await setup(page,{native})
 const metrics=[]
 for(const route of ['invoices','payments','statement']){
  await page.goto('http://localhost:49020/lab/finance/'+route)
  const controls=page.locator('.financeWorkspace .pb2060Common :is(.pb2051PickerFrame,.persianDateTrigger)')
  await controls.first().waitFor({timeout:10000})
  const boxes=await controls.evaluateAll(nodes=>nodes.map(el=>{const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height].map(Math.round)}))
  console.log('R2395',native,route,JSON.stringify(boxes))
  assert.equal(boxes.length,3)
  assert.equal(await controls.first().evaluate(el=>getComputedStyle(el).borderTopWidth),'1px')
  metrics.push(boxes)
 }
 assert.deepEqual(metrics[1],metrics[0]);assert.deepEqual(metrics[2],metrics[0])
 await page.close()
}
for(const native of [false,true]){
 const page=await browser.newPage({viewport:{width:1440,height:940}})
 const fixture=await setup(page,{native})
 const invoice={id:'11111111-1111-4111-8111-111111111111',order_id:'22222222-2222-4222-8222-222222222222',customer_name:'آزمایش',issued_at:new Date().toISOString(),number:531,order_number:732,total:50000,items:[{title:'چاپ',quantity:1,unitPrice:50000,lineTotal:50000}]}
 await page.route('**/api/lab/invoices**',r=>r.fulfill({json:{invoices:[invoice]}}))
 await page.route('**/api/lab/orders/'+invoice.order_id+'*',r=>r.fulfill({json:{order:{id:invoice.order_id,number:732,status:'ready'},files:[{id:'p1',original_name:'proof.jpg',size_label:'10×15',print_copies:2},{id:'p2',original_name:'second.jpg',size_label:'20×30'}]}}))
 page.setDefaultTimeout(10000)
 await page.goto('http://localhost:49020/lab/finance/invoices')
 const actions=page.locator('.invoiceRow .invoiceActionMini'),view=actions.getByText('مشاهده',{exact:true}),files=actions.getByText('فایل‌ها',{exact:true})
 try{
 await page.locator('.invoiceRow .miniCorrectionBtn').click()
 const summary=page.locator('.pb2398Summary')
 await summary.locator('tbody tr').waitFor()
 assert.match(await summary.innerText(),/چاپ/)
 assert.equal(await summary.locator('tbody td').count(),4)
 await page.keyboard.press('Escape')
 await summary.waitFor({state:'detached'})
 await view.hover()
 await page.locator('.pb2396Preview .invoicePaper').waitFor()
 const paper=await page.locator('.pb2396Preview .invoicePaper').boundingBox()
 console.log('R2397 paper',paper)
 assert.ok(paper.width>680&&paper.height<680)
 await files.hover()
 await page.locator('.pb2396Preview').getByText('proof.jpg').waitFor()
 assert.deepEqual(await page.locator('.pb2396Preview .pb1139GroupHead b').allTextContents(),['10×15','20×30'])
 await page.mouse.move(5,5)
 await page.locator('.pb2396Preview').waitFor({state:'detached'})
 await view.click()
 await page.locator('.globalInvoicePreviewLayer').waitFor()
 await page.keyboard.press('Escape')
 await page.locator('.globalInvoicePreviewLayer').waitFor({state:'detached'})
 await files.click()
 await page.locator('.invoiceOrderFilesModal').waitFor()
 await page.locator('.invoiceOrderFilesModal .pb1139GroupHead').first().waitFor()
 assert.equal(await page.locator('.invoiceOrderFilesModal .pb1139GroupHead').count(),2)
 await page.route('**/api/lab/finance/summary**',r=>r.fulfill({json:{summary:{},customers:[{id:'c1',name:'آتلیه آزمایشی'}]}}))
 await page.route('**/api/lab/finance/customer-statement**',r=>r.fulfill({json:{customer:{id:'c1',name:'آتلیه آزمایشی'},opening:0,closing:50000,rows:[{id:'row1',txn_date:invoice.issued_at,reference_type:'invoice',reference_id:invoice.id,invoice_number:531,debit:50000,credit:0,balance:50000,description:'فاکتور تست'},{id:'row2',txn_date:invoice.issued_at,reference_type:'payment',reference_id:'p1',debit:0,credit:1,balance:49999,description:'پرداخت تست'}]}}))
 await page.goto('http://localhost:49020/lab/finance/statement')
 if(native)await page.locator('.pb2051PickerFrame select').first().selectOption('c1')
 else{
 await page.locator('.pb2051PickerFrame input').first().click()
 await page.getByText('آتلیه آزمایشی',{exact:true}).filter({visible:true}).first().click()
 }
 await page.locator('tr.pb2398Row').hover()
 await page.locator('.pb2396Preview .invoicePaper').waitFor()
 await page.getByText('پرداخت تست',{exact:true}).hover()
 await page.locator('.pb2396Preview').waitFor({state:'detached'})
 assert.equal(await page.locator('.customerDiscountSettings').count(),0)
 console.log('PASS R2398',native)
 console.log('PASS R2396 previews',native)
 }catch(err){console.log('hover diagnostic',fixture.errors.slice(-3),await page.locator('body').innerText().then(s=>s.slice(0,480)));throw err}
 await page.close()
}
{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const fixture=await setup(page,{native:true})
 let offline=true
 await page.route('**/api/lab/marketers/access**',route=>route.fulfill({status:offline?503:200,json:offline?{error:'offline'}:{enabled:false,manageable:true,available:false}}))
 await page.route('**/desktop/backups',route=>route.fulfill({contentType:'text/html',body:'backup page'}))
 page.setDefaultTimeout(10000)
 try{
 await page.goto('http://localhost:49020/lab/settings')
 const tools=page.locator('.pb2399NativeTools')
 await tools.locator('.pb2399Backup a').waitFor()
 const retry=tools.getByText(/تلاش دوباره/)
 await retry.waitFor()
 offline=false
 await retry.click()
 const toggle=tools.locator('input[type=checkbox]')
 await toggle.waitFor({state:'attached'})
 assert.equal(await toggle.count(),1)
 assert.equal(await toggle.isEnabled(),true)
 assert.equal(await toggle.isChecked(),false)
 assert.ok(await tools.getByText('بازاریاب',{exact:true}).isVisible())
 const tabs=page.locator('.labRoleWorkspace .pb1148SecondaryHeader')
 const backup=tabs.getByText('پشتیبان‌گیری',{exact:true})
 const marketer=tabs.getByText('بازاریاب',{exact:true})
 await backup.waitFor()
 await marketer.waitFor()
 await tabs.getByText('ساعت کاری',{exact:true}).click()
 await page.waitForURL('**/lab/settings/hours')
 await marketer.click()
 await page.waitForURL('**/lab/settings')
 await tools.getByText('بازاریاب',{exact:true}).waitFor()
 await backup.click()
 await page.waitForURL('**/desktop/backups')
 console.log('PASS R2399 Windows backup route and marketer retry')
 }catch(err){console.log('R2399 diagnostic',fixture.errors.slice(-3),page.url(),(await page.locator('body').innerText()).slice(0,440));throw err}
 await page.close()
}
const p=await browser.newPage();await p.goto('about:blank');await p.addScriptTag({content:fs.readFileSync('scripts/r1584-price-increase.js.txt','utf8')});await p.evaluate(()=>{window.rows=Array.from({length:102},(_,i)=>({id:String(i),label:'size '+i,luster:1000,chassis_stock:7}));pb1584OpenPriceIncrease({title:'test',getRows:()=>rows,groups:[{label:'چاپ',fields:['luster']}],onApply:r=>window.applied=r})});const d=p.locator('dialog');await d.getByRole('checkbox').check();await d.getByLabel('درصد افزایش',{exact:true}).fill('10');await d.getByRole('button',{name:'پیش‌نمایش قیمت‌ها'}).click();const edit=d.getByRole('textbox',{name:'قیمت جدید size 0 / چاپ',exact:true}),apply=d.getByRole('button',{name:'انتقال قیمت‌ها به جدول'});await edit.fill('999');assert(await apply.isDisabled());await edit.fill('1085');await edit.press('Enter');assert.equal(await edit.inputValue(),'۱٬۰۸۵');await d.getByRole('button',{name:'صفحهٔ بعد'}).click();await d.getByRole('textbox',{name:'قیمت جدید size 100 / چاپ',exact:true}).fill('1125');await d.getByRole('button',{name:'صفحهٔ قبل'}).click();assert.equal(await edit.inputValue(),'۱٬۰۸۵');await apply.click();assert.deepEqual(await p.evaluate(()=>[applied[0].luster,applied[100].luster,applied[0].chassis_stock,rows[0].luster]),[1085,1125,7,1000]);await p.close();console.log('PASS manual preview edits, invalid floor, Enter, pagination, immutable draft');
for(const native of [false,true]){const page=await browser.newPage({viewport:{width:native?1000:1440,height:1000}}),fixture=await setup(page,{native}),customers=[{id:'c1',name:'عکاسی نمونه',mobile:'09120000001',active:true,location_lat:35.7,location_lng:51.4,finance_discount_percent:12.5,finance_discount_enabled:true,finance_discount_configured:true,finance_discount_every_invoices:5},{id:'c2',name:'عکاسی دوم',mobile:'09120000002',active:false,registrationPending:true,location_lat:null,location_lng:null,finance_discount_percent:10,finance_discount_enabled:false,finance_discount_configured:true},{id:'c3',name:'عکاسی سوم',active:true}];await page.route('**/api/lab/**',route=>route.fulfill({json:new URL(route.request().url()).pathname==='/api/lab/write-access'?{allowed:true,activeUntil:'2030-01-01T00:00:00Z',serverNow:new Date().toISOString()}:{lab:{id:'10000000-0000-4000-8000-000000000001',name:'لابراتوار تست',active:true},customers,prices:[],sizes:[],printSizes:[],albums:[],papers:[],status:{},walletBalance:0,notifications:[],orders:[],invoices:[],payments:[],expenses:[],transactions:[],hours:[],days:[],items:[],rows:[],settings:{},features:{paidSubscription:true},orderStats:{},summary:{},openingBalance:0}}));await page.goto('http://localhost:49020/lab/settings/customers/photographers');const table=page.locator('.pb1585PhotographersTable');await table.waitFor({timeout:6000});await page.waitForTimeout(800);assert.equal(await table.locator('thead th').count(),6);await table.locator('tbody tr').first().waitFor({timeout:6000});assert.equal(await table.locator('tbody tr').count(),3);assert.equal(await table.getByRole('button',{name:'نقشه',exact:true}).count(),3);assert.equal(await table.getByText('ارسال مجدد دعوتنامه',{exact:true}).count(),0);assert((await table.innerText()).includes('۱۲٫۵٪'));assert((await table.innerText()).includes('هر ۵ فاکتور'));assert((await table.innerText()).includes('پیش‌ثبت‌نام'));assert((await table.innerText()).includes('هنوز دریافت نشده'));const aligned=await table.evaluate(t=>{const headers=[...t.tHead.rows[0].cells].map(c=>c.getBoundingClientRect());return [...t.tBodies[0].rows].every(r=>[...r.cells].every((c,i)=>{const b=c.getBoundingClientRect();return Math.abs(b.x-headers[i].x)<1&&Math.abs(b.width-headers[i].width)<1}))});assert(aligned,'headers must align with every cell');if(native)assert(await page.locator('.pb1585PhotographerScroll').evaluate(n=>n.scrollWidth>n.clientWidth));await page.screenshot({path:'/tmp/PhotoBridge-photographers-r1585-'+(native?'native':'web')+'.png'});await table.locator('[data-customer-id=c1]').getByRole('button',{name:'نقشه',exact:true}).click();await page.locator('.pb1438MapDialog').waitFor();assert.equal(await page.locator('.pb1438MapDialog').getByRole('button',{name:'کپی مختصات'}).count(),1);assert.deepEqual(fixture.errors,[]);console.log('PASS '+(native?'native narrow':'web')+' photographer table, alignment, map, discounts and actions');await page.close();}
{
let p=await browser.newPage();p.on('pageerror',console.log);await p.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<body dir="rtl">'+fs.readFileSync('scripts/r2382-layout.txt')+'</body>'}));await p.goto('http://localhost/lab/finance')
await p.addScriptTag({content:fs.readFileSync('scripts/r2392-quotes.txt','utf8')})
await p.evaluate(()=>{window.calls=[];let quotes=[];window.Me=async(url,opt)=>{calls.push(url);if(opt.method==='DELETE'){const deleted=quotes[0].id;quotes=[];return {deleted}}if(!opt.body)return {quotes};let q=JSON.parse(opt.body);let quote={...q,lab_name:"لابراتوار تست",total_toman:q.items[0].price*q.items[0].qty,customer_name:q.customer,valid_days:q.days,created_at:Date.now(),valid_until:Date.now()+86400000};quotes.push(quote);return {quote}};pb2392Quotes([])})
p.setDefaultTimeout(10000);let click=s=>p.getByText(s,{exact:true}).click();await click('＋ پیش‌فاکتور جدید')
for(let [i,v] of ['آزمایش','۷','چاپ','۳','۵۰٬۰۰۰','توضیح'].entries())await p.locator('input').nth(i).fill(v)
assert.equal(await p.locator('input').nth(4).inputValue(),'50٬000')
await click('ثبت پیش‌فاکتور');await click('بازگشت به فهرست');await click('مشاهده');
assert.match(await p.locator('dialog').innerText(),/آزمایش/);
assert.match(await p.locator('dialog').innerText(),/۱۵۰٬۰۰۰/);
const preview=p.frameLocator('dialog iframe')
assert.equal(await preview.locator('h1').innerText(),'لابراتوار تست')
assert.match(await preview.locator('tbody').innerText(),/۵۰٬۰۰۰/)
await p.evaluate(()=>{document.querySelector('dialog iframe').contentWindow.print=()=>window.printed=true})
await click('چاپ پیش‌فاکتور')
assert.ok(await p.evaluate(()=>window.printed))
await click('حذف پیش‌فاکتور');await click('انصراف');await click('حذف پیش‌فاکتور');await click('تأیید حذف')
await p.getByText('پیش‌فاکتوری در این صفحه نیست.').waitFor()
assert.ok(await p.evaluate(()=>calls.every(url=>url.startsWith('/api/lab/proformas'))))
await p.close();
console.log('PASS isolated Persian quote create, list, detail')
const win=await browser.newPage()
await win.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main class="labRoleWorkspace"><nav class="pb1148SecondaryHeader"><button data-pb1173-index="0">تعرفه چاپ و صحافی</button><button data-pb1173-index="1">تعرفه مشتری آزاد</button></nav></main>'}))
win.on('pageerror',err=>console.log('guide runtime error',err.message));await win.goto('http://localhost/lab/settings/prices')
await win.evaluate(()=>{window.pbNativeStorage={};window.pb2392LabGuides=async()=>({guides:[{src:'/api/public-download/test',category:'راهنمای لابراتوار · مالی و تعرفه‌ها',title:'آموزش'}]})})
await win.addScriptTag({path:'dist/web/lab-desktop-ui/photobridge-workflow-guides-v572.js'})
await win.locator('button[data-pb2179-guide="lab-tariffs"]').waitFor({timeout:8000}).catch(async err=>{console.log('guide state',await win.evaluate(()=>[document.body.innerText.slice(0,200),document.documentElement.dataset.pbGuideReadyKinds,typeof window.pb2392LabGuides]));throw err})
assert.equal(await win.locator('button[data-pb2179-guide]').count(),1)
await win.evaluate(()=>{window.pb2392LabGuides=async()=>({guides:[]});window.dispatchEvent(new Event('pb2392-guides-ready'))})
await win.locator('button[data-pb2179-guide]').waitFor({state:'detached',timeout:8000})
await win.evaluate(()=>{
 history.pushState(null,'','/lab/finance/invoices')
 document.querySelector('main').innerHTML='<button>پیش‌فاکتور</button><button>حذف</button><button>چاپ</button>'
 window.pb2392LabGuides=async()=>({guides:[{src:'/api/public-download/test',category:'دکمه لابراتوار · finance · پیش فاکتور',title:'تست'},{src:'/api/public-download/test',category:'دکمه لابراتوار · orders · حذف'},{src:'',category:'دکمه لابراتوار · * · چاپ'}]})
 window.dispatchEvent(new Event('pb2392-guides-ready'))
})
await win.locator('main>button:first-child + .pb2395Help').waitFor({timeout:8000})
assert.equal(await win.locator('[data-pb2179-guide]').count(),1)
await win.close()
console.log('PASS native tariff guide present only for available video')
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
