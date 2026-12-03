'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {patchServer,patchUi,pb2176ArchiveLive,pb2176VerifyArchive,pb2179ArchiveRequest,pb2179ArchiveVerified,pb2179LoadArchive}=require('./r2176-archive-live.cjs');
const {pb2154ArchiveSnapshot,pb2154ArchiveMeta}=require('./r2154-archive-authoritative.cjs');
const day='2026-11-30T12:00:00Z';
const rows=Array.from({length:13},(_,i)=>({order_id:'o'+i,invoice_id:'i'+i,invoice_number:650+i,invoice_total:200000,invoice_issued_at:day}));
test('9 Azar: one live invoice versus thirteen stale invoices cannot be silently merged',()=>{
 const live=pb2176ArchiveLive(pb2154ArchiveSnapshot(rows.slice(0,1)));
 assert.equal(live.orders[0].archive_day,'1405-09-09');
 assert(pb2176VerifyArchive(live));
 assert(!pb2176VerifyArchive({...live,archiveSnapshot:{...live.archiveSnapshot,at:'2026-11-30T12:00:00Z'}}));
 assert(!pb2176VerifyArchive({...live,orders:pb2154ArchiveSnapshot(rows).orders}));
 assert(!pb2176VerifyArchive({...live,pb2154Offline:true}));
 assert(!pb2176VerifyArchive({...live,orders:[{...live.orders[0],invoice_id:'wrong'}]}));
});
const metadata=new Function('pb2154ArchiveDay','return ('+pb2154ArchiveMeta.toString()+')')(row=>row.archive_day);
const verify=(data,compact)=>pb2179ArchiveVerified(data,compact,metadata);
const counts=(first,eighth)=>[[first,'2026-11-22'],[eighth,'2026-11-29']].flatMap(([count,date],dayIndex)=>
 Array.from({length:count},(_,i)=>({...rows[0],order_id:'order-'+dayIndex+'-'+i,invoice_id:'invoice-'+dayIndex+'-'+i,invoice_issued_at:date+'T12:00:00Z'})));
test('live refresh reconciles web 34/12 and Windows 32/11 without using the workstation clock',async()=>{
 const signal=new AbortController().signal;
 const fresh=pb2176ArchiveLive(pb2154ArchiveSnapshot(counts(34,12),new Date('2026-12-03T09:34:30Z')),'calendar');
 const stale={...pb2154ArchiveSnapshot(counts(32,11)),pb2154Offline:true};
 assert.equal(verify(stale,false),false);
 assert.equal(verify(fresh,true),true);
 assert.equal(verify({...fresh,pb2154Offline:true},true),false);
 assert.equal(verify({...fresh,orders:stale.orders},true),false);
 for(const client of ['web','desktop']){
  const actual=await pb2179LoadArchive(signal,false,async(path,options)=>{
   assert.equal(path,'/api/lab/archive-snapshot?view=calendar');
   assert.equal(options.cache,'no-store');
   return fresh;
  },verify);
  assert.deepEqual(actual.archiveSnapshot.dayCounts,{'1405-09-01':34,'1405-09-08':12},client);
 }
});
test('failed refresh retries live legacy response without replacing an earlier list with offline data',async()=>{
 const signal=new AbortController().signal,live=pb2154ArchiveSnapshot(counts(34,12)),cached={...pb2154ArchiveSnapshot(counts(32,11)),pb2154Offline:true};
 const request=data=>async path=>{if(path.includes('snapshot'))throw Error('offline');return data;};
 assert.equal(await pb2179LoadArchive(signal,false,request(live),verify),live);
 await assert.rejects(pb2179LoadArchive(signal,false,request(cached),verify),/offline/);
 assert.equal((await pb2179LoadArchive(signal,true,request(cached),verify)).pb2154Offline,true);
 let calls=0;
 await assert.rejects(pb2179LoadArchive(signal,true,async()=>{calls++;throw Object.assign(Error('forbidden'),{status:403})},verify),/forbidden/);
 assert.equal(calls,1);
});
test('an unfinished archive request is aborted so refresh can retry',async()=>{
 await assert.rejects(pb2179ArchiveRequest((_path,{signal})=>new Promise((resolve,reject)=>{
  signal.addEventListener('abort',()=>reject(Error('timed out')),{once:true});
 }),'/api/lab/archive-snapshot?view=calendar',new AbortController().signal,5),/timed out/);
});
test('a cold start can show a saved calendar when the legacy route is unavailable',async()=>{
 const signal=new AbortController().signal;
 const cached={...pb2176ArchiveLive(pb2154ArchiveSnapshot(counts(32,11)),'calendar'),pb2154Offline:true};
 const request=async path=>{if(path.includes('snapshot'))return cached;throw Error('offline');};
 assert.equal(await pb2179LoadArchive(signal,true,request,verify),cached);
 await assert.rejects(pb2179LoadArchive(signal,false,request,verify),/offline/);
 await assert.rejects(pb2179LoadArchive(signal,true,async path=>{
  if(path.includes('snapshot'))return cached;
  throw Object.assign(Error('forbidden'),{status:403});
 },verify),/forbidden/);
});
test('both production clients and server use fresh archive endpoint',()=>{
 const server=fs.readFileSync('dist/api/server.js','utf8');assert.equal(patchServer(server),server);assert(server.includes("url.pathname === '/api/lab/archive-snapshot'"));
 assert(server.includes('NOT visibility.operational) archive_invoice_only'));
 assert(server.includes('customerId ? "FALSE" : "i.id IS NOT NULL"} OR visibility.operational'));
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8');
  assert.equal(patchUi(ui),ui);assert(ui.includes('pb2179LoadArchive(controller.signal,!loaded)'));
  assert(ui.includes('!K.archive_invoice_only'));
  assert(fs.readFileSync(root+'/index.html','utf8').includes('archiveLive=r2179'));
 }
});
