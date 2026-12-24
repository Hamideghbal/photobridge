const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const file='assets/index-UIRefine-v655-r84.js',root=path.resolve('dist/web');
const base=process.env.PB2361_BASE_FIXTURE==='1';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pb2361-'));
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAkCAIAAAAPei2NAAAAH0lEQVR4nGP8z0AaYCJR/aiGUQ2jGkY1jGoY1TBAGgDbegFHhR39dQAAAABJRU5ErkJggg==','base64');
const make=(name)=>{const dest=path.join(temp,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,png);return dest};
const normal=make('ordinary.png');make('folder-a/one.png');make('folder-a/nested/two.png');fs.writeFileSync(path.join(temp,'folder-a/readme.txt'),'ignore');
(async()=>{
 let source=fs.readFileSync(process.env.PB2361_BUNDLE||path.join(root,file),'utf8');
 const a=source.indexOf('function ej('),b=source.indexOf('function vh(',a);let part=source.slice(a,b);
 // Only the local baseline fixture lacks the production recovery hooks.
 if(base)part=part.replace('const pb2361FolderInput=','const PB1854context=x.useRef("fixture"),PB1854snapshot=null,PB1854ready=true;const pb2361FolderInput=');
 const marker='return s?Le?';assert(part.includes(marker));
 part=part.replace(marker,'window.__print={choose:_e,rows:T,ready:PB1854ready};'+marker);
 source=source.slice(0,a)+part+source.slice(b);
 const entry=/Tx\.createRoot\(document\.getElementById\("root"\)\)\.render\(e\.jsx\(PB605RenderBoundary,\{children:[^;]+?\}\)\);/;
 assert(entry.test(source));
 source=source.replace(entry,`Tx.createRoot(document.getElementById("root")).render(e.jsx(ej,{d:{lab:{id:"11111111-1111-4111-8111-111111111111",name:"لابراتوار"},prices:[{id:"s1",label:"10×15",width_cm:10,height_cm:15,luster:1000,chassis:500},{id:"s2",label:"20×30",width_cm:20,height_cm:30,luster:2000,chassis:800}],papers:[],status:{open:true}},onDone:()=>{},visible:true}));`);
 const browser=await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/'+file)return route.fulfill({body:source,contentType:'text/javascript'});
   if(url.pathname==='/api/auth/me')return route.fulfill({json:{user:{userId:'33333333-3333-4333-8333-333333333333',labRole:'customer'}}});
   if(url.pathname.startsWith('/api/'))return route.fulfill({json:{ok:true,items:[],orders:[]}});
   return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>.simplePrintPhotoGrid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}.simplePrintThumb img{width:60px;height:60px}</style><div id="root"></div><script type="module" src="/'+file+'"></script>'});
  });
  await page.goto('https://panel.test/photographer/upload');await page.waitForFunction(()=>window.__print?.ready);
  await page.evaluate(()=>__print.choose('s1'));
  await page.addStyleTag({content:'input[type=file][hidden]{display:block!important;min-height:320px!important}'+fs.readFileSync('scripts/r1602-photographer-orders.css','utf8')});
  const picker=page.locator('input[type=file][multiple]:not([webkitdirectory])').first();
  await picker.setInputFiles(normal);await page.waitForFunction(()=>__print.rows[0]?.files.length===1);
  assert.equal(await page.locator('.pb2375InternalPicker input[type=file]').count(),2);
  assert.equal(await picker.isVisible(),false);
  const group=page.locator('.simplePrintSizeCard').first(),button=group.locator('.simplePrintPhotoAddCard').first();
  const [dialog]=await Promise.all([page.waitForEvent('filechooser'),button.click()]);
  assert.equal(await dialog.element().getAttribute('webkitdirectory'),null);
  await dialog.setFiles([path.join(temp,'folder-a/one.png'),path.join(temp,'folder-a/nested/two.png')]);await page.waitForFunction(()=>__print.rows[0].files.length===3);
  make('folder-other/other-size.png');make('folder-other/skip.png');
  await page.locator('.simplePrintPilotPrimaryAdd').first().click();
  assert.equal(await page.locator('.pb2366Choice').count(),0);
  const [secondDialog]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.uploadChoiceGrid button').nth(1).click()]);
  assert.equal(await secondDialog.element().getAttribute('webkitdirectory'),null);
  await secondDialog.setFiles(path.join(temp,'folder-other/other-size.png'));await page.waitForFunction(()=>__print.rows[1]?.files.length===1);
  await group.locator('.pb2361FolderZone').evaluate((node,raw)=>{
   const bytes=new Uint8Array(raw),makePhoto=name=>new File([bytes],name,{type:'image/png',lastModified:1234}),
    file=(name,fullPath)=>({isFile:true,fullPath,file:resolve=>resolve(makePhoto(name))}),
    dir=entries=>({isDirectory:true,createReader(){let done=false;return{readEntries:resolve=>{resolve(done?[]:entries);done=true}}}});
   const transfer={types:['Files'],items:[{kind:'file',webkitGetAsEntry:()=>dir([file('same.png','/folder-b/same.png')])},{kind:'file',webkitGetAsEntry:()=>dir([file('same.png','/folder-c/same.png')])}]};
   const event=new Event('drop',{bubbles:true,cancelable:true});Object.defineProperty(event,'dataTransfer',{value:transfer});node.dispatchEvent(event);
  },[...png]);
  await page.waitForFunction(()=>__print.rows[0].files.length===5);
  const rows=await page.evaluate(()=>__print.rows.map(row=>({size:row.sizeId,files:row.files.map(f=>f.relativePath),chassis:row.chassis,overrides:row.files.map(f=>f.chassisOverride)})));
  assert.deepEqual(rows[1].files,['other-size.png']);assert(rows[0].files.includes('two.png'));assert(rows[0].files.includes('folder-b/same.png'));assert(rows[0].files.includes('folder-c/same.png'));assert(rows[0].files.includes('ordinary.png'));
  // The actual current cards expose individual and whole-size chassis controls,
  // not a drag-selection model. Exercise a drag across two cards without clicking.
  const cards=group.locator('.simplePrintPhotoCard');assert.equal(await cards.count(),5);
  const preview=cards.first().locator('.simplePrintThumb img').first();
  assert.deepEqual(await preview.evaluate(async img=>{await img.decode();return [getComputedStyle(img).objectFit,img.naturalWidth,img.naturalHeight]}),['contain',16,36]);
  // A contain declaration alone does not stop an intrinsic grid track from
  // expanding a portrait outside the visible button.
  await page.addStyleTag({content:'.simplePrintThumb{display:grid;place-items:center;overflow:hidden;height:116px;width:144px}.simplePrintThumb img{min-height:320px}'});
  assert(await preview.evaluate(img=>{
   const box=img.parentElement.getBoundingClientRect(),r=img.getBoundingClientRect();
   return r.height>50&&r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.left>=box.left-1&&r.right<=box.right+1;
  }));
  await cards.first().scrollIntoViewIfNeeded();
  const before=await cards.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-selected')));
  const one=await cards.nth(0).boundingBox(),two=await cards.nth(1).boundingBox();
  await page.mouse.move(one.x+2,one.y+2);await page.mouse.down();await page.mouse.move(two.x+2,two.y+2,{steps:10});await page.mouse.up();
  assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-selected'))),before);
  const chassis=group.locator('.simplePrintCardAddons label').filter({hasText:'شاسی'}).locator('input');
  if(await chassis.count()&&await chassis.isEnabled()){
   await chassis.check();
   await page.waitForFunction(()=>__print.rows[0].chassis===true);
   assert.equal(await cards.locator('.simplePrintPhotoAddonOverrides label').filter({hasText:'شاسی'}).locator('input:checked').count(),5);
  }
  await page.setViewportSize({width:390,height:810});
  await page.evaluate(()=>{const original=window.matchMedia.bind(window);window.matchMedia=q=>q==='(pointer:coarse)'?{matches:true}:original(q)});
  const [gallery]=await Promise.all([page.waitForEvent('filechooser'),button.click()]);
  assert.equal(await gallery.element().getAttribute('webkitdirectory'),null);
  await gallery.setFiles(make('from-gallery.png'));
  await page.waitForFunction(()=>__print.rows[0].files.length===6);
  assert.equal(await page.locator('.pb2367Browser').count(),0);
  // Exercise the same file-input handoff as Windows with the local Chromium driver.
  await page.exposeFunction('testWindowsSelection',async token=>{
   await page.locator('[data-pb-print-target="'+token+'"]').setInputFiles([path.join(temp,'folder-a/one.png'),path.join(temp,'folder-a/nested/two.png')]);
   return ['folder-a/one.png','folder-a/nested/two.png'];
  });
  await page.evaluate(()=>{window.photoBridgeQueue={pickPrintItems:window.testWindowsSelection}});
  await button.click();
  await page.waitForFunction(()=>__print.rows[0].files.length===8);
  assert.deepEqual(await page.evaluate(()=>__print.rows[0].files.slice(-2).map(f=>f.relativePath)),['folder-a/one.png','folder-a/nested/two.png']);
  assert.deepEqual(errors,[]);
  console.log('R2361 Chromium: direct desktop/mobile selection + Windows handoff + multiple dropped roots append to same size; other size untouched; existing cards do not drag-select.');
  const {patchPage}=await import('./enable-r2344-photographer-shell.mjs');
  const nativeCSS=patchPage('<html><head></head><body></body></html>').split('<style id="pb2344NativePrepaint">')[1].split('</style>')[0];
  const check=await context.newPage();
  await check.setContent('<html class="pb2344Native pb2376Child pb1126Embedded pb1310GalleryHome"><head></head><body><div id="root"><header id="photographerRoleHeaderV710">old</header><main class="photographerMain pbFixedRoleHeader"><div class="photographerRolePageScrollArea" style="height:250px"><div class="clientGalleryWorkspace" style="height:2600px"></div></div></main></div><div id="pbR99LabChooser"><main class="pbR99LabWrap" style="min-height:2500px"></main></div></body></html>');
  await check.addStyleTag({content:nativeCSS+'\n'+fs.readFileSync('dist/web/photobridge-r1310-layout.css','utf8')});
  assert.equal(await check.locator('#photographerRoleHeaderV710').isVisible(),false);
  for(const selector of ['#pbR99LabChooser','.photographerRolePageScrollArea']){
   const node=check.locator(selector);
   assert(await node.evaluate(el=>{
    el.scrollTop=el.scrollHeight;
    return getComputedStyle(el).overflowY==='auto'&&getComputedStyle(el,'::-webkit-scrollbar').display!=='none'&&el.scrollTop>0&&Math.abs(el.scrollHeight-el.clientHeight-el.scrollTop)<2;
   }),selector);
   if(selector.startsWith('#'))await node.evaluate(el=>el.remove());
  }
  await context.close();
 }finally{await browser.close()}
})().finally(()=>fs.rmSync(temp,{recursive:true,force:true})).catch(error=>{console.error(error);process.exitCode=1});
