import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchStoreCollaboration,patchStoreOffline} from './enable-r2318-store-collaboration.mjs';
test('store feedback matches lab and reports server outcomes without native alerts',async()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 const lab=fs.readFileSync('dist/web/photobridge-v904r99-lab-chooser.js','utf8');
 assert.equal(patchStoreCollaboration(html,lab),html);
 assert(html.indexOf('id="pb2318StoreCollaborationToast"')<html.indexOf('</head>'));
 const i=html.indexOf('async function requestCollaboration('),j=html.indexOf('\nfunction filterRowsR68(',i);
 assert(i>=0&&j>i);
 const handler=html.slice(i,j);
 assert(!handler.includes("alert("));
 const run=new Function('shopId','shops','api','renderShops','renderStoreChooserR96','pb2318StoreToast','completeRequiredMembershipProfile','pb2211CollaborationMessage',handler+';return requestCollaboration');
 for(const fail of [false,true]){
  const shops=[{id:'A'}],messages=[],calls=[];
  const request=run('A',shops,async(...a)=>{calls.push(a);if(fail)throw {error:'network_error'};return {status:'pending',connected:false}},()=>{},()=>{},v=>messages.push(v),async()=>false,()=> 'blocked');
  await request('A');
  assert.equal(calls.length,1);assert.equal(messages.length,1);
  if(fail){assert.match(messages[0],/ارتباط/);assert.notEqual(shops[0].collaboration_status,'pending')}
  else {assert.equal(shops[0].collaboration_status,'pending');assert.match(messages[0],/ارسال شد/)}
 }
});

test('R2319 Store chooser keeps its shell on network failure and retries on reconnect',async()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 assert.equal(patchStoreOffline(html),html);
 assert.match(html,/pb-photo-offline\.js\?v=2319/);
 const i=html.indexOf('const pb2319StoreRecovery'),j=html.indexOf('\nfunction rentalDaysV809',i);
 const block=html.slice(i,j);
 assert.match(block,/pb2319StoreRecovery\.failed=Boolean\(d\.pb2319Offline\)\|\|!navigator\.onLine/,'generated production boot must clear recovery after a live response');
 assert.match(block,/const d=await api\('\/api\/customer\/equipment-rental\/shops'\);/,'exercise the R1837-generated production boot');
 const run=new Function('window','location','navigator','sessionStorage','document','$','api','loadPhotographerIdentity','enterStoreChooserR96','setDefaultDates','renderShops','renderStoreChooserR96','setTimeout','clearTimeout','history',"let shops=[],shopId='',requestedStorePanelR96='',pendingWalletPaymentR96='',storeDiscoveryScopedV904=false;const STORE_CHOOSER_CACHE_KEY='old';"+block+";return {boot,state:pb2319StoreRecovery,shops:()=>shops}");
 let online=true,fail=true,cached=false,writes=0,rendered=0;
 const timers=[],events={},nodes={};
 const $=key=>nodes[key]??={style:{},replaceChildren(){this.children=[]},append(n){this.children??=[];this.children.push(n)}};
 const env=run({top:{photoBridgeQueue:{offlineKey(){}}},addEventListener:(k,fn)=>events[k]=fn},{search:'?pbDesktopFrameStore=1',pathname:'/equipment-rental/book'},{get onLine(){return online}},{getItem(){throw Error('unscoped cache')},setItem(){writes++}},{body:{classList:{remove(){}}},createElement:()=>({})},$,async()=>{if(fail)throw {status:0};return {shops:[{id:'one'}],pb2319Offline:cached}},async()=>({}),()=>{},()=>{},()=>rendered++,()=>rendered++,(fn,ms)=>{timers.push({fn,ms});return timers.length},()=>{},{});
 await env.boot();
 assert.equal(env.state.failed,true);assert.equal(timers.at(-1).ms,2000);assert.equal(nodes['#app'].style.display,'block');
 online=false;await timers.at(-1).fn();online=true;fail=false;events.online();await timers.at(-1).fn();
 assert.equal(env.state.failed,false);assert.equal(env.shops().length,1);assert.equal(writes,0);assert.equal(rendered,2);
 // A successful encrypted offline read is not a successful live refresh.
 online=false;cached=true;await env.boot();
 assert.equal(env.state.failed,true);assert.equal(env.shops().length,1);
 online=true;cached=false;events.online();await timers.at(-1).fn();
 assert.equal(env.state.failed,false);assert.equal(env.state.attempt,0);assert.equal(env.shops().length,1);assert.equal(writes,0);
});
test('R2319 native menu and refresh UI are packaged together; actual tariff numbers enlarge',()=>{
 const pkg=JSON.parse(fs.readFileSync('apps/photographer-desktop/package.json','utf8'));
 assert.equal(pkg.version,'1.0.19');assert(pkg.build.files.includes('tray-menu.html'));
 const menu=fs.readFileSync('apps/photographer-desktop/tray-menu.html','utf8');
 assert.match(menu,/lang="fa" dir="rtl"/);assert.match(menu,/id="version" dir="ltr"/);assert.match(menu,/data-action="confirm-refresh"/);
 const native=fs.readFileSync('apps/photographer-desktop/desktop.cjs','utf8');
 assert.match(native,/tray\.on\('right-click'/);assert.match(native,/event.sender!==trayMenu.webContents/);
 assert.match(native,/function refresh\(\)\{showTrayMenu\('refresh'\)\}/);
 const prices=fs.readFileSync('dist/web/photobridge-r1178-photographer-prices.js','utf8');
 assert.match(prices,/cell\.style\.setProperty\("font-size",cell\.tagName==="TD"\?"22px":"18px","important"\)/);
});
