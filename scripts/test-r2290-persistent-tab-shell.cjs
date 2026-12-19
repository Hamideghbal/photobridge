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
   'customer/client-galleries':{billing:{enabled:true,unlimited:true},galleries:[],printSizes:[],uploadAvailable:true},
   'customer/equipment-rental/shops':{shops:[{id:'demo',name:'فروشگاه آزمایشی'}]}
  }))await p.route('**/api/'+path+'**',r=>r.fulfill({json}));
  await p.route('**/equipment-rental/book?**',r=>r.fulfill({path:process.cwd()+'/dist/api/equipment-rental-book.html'}));
  await p.addInitScript(()=>{
    if(window!==top)return;
    // Returning photographer: the one-time Windows introduction was acknowledged in a prior session.
    localStorage.setItem('pb:photographer:windows-intro:portal:r2336:U','1');
    window.pb2292Fades=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(...args){
      if(this.matches('.pb2291Copy'))window.pb2292Fades.push({key:this.parentElement.pbRequestedKey,from:args[0][0].opacity,to:args[0][1].opacity});
      return animate.apply(this,args);
    };
  });
  const tab=k=>p.locator('#pb1126DesktopHeader [data-pb1126-kind='+k+']');
  const panel=k=>p.locator('.pb1126ContentPanel[data-panel='+k+']');
  const guide=k=>panel(k).frameLocator('iframe').locator(({print:'.pbR99LabIntro',gallery:'.clientGalleryIntro',store:'.pbR96StoreChooserHead'})[k]).first();
  const cache=k=>'pb2290-shell:'+k+':'+(k==='print'?'chooser':'main');
  async function settled(k){
   await p.waitForFunction(key=>{const c=document.getElementById('pb2291Guide');return c?.pbDisplayedKey===key&&c.pbResolved&&c.pbFade?.playState!=='running'&&Number(getComputedStyle(c.firstElementChild).opacity)===1},k);
  }
  async function ready(k){
   await tab(k).waitFor();
   await guide(k).waitFor({state:'visible'});
   await panel(k).locator('.pb1126Loading').waitFor({state:'hidden'});
   await settled(k);
   await p.waitForFunction(key=>{const s=JSON.parse(sessionStorage.getItem(key)||'null');return s&&s.boxes.length>s.split},cache(k));
  }
  await p.goto('https://panel.test/photographer/gallery?pbDesktopPanel=gallery',{waitUntil:'domcontentloaded'});
  const account=p.locator('#pb2087AccountPicker [data-portal=photographer]');
  if(await account.isVisible())await account.click();
  await ready('gallery');
  await p.locator('#pb2291Guide').waitFor({state:'visible'});
  await p.evaluate(()=>{
    const card=document.getElementById('pb2291Guide');
    const rect=card.getBoundingClientRect();
    const expected=[rect.x,rect.y,rect.width,rect.height];
    const gradient=getComputedStyle(card).backgroundImage;
    window.pb2291Errors=[];window.pb2291Monitor=true;
    function inspect(){
      if(!window.pb2291Monitor)return;
      const current=document.getElementById('pb2291Guide'),r=current?.getBoundingClientRect();
      if(current!==card||current.hidden||getComputedStyle(current).display==='none'||getComputedStyle(current).opacity!=='1'||
        [r.x,r.y,r.width,r.height].some((v,i)=>Math.abs(v-expected[i])>.5)||getComputedStyle(current).backgroundImage!==gradient)
        window.pb2291Errors.push('guide background changed');
      requestAnimationFrame(inspect);
    }
    requestAnimationFrame(inspect);
  });
  async function switchOnce(k){
    await p.evaluate(()=>window.pb2292Fades=[]);
    await tab(k).click();await ready(k);
    const original=await p.locator('#pb2291Guide .pb2291Copy').innerText();
    // Simulate a late data hydration / mutation from the active native guide.
    // The displayed shared copy must not restart its fade.
    await guide(k).evaluate(el=>{
      const detail=el.querySelector('.pb1159IntroPreview,p');
      if(detail){const text=detail.textContent;detail.textContent=text+' / late hydration';setTimeout(()=>{detail.textContent=text;},80);}
    });
    await p.waitForTimeout(420);
    assert.equal(await p.locator('#pb2291Guide .pb2291Copy').innerText(),original,'late hydration must not replace active guide copy');
    const fades=await p.evaluate(()=>window.pb2292Fades);
    assert.equal(fades.length,2,'one fade-out/in pair per switch to '+k);
    assert.deepEqual(fades.map(f=>f.to),[0,1]);
  }
  for(const k of ['print','gallery','store','print','gallery','store','print'])await switchOnce(k);
  await p.evaluate(()=>window.pb2291Monitor=false);
  assert.deepEqual(await p.evaluate(()=>window.pb2291Errors),[],'one fixed blue guide across all switches');
  assert(await p.evaluate(()=>!!sessionStorage.getItem('pb2290-shell:gallery:main')));
  for(const k of ['gallery','store','print','gallery']){
   await switchOnce(k);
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
   }finally{release();}
   try{
    await p.locator('#pb2285Paint').waitFor({state:'detached'});
    await ready(k);
    assert.deepEqual(await p.evaluate(()=>window.pb2292Fades),[],'no text fade replay on initial reload handoff');
   }catch(error){
    console.error(await p.evaluate(key=>{const panel=document.querySelector('.pb1126ContentPanel[data-panel='+key+']');return {url:location.href,cover:!!document.getElementById('pb2285Paint'),phase:panel?.pb2289Phase,loading:panel?.querySelector('.pb1126Loading')?.textContent,frame:panel?.querySelector('iframe')?.src,active:document.querySelector('#pb1126DesktopHeader [aria-current=page]')?.dataset.pb1126Kind}},k));
    throw error;
   }finally{await p.unroute('**/photobridge-r1126-desktop-navigation.js*',hold);}
  }
  assert.deepEqual(errors,[]);
  console.log('PASS per-tab shell cache, immediate repeated reload, print and gallery guide preservation');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
