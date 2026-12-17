import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {patchNav,patchBook,patchIndex,runtime} from './enable-r2326-photographer-store.mjs';
test('explicit native store navigation calls live chooser instead of detached button',()=>{
 const source=patchNav("function openStoreChooser(doc){return false}");
 const context={window:{photoBridgeQueue:{}}};vm.createContext(context);vm.runInContext(source,context);
 let calls=0;assert.equal(context.openStoreChooser({defaultView:{pb2326ReturnStoreChooser(){calls++}}}),true);assert.equal(calls,1);
 context.window.photoBridgeQueue=null;assert.equal(context.openStoreChooser({defaultView:{pb2326ReturnStoreChooser(){calls++}}}),false);assert.equal(calls,1);
 assert.equal(patchNav(source),source);
});
test('Store filters are scoped to chooser and rental image source can come from saved gallery',()=>{
 const s=patchBook('<html><head></head><body><script>function renderItems(){return i.image_url?1:0}\nfunction selected(){}\nconst itemTask=(pbProductionStore(target)?x:y);void Promise.allSettled([itemTask,loadBookings(),loadFinance(),loadSales()])</script></body></html>');
 assert.match(s,/body:not\(\.pbR96ChoosingStore\) #storeChooserFiltersR1231/);
 assert.match(s,/pb853ShopPrimaryThumb\(i\)\?/);
 assert.equal(patchBook(s),s);new Function(runtime);
});
test('native Store retains rendered cards for same snapshot, falls back from broken thumbnail, resets on explicit return',()=>{
 let renders=0,returns=0,retries=0,handlers={},set=new Set(),children=1;
 const item={id:'a',thumbnail_url:'/thumb.jpg',image_url:'/full.jpg',image_urls:['/full.jpg']};
 const img={isConnected:true,src:'/thumb.jpg',getAttribute:()=>img.src,closest:()=>({querySelector:()=>({value:'a'})}),matches:()=>true,classList:{add(){},contains(){return false}}};
 const root={get childElementCount(){return children},replaceChildren(){children=0}};
 const panel={classList:{contains:()=>false}};
 const document={body:{classList:{contains:x=>set.has(x)}},getElementById:id=>id==='items'?root:panel,addEventListener:(event,handler)=>handlers[event]=handler};
 const env={window:{enterStoreChooserR96(){},top:{photoBridgeQueue:{}},addEventListener(){}},location:{search:'?pbDesktopFrameStore=1'},URLSearchParams,document,HTMLImageElement:function(){},MutationObserver:class{observe(){}},requestAnimationFrame:fn=>fn(),shopSelectionEpoch:0,shopLoadToken:0,shopId:'one',items:[item],enterStoreChooserR96(){returns++;set.add('pbR96ChoosingStore')},pb2319RetryStore(){retries++},pb834ShopUrls:r=>r.image_urls||[],pb853ShopPrimaryThumb:()=>'',renderItems(){renders++;children=1}};
 Object.setPrototypeOf(img,env.HTMLImageElement.prototype);
 vm.createContext(env);vm.runInContext(runtime,env);
 assert.equal(env.pb853ShopPrimaryThumb(item),'/thumb.jpg');assert.equal(env.pb853ShopPrimaryThumb({image_urls:['/gallery.jpg']}),'/gallery.jpg');
 env.renderItems();env.window.pb2326OpenRentalList();assert.equal(renders,1);env.renderItems();assert.equal(renders,2);env.items=[item];env.window.pb2326OpenRentalList();assert.equal(renders,3);
 handlers.error({target:img});assert.equal(img.src,'/full.jpg');
 env.window.pb2326ReturnStoreChooser();assert.equal(env.shopId,'');assert.equal(env.shopLoadToken,1);assert.equal(env.shopSelectionEpoch,1);assert.equal(returns,1);assert.equal(retries,1);assert.equal(children,0);
 env.window.pb2326ReturnStoreChooser();assert.equal(returns,1);
});
test('web label reads actual document revision, final patch is wired and native title is separate',()=>{
 const source=patchIndex('<html><head></head><body></body></html>');
 assert.match(source,/meta\[name="pb-photo-ui-revision"\]/);assert.equal(patchIndex(source),source);
 for(const path of ['dist/web/photobridge-r1126-desktop-navigation.js','dist/api/equipment-rental-book.html','dist/web/index.html']){
  const s=fs.readFileSync(path,'utf8');assert.ok(s.includes('R2326 explicit Store chooser')||s.includes('pb2326StoreNativeRuntime')||s.includes('pb2326LoadedRevision'),path);
 }
});
