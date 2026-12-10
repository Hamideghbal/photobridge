// Full delivered application, not a substituted React component: use the
// real mobile dock, its iframe, the lab chooser POST, and the actual plus.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const root=path.resolve('dist/web'),html=fs.readFileSync(root+'/index.html','utf8');
 const labs=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'].map((id,i)=>({id,name:'Lab '+(i+1),active:true,connected:true}));let selected=labs[0].id;
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/158.0.0.0 Mobile Safari/537.36',serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>{try{sessionStorage.setItem('photobridge:push:prompt-dismissed','1')}catch{};let last=null;window.pb2046FirstPaint=[];const observer=new MutationObserver(()=>{const toolbar=document.querySelector('.pb2044NativePhotoActions');if(!toolbar||toolbar===last)return;last=toolbar;requestAnimationFrame(()=>{const sc=document.querySelector('.photographerRolePageScrollArea');if(toolbar.isConnected&&sc)window.pb2046FirstPaint.push(sc.getBoundingClientRect().top)})});observer.observe(document,{childList:true,subtree:true});});
  await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!=='https://panel.test')return route.fulfill({status:200,body:''});if(u.pathname.startsWith('/api/')){let data={ok:true,items:[],models:[],types:[],orders:[],tabs:{ai:false,album:true,instagram:false,customers:false,calendar:false,store:true}};if(u.pathname==='/api/auth/me')data=route.request().headers()['x-photobridge-portal']==='photographer'?{user:{userId:'33333333-3333-4333-8333-333333333333',labRole:'customer',platformRole:'platform_admin',name:'Fixture',photographerName:'Fixture',mobile:'09121111111'},lab:{id:selected}}:null;if(u.pathname==='/api/customer/entry-context')data={destination:'none',connectedCount:0};if(u.pathname==='/api/photographer/navigation-tabs')data={tabs:{album:true},connectedLab:true};if(u.pathname==='/api/customer/client-galleries')data={billing:{enabled:true,unlimited:true,maxPhotos:500},galleries:[],printSizes:[],uploadAvailable:true};if(u.pathname==='/api/customer/labs')data={memberships:labs.map(x=>({...x,selected:x.id===selected})),labs:[],activeLabId:selected};if(u.pathname.endsWith('/select'))selected=u.pathname.split('/').at(-2);if(u.pathname==='/api/customer/album-config')data={settings:{enabled:true,coverCatalogEnabled:false,sizes:[{id:'44444444-4444-4444-8444-444444444444',label:'20×30',widthCm:20,heightCm:30,width_cm:20,height_cm:30,luster:1000}],covers:[],extras:[],packages:[],bindingModels:[]}};if(u.pathname==='/api/customer/home')data={lab:{id:selected,name:'Lab fixture',active:true,canOrder:true,album_enabled:true},prices:[{id:'44444444-4444-4444-8444-444444444444',label:'10×15',width_cm:10,height_cm:15,luster:1000}],status:{open:true},papers:[],orders:[],membership:{active:true},customer:{id:'33333333-3333-4333-8333-333333333333'},labOptions:labs};return route.fulfill({json:data});}const local=path.join(root,u.pathname);if(path.extname(u.pathname)&&fs.existsSync(local))return route.fulfill({path:local});return route.fulfill({body:html,contentType:'text/html'});});
  await page.goto('https://panel.test/photographer/orders/flow?workspace=print&pbEntryDone=print',{waitUntil:'domcontentloaded'});const account=page.locator('#pb2087AccountPicker [data-portal="photographer"]');if(await account.waitFor({timeout:4000}).then(()=>true,()=>false))await account.click();const dock=page.locator('#root .photographerBottomAppNav');await dock.getByRole('button',{name:'گالری',exact:true}).click({timeout:15000});await page.locator('.clientGalleryWorkspace').waitFor({timeout:15000});
  for(const lab of labs){
   await dock.locator('button[aria-label="چاپ"]').click();const frame=page.frameLocator('#pb1106PrintPanel iframe');
   await frame.locator('[data-select="'+lab.id+'"]').click();
   const prompt=frame.locator('#pbPushEnableV728 .pbPushClose');if(await prompt.isVisible())await prompt.click();if(lab===labs[0]){
    const tabs=frame.locator('#pbF37Tabs');
    for(let i=0;i<2;i++){
      await tabs.locator('[data-f37-source="print:album"]').click();
      await frame.locator('.photographerAlbumListFlush').waitFor({state:'visible'});
      assert.equal(await frame.locator('main.photographerMain .productFooter').count(),0,'no native album footer');
      await tabs.locator('[data-f37-source="print:print"]').click();
      await frame.locator('.photographerPrintPhotoTab.active').waitFor({state:'attached'});
    }
   }
   await frame.locator('#pb765-add').click();
   const send=frame.locator('.pb2044NativeSend'),product=frame.locator('.pb2044NativeProduct');await send.waitFor();await product.waitFor();
   assert.equal(selected,lab.id);assert.equal(await frame.locator('#pb2255Brand').isVisible(),false,'brand hidden only in composer');assert.equal(await send.count(),1);assert.equal(await product.count(),1);assert.equal(await frame.locator('#pbF37PrintComposerActions .pbF37Send').isVisible(),false);
   const sample=await send.evaluate(async b=>{const a=document.querySelector('.photographerRolePageScrollArea'),p=document.querySelector('.pb2044NativeProduct');const measure=()=>{const r=b.getBoundingClientRect(),s=a.getBoundingClientRect(),t=p.getBoundingClientRect();return {send:[r.x,r.y,r.width,r.height],area:[s.x,s.y,s.width,s.height],product:[t.x,t.y,t.width,t.height],radius:getComputedStyle(b).borderRadius,bottom:innerHeight-r.bottom,embedded:document.documentElement.dataset.pb1106Embedded}};const values=[];for(let i=0;i<10;i++){await new Promise(r=>setTimeout(r,100));values.push(measure())}return values;});
   const last=sample.at(-1);assert.equal(last.radius,'50%');assert.equal(last.send[2],last.send[3]);assert.equal(last.embedded,'1');assert(last.bottom>=0&&last.bottom<35,'no extra dock gap');assert(Math.abs((last.product[1]+last.product[3]/2)-(last.send[1]+last.send[3]/2)-13)<=2,'embedded bottom options are inside the blue band');assert.deepEqual(sample,Array(sample.length).fill(last),'content geometry remains stable after entry');
   assert.deepEqual(await frame.locator('body').evaluate(()=>window.pb2046FirstPaint),[185],'first painted frame uses the compact composer header');
   await frame.locator('.pb2044NativeChoose').click();
   const picker=frame.locator('.uploadChoiceOverlay>.uploadChoiceModal');await picker.waitFor({state:'visible'});
   const bounds=await picker.evaluate(m=>{const r=m.getBoundingClientRect(),h=m.querySelector('.uploadChoiceHead').getBoundingClientRect(),g=m.querySelector('.uploadChoiceGrid');const b=g.getBoundingClientRect();return {top:r.top,bottom:r.bottom,view:innerHeight,head:h.top,gridBottom:b.bottom,above:Number(getComputedStyle(m.parentElement).zIndex)>2147481493,hit:m.contains(document.elementFromPoint(h.left+h.width/2,h.top+h.height/2)),scroll:getComputedStyle(g).overflowY}});
   assert(bounds.top>=0&&bounds.bottom<=bounds.view+1&&bounds.head>=bounds.top&&bounds.gridBottom<=bounds.bottom+1&&bounds.above&&bounds.hit&&bounds.scroll==='auto','size picker fits above the fixed chrome and scrolls options');
   await picker.locator('.uploadChoiceHead button').click();
   if(lab===labs.at(-1)){
    await frame.locator('body').evaluate(()=>{const u=new URL(location.href);u.pathname='/photographer/album/new';u.searchParams.set('workspace','print');location.href=u.href});
    const album=frame.locator('.albumConfigurator');await album.waitFor({state:'visible',timeout:15000});
    const form=await album.evaluate(a=>{const sc=a.closest('.photographerRolePageScrollArea'),r=a.getBoundingClientRect(),s=sc.getBoundingClientRect();sc.scrollTop=0;const cards=[...a.querySelectorAll(':scope>.albumConfigBlock')].map(e=>({h:e.getBoundingClientRect().height,display:getComputedStyle(e).display}));const first=a.querySelector(':scope>.albumConfigBlock');const f=first.getBoundingClientRect(),x=Math.max(f.left+5,Math.min(f.right-5,s.left+s.width/2)),y=Math.max(f.top+5,s.top+5);const hit=y<Math.min(f.bottom,s.bottom)&&first.contains(document.elementFromPoint(x,y));sc.scrollTop=sc.scrollHeight;const reached=sc.scrollTop>0||sc.scrollHeight<=sc.clientHeight;sc.scrollTop=0;return {height:r.height,scrollHeight:sc.scrollHeight,viewport:s.height,cards,hit,reached,scroll:getComputedStyle(sc).overflowY}});
    assert(form.height>0&&form.viewport>100&&form.cards.length>=3&&form.cards.slice(0,3).every(c=>c.h>0&&c.display!=='none')&&form.scroll==='auto'&&form.hit&&form.reached,'real album configuration sections have measurable visible content');
    await frame.locator('#pbF37PrintComposerActions>.pbF37Send').waitFor({state:'visible'});
    assert.equal((await frame.locator('#pbF37PrintComposerActions>.pbF37Send').textContent()).trim(),'ارسال');
    const discard=frame.locator('body>.pb2266AlbumDiscard');await discard.waitFor({state:'visible'});
    const pos=await discard.evaluate(b=>{const r=b.getBoundingClientRect();return {left:r.left,top:r.top,height:r.height}});assert.deepEqual(pos,{left:9,top:96,height:31});
    page.once('dialog',d=>d.dismiss());await discard.click();assert(await album.isVisible(),'cancel confirmation keeps album');

    const frames=await album.evaluate(async a=>{const sc=a.closest('.photographerRolePageScrollArea');const values=[];for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,80));const r=sc.getBoundingClientRect(),c=a.getBoundingClientRect();values.push([r.top,r.bottom,c.top,c.height,getComputedStyle(sc).opacity,sc.scrollTop])}return values});assert.deepEqual(frames,Array(frames.length).fill(frames[0]),'album content and viewport do not flicker');
   }

   await dock.locator('button[aria-label="گالری"]').click();await page.locator('#pb1106PrintPanel').waitFor({state:'hidden'});
  }
  assert(!errors.some(e=>e.includes('main?.querySelector')),errors.join('\n'));
  console.log('PASS R2046 real Gallery → Print iframe → lab selection → plus → native Send, twice; stable content and correct bottom clearance.');
  await context.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
