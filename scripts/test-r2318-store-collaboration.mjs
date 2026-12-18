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
 assert.match(html,/pb-photo-offline\.js\?v=2325/);
 const i=html.indexOf('const pb2319StoreRecovery'),j=html.indexOf('\nfunction rentalDaysV809',i);
 const block=html.slice(i,j);
 assert.match(block,/function pb2319AcceptStoreList\(d\)/);
 assert.match(block,/if\(pb2319NativeStore\(\)\)return pb2322NativeBoot\(\);/,'native boot must be independent of earlier generated code');
 assert.match(html,/if\(pb2319NativeStore\(\)\)\{pb2319AcceptStoreList\(d\);/,'live poll shares the recovery state');
 const run=new Function('window','location','navigator','sessionStorage','document','$','api','loadPhotographerIdentity','enterStoreChooserR96','setDefaultDates','renderShops','renderStoreChooserR96','setTimeout','clearTimeout','history',"let shops=[],shopId='',requestedStorePanelR96='',pendingWalletPaymentR96='',storeDiscoveryScopedV904=false;const STORE_CHOOSER_CACHE_KEY='old';"+block+";return {boot,state:pb2319StoreRecovery,shops:()=>shops}");
 let online=true,fail=true,cached=false,writes=0,rendered=0;
 const timers=[],events={},nodes={};
 const $=key=>nodes[key]??={style:{},replaceChildren(){this.children=[]},append(n){this.children??=[];this.children.push(n)}};
 const env=run({top:{photoBridgeQueue:{offlineKey(){}}},addEventListener:(k,fn)=>events[k]=fn},{search:'?pbDesktopFrameStore=1',pathname:'/equipment-rental/book'},{get onLine(){return online}},{getItem(){throw Error('unscoped cache')},setItem(){writes++}},{body:{classList:{remove(){}}},createElement:()=>({})},$,async()=>{if(fail)throw {status:0};return {shops:[{id:'one'}],pb2319Offline:cached}},async()=>({}),()=>{},()=>{},()=>rendered++,()=>rendered++,(fn,ms)=>{timers.push({fn,ms});return timers.length},()=>{},{});
 await env.boot();
 assert.equal(env.state.failed,true);assert.equal(timers.at(-1).ms,2000);assert.equal(nodes['#app'].style.display,'block');
 online=false;await timers.at(-1).fn();online=true;fail=false;events.online();await timers.at(-1).fn();
 assert.equal(env.state.failed,false,env.state.lastError);assert.equal(env.shops().length,1);assert.equal(writes,0);assert.equal(rendered,2);
 // A successful encrypted offline read is not a successful live refresh.
 online=false;cached=true;await env.boot();
 assert.equal(env.state.failed,true);assert.equal(env.shops().length,1);
 online=true;cached=false;events.online();await timers.at(-1).fn();
 assert.equal(env.state.failed,false,env.state.lastError);assert.equal(env.state.attempt,0);assert.equal(env.shops().length,1);assert.equal(writes,0);
});
test('R2319 native menu and refresh UI are packaged together; actual tariff numbers enlarge',()=>{
 const pkg=JSON.parse(fs.readFileSync('apps/photographer-desktop/package.json','utf8'));
 assert.match(pkg.version,/^\d+\.\d+\.\d+$/);const [major,minor,patch]=pkg.version.split('.').map(Number);assert(major>1||(major===1&&(minor>0||(minor===0&&patch>=24))),'native version must support packaged Store controls');const lock=JSON.parse(fs.readFileSync('apps/photographer-desktop/package-lock.json','utf8'));assert.equal(lock.version,pkg.version);assert.equal(lock.packages[''].version,pkg.version);assert(pkg.build.files.includes('tray-menu.html'));
 const menu=fs.readFileSync('apps/photographer-desktop/tray-menu.html','utf8');
 assert.match(menu,/lang="fa" dir="rtl"/);assert.match(menu,/id="version" dir="ltr"/);assert.match(menu,/data-action="confirm-refresh"/);
 const native=fs.readFileSync('apps/photographer-desktop/desktop.cjs','utf8');
 assert.match(native,/tray\.on\('right-click'/);assert.match(native,/event.sender!==trayMenu.webContents/);
 assert.match(native,/function refresh\(\)\{showTrayMenu\('refresh'\)\}/);
 const prices=fs.readFileSync('dist/web/photobridge-r1178-photographer-prices.js','utf8');
 assert.match(prices,/cell\.style\.setProperty\("font-size",cell\.tagName==="TD"\?"22px":"18px","important"\)/);
});

test('R2321 Store recovery insertion ignores request spelling and unrelated live polling',()=>{
 const fixture=(request)=>'<html><head></head><body><script>const api=async()=>{if(!r.ok)throw {status:r.status,...(d||{})};return d};\nasync function boot(){\ntry{const cached=JSON.parse(sessionStorage.getItem(STORE_CHOOSER_CACHE_KEY)||\'null\');}catch{}\ntry{\n'+request+'\nstoreDiscoveryScopedV904=Boolean(d.scoped);shops=d.shops;\ntry{sessionStorage.setItem(STORE_CHOOSER_CACHE_KEY,JSON.stringify(shops))}catch{}\n    renderShops();renderStoreChooserR96();\n    if(/x/.test(\'\'))return;\n}catch(e){\n    $(\'#app\').style.display=\'none\';document.body.classList.remove(\'pbR96ChoosingStore\');\n  }\n}\nasync function pb2295RefreshChooser(){\nconst d=await api(\'/api/customer/equipment-rental/shops\');\nif(!Array.isArray(d?.shops)||!document.body.classList.contains(\'pbR96ChoosingStore\'))return;\ntry{sessionStorage.setItem(STORE_CHOOSER_CACHE_KEY,JSON.stringify(d.shops))}catch{}\n}\n</script></body></html>';
 for(const request of ["const d=await api('/api/customer/equipment-rental/shops');","const [_,d]=await Promise.all([loadPhotographerIdentity(),api('/api/customer/equipment-rental/shops')]);","const d = await api( '/api/customer/equipment-rental/shops' );","const d = await anEarlierBuildSpecificHelper();"]){
  const out=patchStoreOffline(fixture(request));
  assert.equal(patchStoreOffline(out),out);
  assert.match(out,/if\(pb2319NativeStore\(\)\)return pb2322NativeBoot\(\);/);
  assert.match(out,/if\(pb2319NativeStore\(\)\)\{pb2319AcceptStoreList\(d\);/);
  assert.equal(out.split('if(!pb2319NativeStore())sessionStorage.setItem').length,2);
  new Function(out.match(/<script>([\s\S]*?)<\/script>/)[1]);
 }
});

test('R2324 online-selected Store can reopen offline using encrypted per-account grant',async()=>{
 const vm=await import('node:vm'),{webcrypto}=await import('node:crypto');
 const origin='https://photobridge.ir',base='/api/customer/equipment-rental/',calls=[],buckets=new Map();
 const secretA=Buffer.alloc(32,1).toString('base64'),secretB=Buffer.alloc(32,2).toString('base64');
 let secret=secretA,online=true,revoked=false;
 const events={};
 const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
 const win={top:{photoBridgeQueue:{offlineKey:async()=>secret}},addEventListener:(n,fn)=>events[n]=fn,fetch:async(input,init)=>{
  if(!online)throw new TypeError('offline');
  const url=new URL(input,origin),method=init?.method||'GET';calls.push([method,url.pathname]);
  if(url.pathname===base+'shops')return response({shops:[{id:'A',connected:true},{id:'B',connected:true}]});
  if(url.pathname===base+'shops/A/select')return revoked?response({error:'denied'},403):response({ok:true});
  if(url.pathname===base+'items')return response({items:[{id:'lens-A'}]});
  return response({ok:true});
 }};
 const caches={open:async name=>{if(!buckets.has(name))buckets.set(name,new Map());const bucket=buckets.get(name);return {put:async(k,v)=>bucket.set(k,v.clone()),match:async k=>bucket.get(k)?.clone(),delete:async k=>bucket.delete(k)}},delete:async name=>buckets.delete(name)};
 const context={window:win,location:{origin,pathname:'/equipment-rental/book',search:'?pbDesktopFrameStore=1',href:origin+'/equipment-rental/book?pbDesktopFrameStore=1'},navigator:{get onLine(){return online}},performance:{setResourceTimingBufferSize(){}},document:{addEventListener(){}},crypto:webcrypto,caches,URL,URLSearchParams,Headers,Response,Blob,TextEncoder,TextDecoder,Uint8Array,atob,AbortSignal,TypeError,setTimeout,clearTimeout};
 vm.runInNewContext(fs.readFileSync('dist/web/pb-photo-offline.js','utf8'),context);
 const pick=id=>win.fetch(base+'shops/'+id+'/select',{method:'POST',body:'{}'});
 await win.fetch(base+'shops');await pick('A');await win.fetch(base+'items?shopId=A');
 online=false;const count=calls.length;
 const offline=await pick('A');assert.equal(offline.headers.get('X-PhotoBridge-Offline'),'1');assert.equal((await offline.json()).shopId,'A');
 assert.equal((await (await win.fetch(base+'items?shopId=A')).json()).items[0].id,'lens-A');
 await assert.rejects(pick('B'));await assert.rejects(win.fetch(base+'bookings',{method:'POST'}));assert.equal(calls.length,count);
 secret=secretB;await assert.rejects(pick('A'));secret=secretA;
 online=true;await win.fetch(base+'bookings',{method:'POST'});assert.deepEqual(calls.slice(-2),[['POST',base+'shops/A/select'],['POST',base+'bookings']]);
 revoked=true;assert.equal((await pick('A')).status,403);online=false;await assert.rejects(pick('A'));
});

test('R2325 connected but weak network falls back to the last authorized encrypted lab and tab data',async()=>{
 const vm=await import('node:vm'),{webcrypto}=await import('node:crypto');
 const origin='https://photobridge.ir',buckets=new Map(),secret=Buffer.alloc(32,7).toString('base64');
 const headers={'content-type':'application/json','x-photobridge-lab':'A'};
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 let mode='good',attempts=0,online=true,orderWrites=0;
 const lab={id:'A',active:true,name:'Lab A'},identity={user:{id:'photo-A',labRole:'customer'},lab};
 const data={'/api/auth/me':identity,'/api/customer/home':{lab,profile:{studio_name:'Studio'}},'/api/customer/labs':{memberships:[{...lab,selected:true}],activeLabId:'A'},'/api/customer/orders':{orders:[{id:'one'}]},'/api/customer/client-galleries':{galleries:[{id:'g-one'}]}};
 const win={top:{photoBridgeQueue:{offlineKey:async()=>secret}},addEventListener(){},fetch:async(input,init)=>{
  const path=new URL(input,origin).pathname;attempts++;
  if(init?.method==='POST'){orderWrites++;throw new TypeError('write must use real server')}
  if(mode==='slow')return new Promise((resolve,reject)=>{const keep=setTimeout(()=>reject(new Error('deadline missing')),1000);init.signal.addEventListener('abort',()=>{clearTimeout(keep);reject(init.signal.reason)},{once:true})});
  if(mode==='gateway')return json({error:'upstream'},503);
  if(mode==='partial')return new Response('{"lab":',{headers});
  if(mode==='empty')return json({});
  if(mode==='wrong')return json({lab:{id:'B'}});
  if(mode==='revoked')return json({error:'denied'},403);
  if(mode==='signed-out')return json(null);
  return json(data[path]||{ok:true});
 }};
 const caches={open:async name=>{if(!buckets.has(name))buckets.set(name,new Map());const bucket=buckets.get(name);return {put:async(k,v)=>bucket.set(k,v.clone()),match:async k=>bucket.get(k)?.clone(),delete:async k=>bucket.delete(k)}},delete:async name=>buckets.delete(name)};
 const FastSignal={timeout:()=>AbortSignal.timeout(mode==='slow'?40:4500),any:signals=>AbortSignal.any(signals)};
 const context={window:win,location:{origin,pathname:'/photographer/orders/flow',search:'?workspace=print',href:origin+'/photographer/orders/flow?workspace=print'},navigator:{get onLine(){return online}},performance:{setResourceTimingBufferSize(){}},document:{addEventListener(){}},crypto:webcrypto,caches,URL,URLSearchParams,Headers,Response,Blob,TextEncoder,TextDecoder,Uint8Array,atob,AbortSignal:FastSignal,TypeError,setTimeout,clearTimeout};
 vm.runInNewContext(fs.readFileSync('dist/web/pb-photo-offline.js','utf8'),context);
 const get=path=>win.fetch(path,{headers:{'x-photobridge-portal':'photographer'}});
 const paths=['/api/auth/me','/api/customer/home?_lab=A','/api/customer/labs','/api/customer/orders?_lab=A','/api/customer/client-galleries'];
 for(const path of paths)assert.equal((await get(path)).status,200);
 for(const weak of ['slow','gateway','partial']){
  mode=weak;const before=attempts;
  for(const path of paths){const res=await get(path);assert.equal(res.headers.get('X-PhotoBridge-Offline'),'1');assert.deepEqual(await res.json(),data[new URL(path,origin).pathname])}
  assert.equal(online,true);assert.equal(attempts-before,paths.length);
 }
 mode='empty';assert.equal((await (await get(paths[1])).json()).lab.id,'A');assert.equal((await (await get(paths[0])).json()).user.id,'photo-A');
 mode='wrong';assert.equal((await (await get(paths[1])).json()).lab.id,'A');
 mode='gateway';await assert.rejects(get('/api/customer/home?_lab=B'));
 await assert.rejects(win.fetch('/api/customer/orders',{method:'POST'}));assert.equal(orderWrites,1);
 mode='good';data['/api/customer/orders']={orders:[{id:'new'}]};
 const latest=await get(paths[3]);assert.equal(latest.headers.get('X-PhotoBridge-Offline'),null);assert.equal((await latest.json()).orders[0].id,'new');
 mode='revoked';assert.equal((await get(paths[1])).status,403);
 mode='gateway';await assert.rejects(get(paths[1]));
 mode='signed-out';assert.equal(await (await get(paths[0])).json(),null);
 mode='gateway';await assert.rejects(get(paths[0]));
});
