'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const read=p=>fs.readFileSync(p,'utf8');
test('R2222 actual manager UI opens photographer modal and switches finance tools without duplicate controls',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const requests=[],marketer={id:'m1',name:'بازاریاب نمونه',mobile:'09120000000',national_id:'',address:'',total:'100',paid:'30',balance:'70'};
  const data={marketers:[marketer],photographers:[{id:'p2',name:'عکاس دوم',mobile:'09120000002'}],assignments:[{marketer_id:'m1',photographer_id:'p1',name:'عکاس نمونه',mobile:'09120000001',rate:'10',handles_pickup:false}]};
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url()),path=url.pathname;
   if(path==='/lab/marketers')return route.fulfill({contentType:'text/html',body:read('dist/api/lab-marketers.html')});
   if(path==='/api/lab/marketers')return route.fulfill({json:data});
   if(path==='/api/lab/marketers/m1/statement'){requests.push(url.searchParams.toString());return route.fulfill({json:{total:'100',paid:'30',balance:'70',range_total:'100',range_paid:'30',range_net:'70',count:1,payment_count:0,lines:[{number:'1',source:'online',issued_at:'2026-12-06T10:00:00Z',photographer:'عکاس نمونه',rate:'10',invoice_total:'1000.00',commission:'100.00',items:[{description:'چاپ 20×30',quantity:3}]}],payments:[{amount:'30.00',method:'cash',paid_on:'2026-12-06T00:00:00.000Z'}]}})}
   if(path==='/lab-marketers-r2221.js')return route.fulfill({contentType:'application/javascript',body:read('dist/web/lab-marketers-r2221.js')});
   if(path==='/lab-marketers-r2220.css')return route.fulfill({contentType:'text/css',body:read('dist/web/lab-marketers-r2220.css')});
   return route.fulfill({status:404,body:''});
  });
  await page.goto('https://marketers.test/lab/marketers');
  await page.locator('#directory tr').first().waitFor();
  assert.equal(await page.locator('#directory button').count(),2);
  assert.equal(await page.locator('#assignment-panel').isVisible(),false);
  await page.locator('#directory button').filter({hasText:'عکاس‌ها'}).click();
  await page.locator('#assignment-panel[open]').waitFor();
  assert.match(await page.locator('#assignments').innerText(),/عکاس نمونه/);
  await page.locator('#assignments button').filter({hasText:'ویرایش'}).click();
  await page.locator('#assignment-dialog[open]').waitFor();
  await page.locator('#assignment-form input[name="pickup"]').check();
  await page.locator('#assignment-dialog [data-close]').click();
  await page.locator('#add-assignment').click();
  await page.locator('#assignment-dialog[open]').waitFor();
  await page.locator('#assignment-dialog [data-close]').click();
  await page.locator('#close-assignments').click();
  assert.equal(await page.locator('#assignment-panel').isVisible(),false);
  await page.locator('#marketer-nav [data-view="statement"]').click();
  await page.locator('#marketer-picker-button').click();
  await page.locator('#marketer-picker-menu button').filter({hasText:'بازاریاب نمونه'}).click();
  await page.locator('#account:not([hidden])').waitFor();
  assert.equal(await page.locator('#add-payment').isVisible(),false);
  const height=await page.locator('#show-all').evaluate(el=>el.getBoundingClientRect().height);
  assert(Math.abs(height-34)<1,'finance action height '+height);
  await page.locator('#from-date').click();
  await page.locator('.pb2222-calendar').waitFor();
  assert.equal(await page.locator('.pb2222-calendar-grid button').count()>=29,true);
  await page.locator('.pb2222-calendar-grid button').first().click();
  assert.equal(await page.locator('.pb2222-calendar').count(),0);
  await page.locator('#show-month').click();
  await page.locator('#range-totals:not([hidden])').waitFor();
  assert(requests.some(q=>q.includes('from=')&&q.includes('to=')));
  await page.locator('#show-summary').click();
  assert.equal(await page.locator('#statement-details').isVisible(),true);
  assert.equal(await page.locator('#lines tr[data-invoice-detail]').isVisible(),false);
  await page.locator('#show-details').click();
  assert.equal(await page.locator('#statement-details').isVisible(),true);
  assert.equal(await page.locator('#lines tr[data-invoice-detail]').isVisible(),true);
  assert.match(await page.locator('#lines tr[data-invoice-detail]').innerText(),/20×30/);
  assert.match(await page.locator('#lines tr[data-invoice-detail]').innerText(),/۳/);
  await page.locator('#marketer-nav [data-view="payments"]').click();
  await page.locator('#add-payment').waitFor();
  await page.locator('#account:not([hidden])').waitFor();
  assert.match(await page.locator('#payment-rows').innerText(),/۳۰/);
  assert.equal(await page.locator('#statement-tools').isVisible(),false);
  assert.equal(await page.locator('#account-selector').inputValue(),'m1');
  await page.locator('#add-payment').click();
  await page.locator('#payment-dialog[open]').waitFor();
  await page.locator('#payment-dialog [data-close]').click();
  await page.close();
 }finally{await browser.close()}
});

