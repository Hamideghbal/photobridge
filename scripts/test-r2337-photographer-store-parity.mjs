import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const read=p=>fs.readFileSync(p,'utf8');
test('offline rental outbox persists before submission, retries same ID and separates account',async()=>{
 const data=new Map(),events={},owner='11111111-1111-4111-8111-111111111111',shopId='22222222-2222-4222-8222-222222222222';
 let online=false,secret='one',requests=[],fail=true;
 const win={addEventListener:(x,fn)=>{events[x]=fn},dispatchEvent:()=>{}};win.top=win;
 const nav={get onLine(){return online},locks:{request:(_key,fn)=>fn()}};
 const sandbox={window:win,navigator:nav,location:{origin:'https://test.invalid'},storeFrame:true,localStoreChoice:null,bridge:{offlineKey:async()=>secret},sessionStorage:{},shopsURL:'shops',storeGrant:id=>'grant:'+id,
 read:async key=>new Response(JSON.stringify(key==='shops'?{shops:[{id:shopId,connected:true}]}:{id:shopId})),
 snapshot:async(url,key,response,namespace)=>{assert.equal(namespace,'pb-photo-rental-queue-v1');if(response){data.set(key,await response.text());return}return data.has(key)?new Response(data.get(key)):undefined},
 network:async(_url,init)=>{requests.push(JSON.parse(init.body));if(fail)throw Error('connection lost');return new Response(JSON.stringify({ok:true,id:'booking'}),{status:201})},
 setInterval:()=>{},setTimeout:()=>{},Event,Response,AbortSignal,crypto:webcrypto,Date};
 vm.createContext(sandbox);vm.runInContext(read('scripts/r2337-rental-queue-runtime.js')+'\nglobalThis.drain=drainRentalQueue;',sandbox);
 assert.equal(win.pb2337RentalOffline(),true);
 const job=await win.pb2337RentalQueue.enqueue({shopId,startDate:'2027-01-01',endDate:'2027-01-02',items:[{itemId:shopId,quantity:1}],notes:'test'},owner,'Shop');
 assert.equal(requests.length,0);assert.equal((await win.pb2337RentalQueue.list(shopId,owner))[0].state,'pending');
 secret='other';assert.equal((await win.pb2337RentalQueue.list(shopId,owner)).length,0);secret='one';
 online=true;await sandbox.drain();assert.equal((await win.pb2337RentalQueue.list(shopId,owner))[0].state,'pending');fail=false;await sandbox.drain();
 assert.equal(requests[0].clientRequestId,job.id);assert.equal(requests[1].clientRequestId,job.id);assert.equal(requests[1].clientOwnerId,owner);
 assert.equal((await win.pb2337RentalQueue.list(shopId,owner))[0].state,'sent');await sandbox.drain();assert.equal(requests.length,2);
});
test('final build preserves prior registration and shared headers',()=>{
 const b=read('dist/api/equipment-rental-book.html'),n=read('dist/web/photobridge-r1126-desktop-navigation.js'),o=read('dist/web/pb-photo-offline.js'),s=read('dist/api/server.js'),stock=read('dist/web/photobridge-r1095-customer-stock.js');
 assert.match(b,/pb2335RentalNote/);assert.match(b,/pb2337QueueBooking/);assert.match(b,/return pb2100SubmitRentalBooking\(retryProfile\)/);
 assert.match(n,/pb2337StoreFinance/);assert.match(n,/\.financeSectionTabs>button/);assert.match(n,/\.financeTabsV813>button/);
 assert.match(o,/pb-photo-rental-queue-v1/);assert.match(stock,/window\.pb2337RentalOffline/);
 const start=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/customer/equipment-rental/bookings')"),end=s.indexOf('const customerRentalPayment =',start),handler=s.slice(start,end);
 assert.ok(handler.includes('equipmentRentalPhotographerCanAccessShop'));assert.ok(handler.includes('equipmentRentalCreateBooking'));assert.match(handler,/INSERT INTO photographer_rental_queue_receipts/);assert.match(handler,/pg_advisory_xact_lock/);
 assert.match(handler,/clientOwnerId/);
 for(const js of [n,o,stock])new Function(js);
 for(const m of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
});
