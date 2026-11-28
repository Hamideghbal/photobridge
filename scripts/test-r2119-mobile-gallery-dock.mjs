import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {galleryRoute,galleryReady,waitGallery,patchPanel,patchTabs} from './enable-r2119-mobile-gallery-dock.mjs';
test('R2119 Gallery retains its real route independently from Store and Print',()=>{
 assert.equal(galleryRoute('gallery'),'/photographer/gallery');
 assert.equal(galleryRoute('store'),'/equipment-rental/book');
 assert.equal(galleryRoute('print'),'/photographer/orders/flow');
 assert.equal(galleryReady({querySelector:()=>null}),false);
 assert.equal(galleryReady({querySelector:()=>({})}),true);
});
test('R2119 loading stays visible until the actual Gallery content mounts',()=>{
 const before=globalThis.MutationObserver;
 let notify,disconnects=0,ready=false;
 globalThis.MutationObserver=class{constructor(fn){notify=fn}observe(){}disconnect(){disconnects++}};
 try{
  const frame={contentDocument:{documentElement:{},querySelector:()=>ready?{}:null}};
  const loading={hidden:false};waitGallery(frame,loading,()=>true);
  assert.equal(loading.hidden,false);ready=true;notify();assert.equal(loading.hidden,true);assert.equal(disconnects,1);
 }finally{globalThis.MutationObserver=before}
});
test('R2119 final mobile panel intercepts Gallery without replacing the parent page or dock',()=>{
 const panel=fs.readFileSync('dist/web/photobridge-r1106-mobile-store-panel.js','utf8');
 const tabs=fs.readFileSync('dist/web/photobridge-r1099-photographer-tabs.js','utf8');
 assert.match(panel,/PB2119 persistent mobile gallery/);
 assert.match(panel,/\['store','print','gallery'\].includes\(key\)/);
 assert.match(panel,/kind==='gallery'\?'pb2119GalleryPanel'/);
 assert.match(panel,/pbMobileGallery=1&pbEntryDone=gallery/);
 assert.match(panel,/if\(kind==='gallery'\)\{(?:cancelGallery=)?waitGallery\(frame,loading/);
 assert.match(panel,/if\(kind!=='gallery'\)installEarlyDirectory/);
 assert.match(panel,/open\(kind,true,kind!=='gallery'\);return/);
 assert.match(panel,/let panel=panels.get\(kind\);\s*if\(!panel\)/);
 assert.match(panel,/html\[data-pb2099-panel=gallery\] body>#pbR99LabChooser/);
 assert.match(tabs,/pbMobileGallery.*PB2119 preserve embedded gallery/);
 assert.equal(patchPanel(panel),panel);assert.equal(patchTabs(tabs),tabs);
 new Function(panel);new Function(tabs);
});