test('R2224 embedded third header restores the real picker after host header replacement',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const fixture=`<!doctype html><html dir="rtl"><head><link rel="stylesheet" href="/photobridge-r1372-third-header.css"><link rel="stylesheet" href="/lab-marketers-workspace-r2221.css"></head><body><div id="root"><div class="labRoleWorkspace" data-marketer-open><header class="labSingleHeader" style="height:64px"></header><nav class="pb1148SecondaryHeader" style="height:44px"></nav><main style="padding-top:60px"><div data-marketer-workspace></div></main></div></div><script src="/photobridge-r1372-third-header.js"></script><script type="module">import {mountMarketers} from '/lab-marketers-r2221.js';const response=await fetch('/lab/marketers');const doc=new DOMParser().parseFromString(await response.text(),'text/html');const panel=document.querySelector('[data-marketer-workspace]');panel.append(...doc.querySelector('main').children,...doc.querySelectorAll('dialog'));mountMarketers(panel,{embedded:true});</script></body></html>`;
  await page.route('**/*',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/lab/embedded')return route.fulfill({contentType:'text/html',body:fixture});
   if(path==='/lab/marketers')return route.fulfill({contentType:'text/html',body:read('dist/api/lab-marketers.html')});
   if(path==='/api/lab/marketers')return route.fulfill({json:{marketers:[{id:'m1',name:'بازاریاب نمونه',mobile:'09120000000',total:'100',paid:'0',balance:'100'}],photographers:[],assignments:[]}});
   if(path==='/api/lab/marketers/m1/statement')return route.fulfill({json:{total:'100',paid:'0',balance:'100',count:0,payment_count:0,lines:[],payments:[]}});
   if(path.endsWith('.js')||path.endsWith('.css'))return route.fulfill({contentType:path.endsWith('.js')?'application/javascript':'text/css',body:read('dist/web'+path)});
   return route.fulfill({status:404,body:''});
  });
  await page.goto('https://marketers.test/lab/embedded#marketers/statement');
  const picker=page.locator('.pb1372ThirdHeader #marketer-picker-button');
  await picker.waitFor();
  await picker.click();
  const option=page.locator('#marketer-picker-menu button').filter({hasText:'بازاریاب نمونه'});
  await option.click();
  await page.locator('#account:not([hidden])').waitFor();
  await page.evaluate(()=>document.querySelector('.pb1372ThirdHeader').remove());
  await picker.waitFor();
  await picker.click();
  await option.click();
  await page.evaluate(()=>{location.hash='marketers/management'});
  await page.locator('#management-view:not([hidden])').waitFor();
  await page.locator('.pb1372ThirdHeader').waitFor({state:'detached'});
  await page.evaluate(()=>{location.hash='marketers/payments'});
  await picker.waitFor();
  await picker.click();
  await option.click();
  await page.locator('#payments-view:not([hidden])').waitFor();
  assert.equal(await page.locator('#account-title,#payments-view h3').count(),0);
  assert.equal(await page.locator('#account-toolbar').count(),1);
  assert.equal(await page.locator('#add-payment').isEnabled(),true);
 }finally{await browser.close()}
});

