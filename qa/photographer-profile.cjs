// Run after the production build. Exercise the profile reminder and header on the delivered desktop UI.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const root=path.resolve('dist/web'),html=fs.readFileSync(root+'/index.html','utf8');
 const labs=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'].map((id,i)=>({id,name:'Lab '+(i+1),active:true,connected:true}));let selected=labs[0].id;
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>{if(window.top===window)window.photoBridgeQueue={noticeCenter:true,onNoticeDetail:cb=>{window.fireDetail=cb}};sessionStorage.setItem('photobridge:push:prompt-dismissed','1')});
  await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!=='https://panel.test')return route.fulfill({status:200,body:''});if(u.pathname.startsWith('/api/')){let data={ok:true,items:[],models:[],types:[],orders:[],tabs:{ai:false,album:true,instagram:false,customers:false,calendar:false,store:true}};if(u.pathname==='/api/auth/me')data=route.request().headers()['x-photobridge-portal']==='photographer'?{user:{userId:'33333333-3333-4333-8333-333333333333',labRole:'customer',platformRole:'platform_admin',name:'Fixture',photographerName:'Fixture',mobile:'09121111111'},lab:{id:selected}}:null;if(u.pathname==='/api/customer/entry-context')data={destination:'none',connectedCount:0};if(u.pathname==='/api/photographer/navigation-tabs')data={tabs:{album:true},connectedLab:true};if(u.pathname==='/api/customer/client-galleries')data={billing:{enabled:true,unlimited:true,maxPhotos:500},galleries:[],printSizes:[],uploadAvailable:true};if(u.pathname==='/api/customer/labs')data={memberships:labs.map(x=>({...x,selected:x.id===selected})),labs:[],activeLabId:selected};if(u.pathname.endsWith('/select'))selected=u.pathname.split('/').at(-2);if(u.pathname==='/api/customer/album-config')data={settings:{enabled:true,coverCatalogEnabled:false,sizes:[{id:'44444444-4444-4444-8444-444444444444',label:'20×30',widthCm:20,heightCm:30,width_cm:20,height_cm:30,luster:1000}],covers:[],extras:[],packages:[],bindingModels:[]}};if(u.pathname==='/api/customer/home')data={lab:{id:selected,name:'Lab fixture',active:true,canOrder:true,album_enabled:true},prices:[{id:'44444444-4444-4444-8444-444444444444',label:'10×15',width_cm:10,height_cm:15,luster:1000}],status:{open:true},papers:[],orders:[],membership:{active:true},customer:{id:'33333333-3333-4333-8333-333333333333'},labOptions:labs};return route.fulfill({json:data});}const local=path.join(root,u.pathname);if(path.extname(u.pathname)&&fs.existsSync(local))return route.fulfill({path:local});return route.fulfill({body:html,contentType:'text/html'});});
  await page.goto('https://panel.test/photographer/gallery',{waitUntil:'domcontentloaded'});const account=page.locator('#pb2087AccountPicker [data-portal="photographer"]');if(await account.waitFor({timeout:4000}).then(()=>true,()=>false))await account.click();
  page.setDefaultTimeout(7500)
  try {
   const gear=page.locator('.pb2311Gear')
   await gear.waitFor()
   await page.locator("#pbR99LabChooser [data-select]").first().click()
   assert.equal(await page.locator('.pb1635SettingsNav [data-settings=location]').count(),0)
   const centers=await gear.evaluate(el=>[el,el.querySelector('svg')].map(n=>{const b=n.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}))
   assert.ok(centers[0].every((v,i)=>Math.abs(v-centers[1][i])<1))
   let loads=0
   page.on('framenavigated',f=>{if(f.url().includes('/settings/location'))loads++})
   for(const target of [page.locator('.pb2308ProfileReminder .primary'),gear]){
     await target.click()
     const frame=page.frameLocator('#pb1635SettingsPanel iframe')
     const input=frame.locator('input[name=studio_name]')
     await input.fill('آزمایش')
     await frame.locator('[name=province]').selectOption('تهران')
     await frame.locator('[name=city]').selectOption('تهران')
     await frame.locator('[name=province]').selectOption('البرز')
     assert.equal(await frame.locator('[name=city]').inputValue(),'')
     await frame.locator('[name=city]').selectOption('کرج')
     await frame.locator('.pb2314Birth>button').click()
     await frame.getByLabel('سال تولد').selectOption('1370')
     await frame.getByLabel('ماه تولد').selectOption('1')
     await frame.locator('.pb2314Days button').first().click()
     assert.match(await frame.locator('.pb2314Birth>button').innerText(),/۱۳۷۰.۰۱.۰۱/)
     await page.waitForTimeout(3000)
     assert.equal(await input.inputValue(),'آزمایش')
     await frame.locator('.pb2308ProfilePage button').first().click()
     await page.locator('#pb1635SettingsPanel').waitFor({state:'detached'})
   }
   assert.equal(loads,2)
   await page.evaluate(lab=>window.fireDetail({lab,tariff:true,changes:[{sizeLabel:'10×15',fieldLabel:'لاستر',field:'luster',oldValue:850,newValue:1000}]}),selected)
   await page.locator('.pb2314Changes').waitFor()
   assert.match(await page.locator('.pb2314Changes').innerText(),/۸۵۰/)
   assert.equal(await page.locator('td.pb2314Price').count(),1)
   await page.locator('.pb1178TariffClose').click()
   const invoice='11111111-2222-4333-8444-555555555555'
   const detail=page.waitForRequest(r=>r.url().includes('/invoices/'+invoice+'/notification-detail?_lab='+selected))
   await page.evaluate(t=>window.fireDetail(t),{lab:selected,invoice})
   await detail
   console.log('PASS',loads,errors)
  }catch(e){console.log(page.url(),errors.slice(0,4),await page.locator('body').innerText().then(s=>s.slice(0,300)),page.frames().map(f=>f.url()).slice(0,6));throw e}
 }finally{await browser.close()}
})()
