// Run separately against the built rental portal with Playwright installed.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');

test('An earlier registration is discoverable under its original model and its current QR card',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const shop={id:'shop',name:'Test',active:true,activation_status:'approved',rental_enabled:true,sale_enabled:true,business_category:'equipment_rental_sale'};
  const items=Array.from({length:42},(_,i)=>({id:'i'+i,category:'lens',brand:'Sony',title:i===41?'FE 50mm F1.4 GM':'lens '+i,stock_total:1,active:true,daily_price:5}));
  const assets=[{item_id:'i41',id:'asset',system_code:'10000001',active:true}];
  const overview={shop,items,assets,bookings:[],photographers:[],plans:[],renewals:[],saleItems:[],collaborationRequests:[],saleOrders:[],shortages:[],returnShortages:[],stats:{},subscription:{active:true},catalog:{products:[],categories:[],brands:[]}};
  const row={registered_title:'FE 35mm F1.4 GM',model:items[41].title,brand:'Sony',category:'lens',asset_codes:['10000001'],item_id:'i41',added_qty:1,stock_total:1};
  const calls=[];
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/rental/equipment')return r.fulfill({contentType:'text/html',body:fs.readFileSync('dist/api/equipment-rental-portal.html','utf8')});
   if(u.pathname==='/api/rental/inventory-registration-trace'){
    const q=u.searchParams.get('q');
    calls.push([r.request().method(),q]);
    return r.fulfill({json:{rows:['35mm','35','10000001'].includes(q)?[row]:[]}});
   }
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:({
    '/api/auth/me':{user:{id:'manager',name:'Manager'},rentalShop:shop},
    '/api/rental/overview':overview,'/api/rental/assets':{assets}
   })[u.pathname]||{}});
   const file=path.join('dist/web',u.pathname.slice(1));
   return fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file}):r.fulfill({status:404,body:''});
  });
  await page.goto('https://rental.test/rental/equipment');
  const input=page.locator('#pb2276RentalSearch'),result=page.locator('#pb2278RegistrationResult');
  const print=page.locator('#pb2194AllAssetLabels');
  await input.waitFor();
  for(const width of [320,390,820,920,1366]){
   await page.setViewportSize({width,height:768});
   for(const value of ['','۳۵']){
    await input.fill(value);
    if(!value)await input.blur();
    const [a,b]=await Promise.all([input.boundingBox(),print.boundingBox()]);
    assert.ok(a.width>80&&a.x+a.width<=width&&b.x>=0);
    const bar=await page.locator('#pb2194AssetToolbar').boundingBox();
    assert.ok(Math.abs(a.y-b.y)<3&&a.x>=b.x+b.width,'search and print stay on one row at '+width);
    assert.ok(bar.x+bar.width-a.x-a.width<=10&&b.x-bar.x<=10,'search stays right and print stays left at '+width);
    if(width>900){
     const actions=await page.locator('.pb2278SearchActions').boundingBox();
     assert.ok(Math.abs(actions.y-a.y)<3&&Math.abs(actions.x+actions.width-a.x)<=10);
    }
   }
  }
  await input.fill('۳۵ میلی‌متری');
  await result.waitFor();
  assert.match(await result.innerText(),/35mm.*50mm/);
  assert.equal(await page.locator('#itemsList article:visible').count(),0);
  await result.locator('button').click();
  await page.locator('dialog').getByText('نمایش کارت فعلی در فهرست').click();
  const card=page.locator('#itemsList .pb2278Saved');
  await page.waitForFunction(()=>{const r=document.querySelector('#itemsList .pb2278Saved')?.getBoundingClientRect();return r&&r.top>0&&r.bottom<=innerHeight});
  assert.match(await card.innerText(),/50mm/);
  assert.equal(await input.inputValue(),'');
  await input.fill('۳۵');
  await result.waitFor();
  assert.match(await result.innerText(),/تفاوت دارد/);
  await input.fill('۱۰۰۰۰۰۰۱');
  await result.waitFor();
  assert.equal(await page.locator('#itemsList article:visible').count(),1);
  await page.locator('#itemsList article:visible [data-pbr85-assets]').click();
  await page.locator('[data-unit-trace]').click();
  await page.locator('dialog').getByText(/تفاوت دارد/).waitFor();
  assert.deepEqual(calls.at(-1),['GET','10000001']);
  assert.ok(calls.every(([method])=>method==='GET'));
  await page.locator('dialog').getByText('بستن').click();
  await page.locator('.pbR1084AssetLabels [data-close]').click();
  await page.evaluate(async()=>{
   const saved={itemId:'i41',newAssetCodes:['10000001'],submittedModel:'FE 35mm F1.4 GM',merged:true,newStockTotal:1};
   const verified=await pb2274RefreshSavedRental(saved);
   pbR99ShowNewAssetCodes({...saved,inventoryListWarning:!verified},saved.submittedModel);
  });
  assert.equal(await page.locator('.pbR99CodesActions [data-print]').isDisabled(),true);
 }finally{await browser.close()}
});
