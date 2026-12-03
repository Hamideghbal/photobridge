'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {patchServer,patchGuide,patchThird,patchUi,safeGuideUrl}=require('./r2179-lab-guide-archive.cjs');
test('R2179 URL input requires valid HTTPS and excludes credentials and script URLs',()=>{
 assert.equal(safeGuideUrl('https://example.com/watch?v=1'),'https://example.com/watch?v=1');
 for(const url of ['javascript:alert(1)','http://example.com','https://user:pass@example.com','//example.com',''])assert.equal(safeGuideUrl(url),null);
});
test('R2179 guide routing selects promoted customer row, finance second and album third',()=>{
 const source=fs.readFileSync('scripts/r2179-lab-guide-runtime.js.txt','utf8');
 const fn=source.slice(source.indexOf('function pb2179GuideTargets'),source.indexOf('  function pb2179MountLabGuides'));
 const select=new Function('getComputedStyle',fn+';return pb2179GuideTargets')(()=>({display:'flex',visibility:'visible'}));
 const row=kind=>({_kind:kind,getClientRects:()=>[1],getBoundingClientRect:()=>({height:44})}),second=row('settings'),customer=row('customers'),album=row('album');
 const root=third=>({querySelectorAll:s=>s.includes('Secondary')?[second]:[third]});
 assert.deepEqual(select('/lab/settings/customers/invites',root(customer)),[['lab-cooperation',customer]]);
 assert.deepEqual(select('/lab/settings/prices',root(row('pricing'))),[['lab-tariffs',second]]);
 assert.deepEqual(select('/lab/settings/album',root(album)),[['lab-tariffs',second],['lab-album-settings',album]]);
 assert.deepEqual(select('/lab/archive',root(album)),[]);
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
