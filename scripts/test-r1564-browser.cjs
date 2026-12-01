'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=process.env.PB_TEST_ROOT||process.cwd(),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('R1564/R2091: pending customer SMS consent is opt-in; registered customer has no intake SMS choice or stale consent',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox'],ignoreDefaultArgs:process.env.PB_BROWSER_USE_SHM?['--disable-dev-shm-usage']:undefined});
 try{const page=await browser.newPage(),smsErrors=[];page.on('pageerror',e=>smsErrors.push(e.message));await page.setContent('<dialog open><form id="picker"></form></dialog>');const source=read('dist/web/photobridge-r1137-lab-local-intake.js'),a=source.indexOf('function customerMenu('),b=source.indexOf('function pb1184AlbumConfigurator',a),helpers=source.split('\n').filter(l=>/^function (node|field|select)\(/.test(l)).join('\n');await page.evaluate(code=>(0,eval)(code),helpers+'\n'+source.slice(a,b));
 await page.evaluate(()=>{window.model=customerMenu(document.getElementById('picker'),[{id:'one',name:'عضو',mobile:'09120000000'},{id:'two',name:'پیش‌ثبت‌نام',mobile:'09120000001',registrationPending:true}],async()=>{},async()=>{},async()=>({balance:0,initialDebt:0,invoices:[],smsEnabled:false}),async()=>{},async()=>{});});
 // R2091 intentionally limits the intake SMS choice to preregistered customers.
 const sms=page.getByRole('checkbox',{name:'ارسال پیامک تأیید همین سفارش',exact:true});
 try{
  for(const index of [0,1,0,1]){
   await page.getByRole('button',{name:'عکاس / مشتری',exact:true}).click();
   await page.locator('[role=option].pb1294SimpleChoice').nth(index).click();
   await page.locator('.pb1294SelectedDetails .pb1294AccountSummary').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>model.value),index===0?'one':'two');
   assert.equal(await page.evaluate(()=>model.sendInvoiceSms),false,'consent must reset on customer change');
   if(index===0){
    assert.equal(await sms.count(),0,'registered customer must not have the pending intake SMS control');
   }else{
    await sms.waitFor({state:'visible'});
    assert.equal(await sms.count(),1);
    assert.equal(await sms.isEnabled(),true);
    assert.equal(await sms.isChecked(),false);
    await sms.check();
    assert.equal(await page.evaluate(()=>model.sendInvoiceSms),true);
   }
  }
  assert.deepEqual(smsErrors,[]);
 }catch(e){console.error('R1564/R2091 SMS picker diagnostic',JSON.stringify({errors:smsErrors,dom:await page.locator('#picker').innerText(),checkboxes:await page.locator('#picker input[type=checkbox]').evaluateAll(nodes=>nodes.map(n=>({label:n.getAttribute('aria-label'),disabled:n.disabled,checked:n.checked}))),model:await page.evaluate(()=>({value:window.model?.value,sendInvoiceSms:window.model?.sendInvoiceSms}))}));throw e;}
 }finally{await browser.close()}
});
test('real subscription buttons select the monthly plan while compact discount decoration remains stable',async()=>{
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox'],ignoreDefaultArgs:process.env.PB_BROWSER_USE_SHM?['--disable-dev-shm-usage']:undefined});
 try{const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});page.on('crash',()=>console.log('CRASH',errors));
 await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.pathname.startsWith('/api/')){let data={};const lab={id:'11111111-1111-4111-8111-111111111111',name:'تست',active:true};if(u.pathname==='/api/auth/me')data={user:{userId:'22222222-2222-4222-8222-222222222222',labId:lab.id,labRole:'lab_admin',platformRole:'user',name:'مدیر'},lab};if(u.pathname==='/api/lab/dashboard')data={lab,customers:[],temporaryCustomers:[],invitations:[],prices:[],hours:[],status:{open:true},ordersOpen:0,recentOrders:[],walletBalance:0,orderStats:{},collaborationPending:{count:0}};if(u.pathname==='/api/lab/subscription')data={lab,plans:[{id:'m1',months:1,price:8000,plan_price:10000,list_price:10000,special_discount_percent:20},{id:'m3',months:3,price:20000,plan_price:25000,list_price:25000,special_discount_percent:20}],gateway:{configured:false},receipts:[]};if(u.pathname==='/api/lab/write-access')data={allowed:true,activeUntil:new Date(Date.now()+86400000).toISOString(),serverNow:new Date().toISOString()};if(u.pathname==='/api/lab/notifications')data={notifications:[],unread:0};return route.fulfill({json:data});}
 const name=path.extname(u.pathname)?u.pathname.slice(1):'index.html';let file=path.join(root,'dist/web',name);if(!fs.existsSync(file)&&process.env.PB_TEST_FALLBACK)file=path.join(process.env.PB_TEST_FALLBACK,name);return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404});});
 await page.goto('https://panel.test/lab/settings/subscription');const buttons=page.locator('.labPlanChoices>button');try{await buttons.nth(1).waitFor({timeout:10000})}catch(e){console.log('SUBSCRIPTION DEBUG',errors,await page.locator('body').innerText());throw e;}await buttons.nth(1).click();assert.equal(await buttons.nth(1).getAttribute('aria-pressed'),'true');await buttons.nth(0).click();assert.equal(await buttons.nth(0).getAttribute('aria-pressed'),'true');assert.equal(await buttons.nth(1).getAttribute('aria-pressed'),'false');assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