test('R2224 Windows snapshot opens the same marketer workspace and requires confirmed online writes',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const fixture=`<!doctype html><html dir="rtl"><head><script>window.pbNativeStorage={}</script><link rel="stylesheet" href="/photobridge-r1372-third-header.css"></head><body><div id="root"><div class="labRoleWorkspace"><header class="labSingleHeader" style="height:64px"><nav class="pb1147LabNav"></nav></header><nav class="pb1148SecondaryHeader" style="height:44px"><button id="pb1137LocalIntakeButton" class="pb1137Launch">ثبت سفارش آلبوم حضوری</button></nav><main style="padding-top:60px"><div class="labRolePageScrollArea"><section id="underlying">سفارش آلبوم</section></div></main></div></div><script src="/photobridge-r1372-third-header.js"></script><script src="/lab-marketers-nav-r2221.js"></script></body></html>`;
  const writes=[];let confirmed=false;
  await page.route('**/*',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/lab/album')return route.fulfill({contentType:'text/html',body:fixture});
   if(path==='/api/lab/marketers/access')return route.fulfill({json:{enabled:true,available:true,manageable:true}});
   if(path==='/api/lab/marketers')return route.fulfill({json:{marketers:[{id:'m1',name:'بازاریاب نمونه',mobile:'09120000000',total:'100',paid:'0',balance:'100'}],photographers:[],assignments:[]}});
   if(path==='/api/lab/marketers/m1/statement')return route.fulfill({json:{total:'100',paid:'0',balance:'100',count:0,payment_count:0,lines:[],payments:[]}});
   if(path==='/api/lab/marketers/upload'){
    writes.push(route.request().postDataJSON());
    return route.fulfill({status:confirmed?201:202,json:confirmed?{nativeConfirmed:true,id:'saved'}:{ok:true,queued:true}});
   }
   if(path.endsWith('.html')||path.endsWith('.js')||path.endsWith('.css'))return route.fulfill({contentType:path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':'text/html',body:read('dist/web/lab-desktop-ui'+path)});
   return route.fulfill({status:404,body:''});
  });
  await page.goto('https://marketers.test/lab/album');
  await page.locator('.pb1147LabNav [data-lab-marketers]').click();
  await page.locator('#management-view:not([hidden]) #directory tr').first().waitFor();
  assert.equal(await page.locator('#underlying').isVisible(),false);
  assert.equal(await page.locator('#pb1137LocalIntakeButton').count(),0);
  await page.locator('#marketer-nav [data-view="payments"]').click();
  await page.locator('.pb1372ThirdHeader #marketer-picker-button').click();
  await page.locator('#marketer-picker-menu button').filter({hasText:'بازاریاب نمونه'}).click();
  await page.locator('#add-payment').click();
  await page.locator('#payment-form input[name="amount"]').fill('100');
  await page.locator('#payment-form input[name="paidOn"]').fill('2026-12-07');
  await page.locator('#payment-form button:not([data-close])').click();
  await page.locator('#payment-form .form-status').filter({hasText:'تأیید نشد'}).waitFor();
  assert.equal(await page.locator('#payment-dialog').isVisible(),true);
  assert.equal(writes.length,1);assert.equal(writes[0].path,'/m1/payments');assert.equal(writes[0].method,'POST');
  confirmed=true;
  await page.locator('#payment-form button:not([data-close])').click();
  await page.locator('#payment-dialog').waitFor({state:'hidden'});
  assert.equal(writes.length,2);assert.equal(writes[0].body.id,writes[1].body.id);
 }finally{await browser.close()}
});

test('R2226 installed mobile marketer entry, separate pickup dock and live queue clears after delivery',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const fixture='<!doctype html><html><body><div id="root"><div class="unifiedLoginPage"><form class="unifiedLoginCard"><input></form></div></div><script src="/lab-marketer-app-entry-r2226.js"></script></body></html>';
  let pending=true;
  const order={id:'order1',number:'43',photographer:'عکاس نمونه',mobile:'09120000000',status:'ready',priority:'urgent',requested_at:'2026-12-07T10:00:00Z',files:1,copies:3,items:[{size:'20x30',paper:'matte',copies:3,chassis:false}]};
  await page.route('**/*',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/lab')return route.fulfill({contentType:'text/html',body:fixture});
   if(path==='/lab/marketer')return route.fulfill({contentType:'text/html',body:read('dist/api/lab-marketer-portal.html')});
   if(path==='/api/lab/marketer-portal')return route.fulfill({json:{labName:'لابراتوار نمونه',slug:'test',profile:{name:'بازاریاب نمونه'},photographers:[]}});
   if(path==='/api/lab/marketer-portal/statement')return route.fulfill({json:{total:'0',paid:'0',balance:'0',count:0,payment_count:0,lines:[],payments:[]}});
   if(path==='/api/lab/marketer-portal/requests')return route.fulfill({json:{count:pending?1:0,requests:pending?[order]:[]}});
   if(path.endsWith('.js')||path.endsWith('.css'))return route.fulfill({contentType:path.endsWith('.js')?'application/javascript':'text/css',body:read('dist/web'+path)});
   return route.fulfill({status:404,body:''});
  });
  await page.goto('https://marketers.test/lab');
  await page.locator('[data-marketer-login-entry]').click();
  await page.locator('#pickup-count:not([hidden])').waitFor();
  assert.equal(await page.locator('#pickup-count').innerText(),'۱');
  await page.locator('#pickup-open').click();
  await page.locator('.pb2226-request-card').waitFor();
  assert.match(await page.locator('.pb2226-request-card').innerText(),/عکاس نمونه/);
  await page.locator('.pb2226-print-details summary').click();
  assert.match(await page.locator('.pb2226-print-details').innerText(),/20x30/);
  assert.equal(await page.locator('#marketer-nav').evaluate(el=>getComputedStyle(el).position),'fixed');
  pending=false;await page.locator('#pickup-refresh').click();
  await page.locator('.pb2226-empty').waitFor();
 }finally{await browser.close()}
});

