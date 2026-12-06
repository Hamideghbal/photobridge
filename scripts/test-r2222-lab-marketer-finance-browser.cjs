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
   if(path==='/api/lab/marketers/m1/statement'){requests.push(url.searchParams.toString());return route.fulfill({json:{total:'100',paid:'30',balance:'70',range_total:'100',range_paid:'30',range_net:'70',count:1,payment_count:0,lines:[{number:'1',source:'online',issued_at:'2026-12-06T10:00:00Z',photographer:'عکاس نمونه',rate:'10',invoice_total:'1000',commission:'100'}],payments:[]}})}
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
  await page.locator('#add-assignment').click();
  await page.locator('#assignment-dialog[open]').waitFor();
  await page.locator('#assignment-dialog [data-close]').click();
  await page.locator('#close-assignments').click();
  assert.equal(await page.locator('#assignment-panel').isVisible(),false);
  await page.locator('#marketer-nav [data-view="statement"]').click();
  await page.locator('#account-selector').selectOption('m1');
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
  assert.equal(await page.locator('#statement-details').isVisible(),false);
  await page.locator('#show-details').click();
  assert.equal(await page.locator('#statement-details').isVisible(),true);
  await page.locator('#marketer-nav [data-view="payments"]').click();
  await page.locator('#add-payment').waitFor();
  assert.equal(await page.locator('#statement-tools').isVisible(),false);
  assert.equal(await page.locator('#account-selector').inputValue(),'m1');
  await page.locator('#add-payment').click();
  await page.locator('#payment-dialog[open]').waitFor();
  await page.locator('#payment-dialog [data-close]').click();
  await page.close();
 }finally{await browser.close()}
});
