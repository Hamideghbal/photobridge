'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {patchServer,patchGuide,patchThird,patchUi,safeGuideUrl}=require('./r2179-lab-guide-archive.cjs');
test('R2179 URL input requires valid HTTPS and excludes credentials and script URLs',()=>{
 assert.equal(safeGuideUrl('https://example.com/watch?v=1'),'https://example.com/watch?v=1');
 for(const url of ['javascript:alert(1)','http://example.com','https://user:pass@example.com','//example.com',''])assert.equal(safeGuideUrl(url),null);
});
test('R2390 selects guide slots independently on each Lab settings row',()=>{
 const source=fs.readFileSync('scripts/r2179-lab-guide-runtime.js.txt','utf8');
 const fn=source.slice(0,source.indexOf('  function pb2179MountLabGuides'));
 const select=new Function('getComputedStyle',fn+';return pb2179GuideTargets')(()=>({visibility:'visible'}));
 const row=(_kind,...labels)=>({_kind,classList:{contains:()=>_kind==='settings'},getClientRects:()=>[1],querySelectorAll:()=>labels.map(label=>({dataset:{label}}))});
 const ids=(path,...rows)=>select('/lab/'+path,{querySelectorAll:()=>rows}).map(t=>t[0]);
 assert.deepEqual(ids('settings/customers/invites',row('settings','عمومی'),row('customers','عکاس‌ها','دعوت‌نامه عکاس‌ها','دعوت‌نامه لابراتوارها','درخواست همکاری','مشتری آزاد')),['lab-cooperation','lab-invites','lab-lab-invites','lab-requests','lab-walkin']);
 assert.deepEqual(ids('settings/album',row('settings','تعرفه چاپ و صحافی','تعرفه مشتری آزاد','آلبوم‌ها','اطلاعات بانکی','کیف پول خدمات','اشتراک PhotoBridge'),row('album','نوع جلد')),['lab-tariffs','lab-walkin-prices','lab-album-settings','lab-bank','lab-wallet','lab-plan']);
 assert.deepEqual(ids('settings',row('settings','عمومی و اعلان‌ها','ساعت کاری','سایت اختصاصی','پیامک مشتریان','ناشناخته')),['lab-general','lab-hours','lab-site','lab-sms',null]);
 assert.deepEqual(ids('settings/walkin',row('settings','عمومی'),row('customers','عکاس‌ها','مشتری آزاد')),['lab-cooperation','lab-walkin']);
 assert.deepEqual(ids('archive',row('settings','عمومی')),[]);
});
test('R2179 final web and Windows bundles retain guide slots and original photo selection',()=>{
 const runtime=fs.readFileSync('scripts/r2179-lab-guide-runtime.js.txt','utf8');
 const server=fs.readFileSync('dist/api/server.js','utf8');assert.equal(patchServer(server),server);
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),guide=fs.readFileSync(root+'/photobridge-workflow-guides-v572.js','utf8'),third=fs.readFileSync(root+'/photobridge-r1372-third-header.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
  assert.equal(patchGuide(guide,runtime),guide);assert.equal(patchThird(third),third);assert.equal(patchUi(ui),ui);
  assert(guide.includes('ذخیره لینک'));assert(guide.includes('lab-album-settings'));assert(ui.includes('pb2179CompactCard'));assert(ui.includes('copies.oninput=update'));assert(html.includes('labGuides=r2179'));
 }
});


test('R2377 contextual guide availability matches exact device and published source, including failure and deletion',async()=>{
 const source=fs.readFileSync('dist/web/photobridge-workflow-guides-v572.js','utf8');
 // Exercise the real slot matching, CSS and asynchronous API cache without a browser.
 const slots=source.slice(source.indexOf('  const slots=['),source.indexOf('  let publicCache='));
 const slotFor=source.slice(source.indexOf('  function slotFor('),source.indexOf('  // Match exact category'));
 const logic=source.slice(source.indexOf('  // Match exact category'),source.indexOf('  function closeGuideModal'));
 const attrs=new Map(),styles=[];
 const doc={documentElement:{getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v)},getElementById:()=>null,createElement:()=>({}),head:{append:s=>styles.push(s)}};
 let mobile=false,requests=0,reply=[];
 const request=async()=>{requests++;if(reply instanceof Error)throw reply;return {guides:reply}};
 const api=new Function('document','isMobile','request','queueSync','location',slots+'let publicCache={at:0,guides:[]},publicPending=null;'+slotFor+logic+';return {availableGuide,loadPublicGuides,syncGuideAvailability};')(doc,()=>mobile,request,()=>{},{pathname:'/photographer/orders'});
 const token=()=>attrs.get('data-pb-guide-ready-kinds');
 api.syncGuideAvailability();assert.equal(token(),'');
 assert.match(styles[0].textContent,/button\[data-pb-guide="print"\]/);
 const desktop={category:'راهنمای چاپ عکس · دسکتاپ',src:'/videos/print.mp4'};
 const phone={category:'راهنمای سفارش آلبوم · موبایل',src:'/videos/album.mp4'};
 reply=[desktop,phone,{category:'راهنمای مالی · دسکتاپ',src:'  '},{category:'راهنمای آرشیو · دسکتاپ',src:'/archive.mp4',active:false}];
 await Promise.all([api.loadPublicGuides(true),api.loadPublicGuides(true)]);
 assert.equal(requests,1);assert.equal(api.availableGuide('print'),desktop);assert.equal(token(),'print');
 mobile=true;api.syncGuideAvailability();assert.equal(token(),'album');assert.equal(api.availableGuide('album'),phone);
 mobile=false;reply=[];await api.loadPublicGuides(true);assert.equal(token(),'');
 reply=new Error('offline');await assert.rejects(api.loadPublicGuides(true));assert.equal(token(),'');
});

test('R2377 Lab guide runtime checks availability before adding or preserving a button',()=>{
 const source=fs.readFileSync('scripts/r2179-lab-guide-runtime.js.txt','utf8');
 assert.match(source,/button\.previousElementSibling===tab/);
 assert.match(source,/if\(!kind\|\|!availableGuide\(kind\)\)continue/);
 const main=fs.readFileSync('dist/web/photobridge-workflow-guides-v572.js','utf8');
 assert.match(main,/if\(!availableGuide\(kind\)\)\{button\?\.remove\(\);return null\}/);
 assert.match(main,/if\(!target\|\|!availableGuide\(kind\)\)/);
 assert.match(main,/button\[data-pb2070-guide=/);
 assert.match(main,/button\[data-pb2179-guide=/);
});

test('R2391 native guide playback resolves only public media against the production host',()=>{
 const source=fs.readFileSync('scripts/r2179-lab-guide-runtime.js.txt','utf8');
 const resolve=new Function('window','location',source.slice(source.indexOf('function pb2391Media'))+';return pb2391Media');
 const path='/api/public-download/mock_token-123';
 const win=resolve({pbNativeStorage:{}},{hostname:'localhost'});
 assert.equal(win(path),'https://photobridge.ir'+path);
 assert.equal(win('/api/private'),'/api/private');
 assert.equal(resolve({},{hostname:'lab.example'})(path),path);
 assert.ok(fs.readFileSync('dist/web/lab-desktop-ui/photobridge-workflow-guides-v572.js','utf8').includes('source.src=pb2391Media(guide.src)'));
});
