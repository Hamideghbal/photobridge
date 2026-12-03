'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {patchUi,patchServer}=require('./r2178-mobile-archive.cjs');
test('R2178 final payloads: mobile-only pricing guard, selected restore and primary-only worker',()=>{
 const client=fs.readFileSync('scripts/r2178-mobile-archive-ui.js.txt','utf8'),server=fs.readFileSync('scripts/r2178-mobile-archive-server.js.txt','utf8');
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
  assert.equal(patchUi(ui,client),ui);assert(ui.includes('if(pb2178Phone()&&pb2178TariffSection(ae))return "payment"'));
  assert(ui.includes('pricingOnly&&!pb2178Phone()&&e.jsxs("section"'));assert(ui.includes('if(pricingOnly&&!pb2178Phone()&&(pb1777Catalog.pb2173Status'));
 assert(ui.includes('await pb2178Queue(detail,K,y.trim(),"reprint")'));assert(html.includes('mobileArchive=r2178'));
  assert(ui.includes('await pb1450Root(false)'));assert(ui.includes('await pb1451RestoreLocal(detail,job.invoice_required'));
 }
 assert.equal(patchServer(fs.readFileSync('dist/api/server.js','utf8'),server),fs.readFileSync('dist/api/server.js','utf8'));
 assert(fs.readFileSync('scripts/r2178-mobile-archive.css','utf8').includes('body .modalBack .pb2153InlineArchive'));
 assert(server.includes("requestDeviceId!==targetId"));assert(server.includes("FOR UPDATE SKIP LOCKED"));assert(server.includes("AND state='running'"));assert(server.includes("ON CONFLICT(id) DO NOTHING"));
});
test('R2178 phone guard preserves desktop and native Windows',()=>{
 const client=fs.readFileSync('scripts/r2178-mobile-archive-ui.js.txt','utf8'),source=client.slice(client.indexOf('function pb2178Phone'),client.indexOf('const pb2178RequestIds'));
 const check=(ua,native,width)=>new Function('navigator','window','matchMedia',source+';return [pb2178Phone(),pb2178TariffSection("prices"),pb2178TariffSection("payment")]')({userAgent:ua},native?{pbNativeStorage:{}}:{},()=>({matches:width<=820}));
 assert.deepEqual(check('Android',false,400),[true,true,false]);assert.deepEqual(check('Windows Electron',true,400),[false,true,false]);assert.deepEqual(check('Windows Chrome',false,400),[false,true,false]);assert.deepEqual(check('Android',false,1000),[false,true,false]);
});
