const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const {setup}=require('./r1567-browser-fixture.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
  p.setDefaultTimeout(25000);
  const {errors}=await setup(p,{native:false});
  const lab={id:'10000000-0000-4000-8000-000000000001',name:'لابراتوار تست',connected:true};
  for(const [path,json] of Object.entries({
   'auth/me':{user:{userId:'U',labRole:'customer',platformRole:'user',photographerName:'عکاس',labId:lab.id},lab},
   'photographer/navigation-tabs':{tabs:{},connectedLab:true},
   'customer/labs':{labs:[lab],memberships:[lab]},
   'customer/client-galleries':{billing:{enabled:true,unlimited:true},galleries:[],printSizes:[],uploadAvailable:true}
  }))await p.route('**/api/'+path+'**',r=>r.fulfill({json}));
  const tab=k=>p.locator('#pb1126DesktopHeader [data-pb1126-kind='+k+']');
  const panel=k=>p.locator('.pb1126ContentPanel[data-panel='+k+']');
  const guide=k=>panel(k).frameLocator('iframe').locator(k==='print'?'.pbR99LabIntro':'.clientGalleryIntro').first();
  const cache=k=>'pb2290-shell:'+k+':'+(k==='print'?'chooser':'main');
  async function ready(k){
   await tab(k).waitFor();
   await guide(k).waitFor({state:'visible'});
   await panel(k).locator('.pb1126Loading').waitFor({state:'hidden'});
   await p.waitForFunction(key=>{const s=JSON.parse(sessionStorage.getItem(key)||'null');return s&&s.boxes.length>s.split},cache(k));
  }
  await p.goto('https://panel.test/photographer/gallery?pbDesktopPanel=gallery',{waitUntil:'domcontentloaded'});
  const account=p.locator('#pb2087AccountPicker [data-portal=photographer]');
  if(await account.isVisible())await account.click();
  await ready('gallery');
  await tab('print').click();await ready('print');
  assert(await p.evaluate(()=>!!sessionStorage.getItem('pb2290-shell:gallery:main')));
  for(const k of ['gallery','print','gallery']){
   await tab(k).click();await ready(k);
   let release;
   const gate=new Promise(r=>release=r);
   const hold=async r=>{await gate;try{await r.fallback()}catch{}};
   await p.route('**/photobridge-r1126-desktop-navigation.js*',hold);
   try{
    await p.reload({waitUntil:'commit'});
    for(let i=0;i<2;i++){
     const cover=p.locator('#pb2285Paint');
     await cover.waitFor({state:'visible'});
     assert(await cover.locator('[data-header]').isVisible(),'header survives reload '+k);
     assert(await cover.locator('[data-guide]').isVisible(),'blue guide survives reload '+k);
     assert.equal(await cover.getAttribute('data-panel'),k);
     if(i===0)await p.reload({waitUntil:'commit'});
    }
   }finally{release();await p.unroute('**/photobridge-r1126-desktop-navigation.js*',hold);}
   await p.locator('#pb2285Paint').waitFor({state:'detached'});
   await ready(k);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS per-tab shell cache, immediate repeated reload, print and gallery guide preservation');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
