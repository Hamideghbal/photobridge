'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

test('R2185 actual public print page centers both headers and delivers the styled edit button',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  for(const width of [360,390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
   try{
    await page.route('**/*',async route=>{
     const u=new URL(route.request().url());
     if(u.pathname==='/api/public/walkin/lab')return route.fulfill({json:{lab:{name:'قصر عکس فردیس'},branding:{name:'قصر عکس فردیس',logo:''},prices:[],addonCatalog:{},showPrices:true,albumEnabled:true,...(u.searchParams.get('album')==='1'?{album:{enabled:true,coverCatalogEnabled:true,sizes:[{id:'a',printSizeId:'print',label:'۲۰×۳۰',bindingPrice:20,luster:50,minSpreads:1,maxSpreads:10}],covers:[{id:'cover',sizeId:'a',materialName:'چرم',modelName:'استاندارد',price:100,colors:[{id:'color',colorValue:'#112233',name:'آبی',price:100}]}],packages:[],extras:[],printTariffCatalog:{albumPricingMode:'separate',types:[{id:'album_binding_price',kind:'binding',name:'صحافی آلبوم'}],rates:{}}}}:{})}});
     if(u.pathname.startsWith('/api/'))return route.fulfill({json:{}});
     if(u.hostname!=='public-print.test')return route.abort();
     const root=path.resolve('dist/web');
     const file=path.resolve(root,path.extname(u.pathname)?u.pathname.slice(1):'index.html');
     if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404});
     return route.fulfill({path:file});
    });
    await page.goto('https://public-print.test/walkin/lab?returnTo=%2Fprices');
    const header=page.locator('.pb2184WalkinHead');
    async function checkHeader(){
     await header.waitFor({state:'visible'});
     const geometry=await header.evaluate(el=>{
      const title=el.querySelector('h1'),name=el.querySelector('small'),close=el.querySelector('.pb2184WalkinClose');
      const r=n=>n.getBoundingClientRect();
      return {titleAlign:getComputedStyle(title).textAlign,nameAlign:getComputedStyle(name).textAlign,titleCenter:r(title).left+r(title).width/2,nameCenter:r(name).left+r(name).width/2,closeRight:r(close).right,titleLeft:r(title).left,closeWidth:r(close).width,overflow:document.documentElement.scrollWidth>innerWidth};
     });
     assert.equal(geometry.titleAlign,'center');
     assert.equal(geometry.nameAlign,'center');
     assert(Math.abs(geometry.titleCenter-geometry.nameCenter)<1);
     assert(geometry.closeRight<=geometry.titleLeft+1);
     assert(geometry.closeWidth>=44);
     assert.equal(geometry.overflow,false);
     assert.equal(await header.locator('a').getAttribute('href'),'/prices');
    }
    await checkHeader();
    // R2241: both public entry links land on the same service selector.
    const services=page.locator('.pb2241Service');
    if(fs.readFileSync('dist/web/index.html','utf8').includes('walkinAlbum=r2241')){
     await services.first().waitFor({state:'visible'});
     assert.equal(await services.count(),2);
     assert.match(await services.nth(0).innerText(),/چاپ عکس/);
     assert.match(await services.nth(1).innerText(),/چاپ آلبوم/);
     await services.nth(1).click();
     const size=page.getByRole('combobox',{name:/^سایز آلبوم/});
     await size.waitFor({state:'visible'});
     await size.selectOption('a');
     assert.equal(await page.getByRole('combobox',{name:/^نوع کاغذ/}).inputValue(),'luster');
     assert.equal(await page.getByRole('combobox',{name:/^مدل جلد/}).inputValue(),'cover');
     assert.equal(await page.getByRole('combobox',{name:/^رنگ جلد/}).locator('option').first().textContent(),'آبی');
     assert.equal(await page.getByRole('button',{name:'ثبت و ارسال آلبوم',exact:true}).isDisabled(),true);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
     await page.getByRole('button',{name:'بازگشت به انتخاب نوع سفارش',exact:true}).click();
     await services.nth(0).click();
     await checkHeader();
    }
    await page.locator('.walkinContactGrid input').nth(0).fill('آزمایش');
    await page.locator('.walkinContactGrid input').nth(1).fill('09121234567');
    await page.getByRole('button',{name:'ادامه و انتخاب عکس‌ها'}).click();
    const edit=page.getByRole('button',{name:'ویرایش نام و موبایل'});
    await edit.waitFor({state:'visible'});
    await checkHeader();
    const style=await edit.evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,border:s.borderTopStyle,radius:parseFloat(s.borderRadius),height:el.getBoundingClientRect().height,display:s.display}});
    assert.equal(style.background,'rgb(238, 243, 255)');
    assert.equal(style.border,'solid');
    assert(style.radius>=10&&style.height>=44);
    // Flex items are blockified by CSS; Chromium computes inline-flex as flex.
    assert(['flex','inline-flex'].includes(style.display));
    await edit.click();
    assert.equal(await page.locator('.walkinContactGrid input').nth(0).inputValue(),'آزمایش');
    assert.equal(await page.locator('.walkinContactGrid input').nth(1).inputValue(),'09121234567');
    await checkHeader();
   }finally{await page.close()}
  }
 }finally{await browser.close()}
});