test('R2228 marketer accepts the request before Lab can register physical handover',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const manager=await browser.newPage({viewport:{width:1440,height:900}});
  let accepted=null,handed=null;
  const order={id:'a1',number:'43',photographer:'عکاس نمونه',marketer_name:'بازاریاب نمونه',status:'ready',updated_at:'2026-12-07T10:00:00Z',requested_at:'2026-12-07T10:00:00Z',sms_sent:true,files:1,copies:3,items:[{size:'20x30',paper:'matte',copies:3}]};
  const state=()=>({...order,accepted_at:accepted,handover_confirmed_at:handed});
  for(const p of [page,manager]){
   p.on('dialog',d=>d.accept());
   await p.route('**/*',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/lab/marketer')return route.fulfill({contentType:'text/html',body:read('dist/api/lab-marketer-portal.html')});
    if(path==='/lab/marketers')return route.fulfill({contentType:'text/html',body:read('dist/api/lab-marketers.html')});
    if(path==='/api/lab/marketer-portal')return route.fulfill({json:{labName:'لابراتوار نمونه',slug:'test',profile:{name:'بازاریاب نمونه'},photographers:[]}});
    if(path==='/api/lab/marketers')return route.fulfill({json:{marketers:[],photographers:[],assignments:[]}});
    if(path==='/api/lab/marketer-portal/requests')return route.fulfill({json:{count:handed?0:1,unconfirmed_count:accepted?0:1,requests:handed?[]:[state()]}});
    if(path==='/api/lab/marketer-portal/requests/a1/accept'){accepted='2026-12-07T10:01:00Z';return route.fulfill({json:{accepted_at:accepted}});}
    if(path==='/api/lab/marketers/orders')return route.fulfill({json:{orders:[state()],hasMore:false}});
    if(path==='/api/lab/marketers/orders/a1/handover'){if(!accepted)return route.fulfill({status:409,json:{error:'pickup_confirmation_required'}});handed='2026-12-07T10:02:00Z';return route.fulfill({json:{accepted_at:accepted,handover_confirmed_at:handed}});}
    if(path.endsWith('.js')||path.endsWith('.css')||path.endsWith('.webmanifest'))return route.fulfill({contentType:path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':'application/manifest+json',body:read('dist/web'+path)});
    return route.fulfill({status:404,body:''});
   });
  }
  await page.goto('https://marketers.test/lab/marketer#requests');
  await page.locator('#portal-install:not([hidden])').waitFor();
  await page.locator('#portal-install-later').click();
  await page.locator('.pb2228-accept').waitFor();
  await manager.goto('https://marketers.test/lab/marketers#orders');
  await manager.locator('#order-rows [data-state="waiting"]').waitFor();
  assert.equal(await manager.getByRole('button',{name:'ثبت تحویل به بازاریاب'}).count(),0);
  await page.locator('.pb2228-accept').click();
  await page.locator('.pb2228-confirmed-copy').waitFor();
  await manager.locator('#refresh-orders').click();
  await manager.getByRole('button',{name:'ثبت تحویل به بازاریاب'}).click();
  await manager.locator('#order-rows [data-state="done"]').waitFor();
  await page.locator('#pickup-refresh').click();
  await page.locator('.pb2226-empty').waitFor();
 }finally{await browser.close()}
});
