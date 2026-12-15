// Run after the production build. Exercise the profile reminder and header on the delivered desktop UI.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const root=path.resolve('dist/web'),html=fs.readFileSync(root+'/index.html','utf8');
 const labs=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'].map((id,i)=>({id,name:'Lab '+(i+1),active:true,connected:true}));let selected=labs[0].id;
 const http=require('node:http')
 const srv=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost')
  if(u.pathname.startsWith('/api/')){
    let data={ok:true,items:[],models:[],types:[],orders:[],tabs:{ai:false,album:true,instagram:false,customers:false,calendar:false,store:true}};if(u.pathname==='/api/auth/me')data=req.headers['x-photobridge-portal']==='photographer'?{user:{userId:'33333333-3333-4333-8333-333333333333',labRole:'customer',platformRole:'platform_admin',name:'Fixture',photographerName:'Fixture',mobile:'09121111111'},lab:{id:selected}}:null;if(u.pathname==='/api/customer/entry-context')data={destination:'none',connectedCount:0};if(u.pathname==='/api/photographer/navigation-tabs')data={tabs:{album:true},connectedLab:true};if(u.pathname==='/api/customer/client-galleries')data={billing:{enabled:true,unlimited:true,maxPhotos:500},galleries:[{id:'33333333-3333-4333-8333-333333333333',title:'Saved Gallery',media_count:1,customer_name:'Test',status:'active'}],printSizes:[],uploadAvailable:true};if(u.pathname==='/api/customer/labs')data={memberships:labs.map(x=>({...x,selected:x.id===selected})),labs:[],activeLabId:selected};if(u.pathname.endsWith('/select'))selected=u.pathname.split('/').at(-2);if(u.pathname==='/api/customer/album-config')data={settings:{enabled:true,coverCatalogEnabled:false,sizes:[{id:'44444444-4444-4444-8444-444444444444',label:'20×30',widthCm:20,heightCm:30,width_cm:20,height_cm:30,luster:1000}],covers:[],extras:[],packages:[],bindingModels:[]}};if(u.pathname==='/api/customer/home')data={lab:{id:selected,name:'Lab fixture',active:true,canOrder:true,album_enabled:true},prices:[{id:'44444444-4444-4444-8444-444444444444',label:'10×15',width_cm:10,height_cm:15,luster:1000}],status:{open:true},papers:[],orders:[],membership:{active:true},customer:{id:'33333333-3333-4333-8333-333333333333'},labOptions:labs};
    const lab=u.searchParams.get('_lab')||selected
    res.setHeader('X-PhotoBridge-Lab',lab)
    if(['/api/customer/archive','/api/customer/invoices','/api/customer/finance/summary'].includes(u.pathname)){
      data={sourceLab:lab,copy:u.searchParams.get('_offlineCopy')}
    }
    res.setHeader('content-type','application/json');return res.end(JSON.stringify(data))
  }
  const f=path.join(root,u.pathname)
  if(path.extname(f)&&fs.existsSync(f)){res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.woff2':'font/woff2'})[path.extname(f)]||'image/png');return res.end(fs.readFileSync(f))}
  res.setHeader('content-type','text/html');res.end(html)
 })
 await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve))
 const base='http://127.0.0.1:'+srv.address().port
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 const {Queue}=require(path.resolve('apps/photographer-desktop/queue.cjs'))
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'offline-test-'))
 const vault={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()}
 const sample=await require('sharp')({create:{width:1200,height:1800,channels:3,background:'#d7e4ee'}}).jpeg().toBuffer()
 let transfers=0,submits=0,committed=0
 const transport=job=>({
   async put(url,body){assert.deepEqual(body,sample);transfers++},
   async api(route,data){
    assert.equal(job.lab,labs[0].id)
    if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading'}}
    if(route==='/uploads/recovery-presign')return {fileId:data.clientFileId,fresh:true,uploadUrl:'test'}
    if(route==='/uploads/complete')return {ok:true}
    if(route.endsWith('/submit')){submits++;return {order:{id:job.id,status:'sent'}}}
    throw Error(route)
   }
 })
 const queue=new Queue(dir,vault,transport)
 try{
 const context=await browser.newContext({viewport:{width:1440,height:900}})
 await context.exposeFunction('enqueueTest',async(action,...args)=>{
   if(action==='add')args[3]=Uint8Array.from(args[3])
   const result=await queue[action](...args)
   if(action==='commit')committed++
   return result
 })
 await context.addInitScript(()=>{
   if(window.top!==window)return
   const q=window.photoBridgeQueue={noticeCenter:true,offlineKey:async()=>btoa('a'.repeat(32))}
   for(const name of ['hasCommitted','begin','add','commit'])q[name]=(...args)=>{
    if(name==='add')args[3]=Array.from(args[3])
    return window.enqueueTest(name,...args)
   }
 })
 const page=await context.newPage()
 page.setDefaultTimeout(15000)
 const copied=page.waitForResponse(r=>r.url().includes('/api/customer/finance/payments?_lab='+labs[0].id),{timeout:50000})
 await page.goto(base+'/photographer',{waitUntil:'domcontentloaded',timeout:30000})
 await page.locator('#pbR99LabChooser [data-select]').first().click()
 await page.waitForTimeout(1800)
 const gallery=async()=>{
  await page.locator('[data-pb1126-kind=gallery]').first().click()
  await page.frameLocator('[data-panel="gallery"] iframe').getByText('Saved Gallery',{exact:true}).first().waitFor()
 }
 await gallery()
 await page.evaluate('navigator.serviceWorker.ready')
 await copied
 await context.setOffline(true)
 await page.goto(base+'/photographer',{waitUntil:'domcontentloaded',timeout:20000})
 await page.waitForTimeout(3000)
 await page.evaluate(()=>window.originalHeader=document.querySelector('#pb1126DesktopHeader'))
 await page.locator('[data-pb1126-kind=print]').first().click()
 const loader=page.locator('#pb2313PrintLoad')
 await loader.locator('svg').first().waitFor({state:'visible',timeout:1500})
 assert.ok(await page.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.id==='pb2313PrintLoad'))
 await loader.waitFor({state:'detached',timeout:5000})
 assert.ok(await page.evaluate(()=>window.originalHeader?.isConnected&&window.originalHeader===document.querySelector('#pb1126DesktopHeader')))
 await page.locator('#pb1126DesktopHeader [data-pb1126-kind=print][aria-current=page]').waitFor()
 await page.locator('#pbR99LabChooser [data-select]').first().click()
 await page.waitForTimeout(1400)
 for(const path of ['archive','finance/summary','invoices']){
  const saved=await page.evaluate(path=>fetch('/api/customer/'+path).then(r=>r.json()),path)
  assert.equal(saved.sourceLab,labs[0].id)
  if(path==='invoices')assert.equal(saved.copy,'1')
 }
 await page.getByText('چاپ عکس جدید',{exact:false}).first().click()
 await page.locator('.simplePrintPilotPrimaryAdd:visible').first().click()
 const file=page.waitForEvent('filechooser')
 await page.locator('.uploadChoiceGrid>button').first().click()
 await (await file).setFiles({name:'sample.jpg',mimeType:'image/jpeg',buffer:sample})
 async function checkPhoto(){
   await page.locator('.simplePrintPhotoCard').first().waitFor()
   await page.waitForTimeout(1100)
   const text=await page.locator('body').innerText()
   assert.match(text,/sample.jpg/)
   assert.doesNotMatch(text,/وضعیت این ارسال در صفحه/)
 }
 await checkPhoto()
 const versions=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('pb1854:')).map(k=>JSON.parse(localStorage[k]).version))
 const before=await versions()
 await page.reload({waitUntil:'domcontentloaded',timeout:20000})
 await checkPhoto()
 assert.ok(before.length);assert.deepEqual(await versions(),before,'restoring an unchanged draft must not write it again')
 await page.getByText('ارسال فایل چاپ',{exact:true}).first().click()
 for(let n=0;n<100&&!committed;n++)await page.waitForTimeout(100)
 assert.equal(committed,1)
 assert.equal((await queue.tick({online:false})).waiting,1)
 assert.equal(transfers,0)
 await gallery()
 await context.setOffline(false)
 const restarted=new Queue(dir,vault,transport)
 assert.equal((await restarted.tick({online:true,wake:true})).uploads.length,1)
 await restarted.tick({online:true})
 assert.equal(transfers,1);assert.equal(submits,1)
 console.log('PASS offline labs, gallery, restored photo, durable queue and one reconnect submission')
 }finally{await browser.close();srv.close();fs.rmSync(dir,{recursive:true,force:true})}
})()
