import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const worker=fs.readFileSync('scripts/r1568-native-worker.js.txt','utf8');
test('late native storage, clock skew, stalled printer and one failed lease do not strand a ready order',async()=>{
 const saved=new Map(),downloads=[],leases=[];
 const now=Date.now()-86400000;
 const order={status:'sent',created_at:new Date(now-300000).toISOString(),file_count:1};
 const rows=[{...order,id:'old',created_at:new Date(now-7200000).toISOString()},{...order,id:'paidLater',settlement_mode:'prepaid'},{...order,id:'manual',downloaded_at:'done'},{...order,id:'bad'},{...order,id:'good'}];
 const settings={autoDownloadEnabled:true,autoPrintMissingPriceTicket:true};
 const ctx={window:{},document:{},setTimeout(){},setInterval(){},clearInterval(){},console:{warn(){}},
 localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},
 fetch:()=>new Promise(()=>{}),
 Me:async(url,opt)=>{
 if(url==='/api/auth/me')return {lab:{id:'lab'}};
 if(url==='/api/lab/automation')return {settings,serverNow:now};
 if(url.startsWith('/api/lab/orders?'))return {orders:rows};
 if(url.includes('/jobs/download')){
 const {action,orderId}=JSON.parse(opt.body);
 leases.push(action+orderId);
 if(orderId==='bad')throw Error('offline');
 return {ok:true,token:'lease'};
 }
 if(url.startsWith('/api/lab/orders/good?'))return {order:rows.at(-1),files:[{}]};
 if(url.endsWith('/invoice-pricing'))return {missing:[]};throw Error(url);
 },
 pb1450Download:async(d,cb,options)=>{downloads.push([d.order.id,options.allowFolderPicker]);return {}},
 pb1451AcknowledgeDownload:async d=>({order:{status:d.pbLeaseToken==='lease'?'downloaded':'wrong'}})};
 vm.runInNewContext(worker,ctx);
 ctx.window.pbNativeStorage={};
 saved.set('pb1568:downloadEnabledAt:lab',String(Date.now()));
 saved.set('pb:noAutoDownload:lab','1');
 await ctx.pb1568AutoTick();
 assert.deepEqual(leases,[]);
 saved.delete('pb:noAutoDownload:lab');
 await ctx.pb1568AutoTick();
 await ctx.pb1568AutoTick();
 assert.deepEqual(downloads,[['good',false]]);
 assert.ok(leases.includes('renewgood')&&leases.includes('releasegood'));
 assert.equal(ctx.pb1568State('lab','good').phase,'complete');
});