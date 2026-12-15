import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchPortal,patchFinance} from './enable-r2293-frame-finance-cooperation.mjs';
test('slow workspace requests never replace the logo with a retry prompt',()=>{
 const s=fs.readFileSync('dist/web/photobridge-r1126-desktop-navigation.js','utf8');
 const start=s.indexOf('function desktopLoadWatch('),end=s.indexOf('function guideDefaults(',start);
 assert(start>=0&&end>start);
 let now=0,timers=0;
 const watch=vm.runInNewContext('('+s.slice(start,s.indexOf('\n}',start)+2)+')',{performance:{now:()=>now},setTimeout(){timers++}});
 const panel={},frame={parentElement:panel},loading={hidden:true,textContent:''};
 const handle=watch(frame,loading);
 handle.start('/slow');
 now=120000;
 assert.equal(timers,0);
 assert.equal(loading.hidden,false);
 assert.equal(panel.pb2289Phase,'waiting');
 assert.equal(frame.src,'/slow');
 assert(!s.includes('دریافت این بخش طول کشید.'));
 assert(!s.includes("retry.textContent='تلاش دوباره'"));
 const ready=s.slice(s.indexOf('function revealWorkspace('),s.indexOf('let restoreGuide='));
 assert.match(ready,/workspaceReady\(doc,key,expectChooser\)/);
 assert.match(ready,/loading.hidden=true/);
 const html=fs.readFileSync('dist/web/index.html','utf8');
 const boot=html.match(/<script id="pb2285Boot">([\s\S]*?)<\/script>/)?.[1];
 assert(boot);
 assert(!boot.includes('},30000);'),'refresh cover must not expire before readiness');
 assert(html.includes('stableGuide=r2294'));
});
test('finance style is appended only to the outer portal body after embedded print templates',()=>{
 const runtime=fs.readFileSync('dist/web/photobridge-r2186-equipment-finance.js','utf8');
 // The real runtime already contains a printable statement with its own
 // closing body tag. Compare against the input, not a hardcoded tag count.
 for(const inner of [runtime,patchFinance(runtime)]){
  const html='<html><body><script>const print="</body></html>";const second="</body></html>";</script><script id="pb2187EquipmentFinanceRuntime">'+inner+'</script></body></html>';
  const expected=html.replace(inner,()=>patchFinance(inner));
  const out=patchPortal(html);
  assert.equal(out.split('</body>').length,expected.split('</body>').length);
  const marker='<style id="pb2293FrameFinance">';
  assert.equal(out.split(marker).length,2,'insert the style exactly once');
  const at=out.indexOf(marker),end=out.indexOf('</style>',at)+8;
  assert.equal(end,out.lastIndexOf('</body>'),'style must directly precede the outer closing body');
  assert.equal(out.slice(0,at)+out.slice(end),expected,'all original print templates and runtime content must be preserved');
  assert.equal(patchPortal(out),out);
 }
});

test('R2317 embedded store readiness follows visible list or actual error, not the covered blue guide',()=>{
 const s=fs.readFileSync('dist/web/photobridge-r1126-desktop-navigation.js','utf8');
 const start=s.indexOf('function workspaceReady('),end=s.indexOf('\nfunction desktopLoadWatch(',start);
 assert(start>=0&&end>start);
 const ready=vm.runInNewContext('('+s.slice(start,end)+')');
 const doc=(nodes,choosing=true)=>({body:{classList:{contains:()=>choosing}},querySelector:key=>nodes[key],querySelectorAll:keys=>keys.split(',').map(k=>nodes[k]).filter(Boolean),defaultView:{getComputedStyle:node=>({visibility:'visible',display:node.display||'block'})}});
 const visible={offsetHeight:20,childElementCount:2};
 assert(ready(doc({'#storeChooserListR96':visible,'.pbR96StoreChooserHead':{offsetHeight:0}}),'store',false));
 assert(ready(doc({'#authNeeded':visible},false),'store',false));
 assert(!ready(doc({'#storeChooserListR96':{offsetHeight:0,childElementCount:0}}),'store',false));
 assert(s.includes('pb2317NativeFooter'));
 assert(s.includes("prefix.textContent='Powered by '"));
 assert(s.includes("brand.textContent='PhotoBridge'"));
});

test('R2318 shared gallery guide hides over create form and manager and returns to list',()=>{
 const s=fs.readFileSync('dist/web/photobridge-r1126-desktop-navigation.js','utf8');
 const start=s.indexOf('function syncSharedGuide()'),end=s.indexOf('function installSharedFooter(',start);
 assert(start>=0&&end>start);
 for(const editing of [true,false]){
  const classes=new Set(['pb2291GuideActive']),card={hidden:false,pbResolved:true,pbRequestedKey:'gallery',firstElementChild:{querySelector:()=>({})}};
  const doc={querySelector:s=>editing&&s.includes('.clientGalleryCreateForm')?{}:null,addEventListener(){}};
  const panel={hidden:false,querySelector:s=>s==='iframe'?{contentDocument:doc}:{hidden:true}};
  const document={getElementById:()=>card,documentElement:{classList:{contains:()=>false,remove:c=>classes.delete(c),add:c=>classes.add(c)}}};
  const run=new Function('selected','guideDefaults','document','panels','chrome','schedule','guideCopyCache','setGuideCopy',s.slice(start,end)+';syncSharedGuide()');
  run('gallery',()=>['title','detail'],document,new Map([['gallery',panel]]),{isConnected:true},()=>{},()=>null,()=>{});
  assert.equal(card.hidden,editing);assert.equal(classes.has('pb2291GuideActive'),!editing);
 }
});
