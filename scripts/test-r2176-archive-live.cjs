'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {patchServer,patchUi,pb2176ArchiveLive,pb2176VerifyArchive,pb2176LoadArchive}=require('./r2176-archive-live.cjs');
const {pb2154ArchiveSnapshot}=require('./r2154-archive-authoritative.cjs');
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
test('new live route and explicit non-live fallback',async()=>{
 const signal={aborted:false};
 const live=await pb2176LoadArchive(signal,true,async(path,options)=>{
  assert.equal(path,'/api/lab/archive-snapshot');
  assert.equal(options.cache,'no-store');
  return pb2176ArchiveLive(pb2154ArchiveSnapshot(rows));
 });
 assert.equal(live.orders.length,13);
 const calls=[];
 const previous=await pb2176LoadArchive(signal,true,async path=>{calls.push(path);if(path.includes('snapshot'))throw Error('offline');return {orders:rows}});
 assert.equal(previous.pb2154Offline,true);assert.equal(calls[1],'/api/lab/archive');
 await assert.rejects(pb2176LoadArchive(signal,false,async()=>{throw Error('offline')}),/offline/);
 await assert.rejects(pb2176LoadArchive(signal,true,async()=>{throw Object.assign(Error('forbidden'),{status:403})}),/forbidden/);
});
test('both production clients and server use fresh archive endpoint',()=>{
 const server=fs.readFileSync('dist/api/server.js','utf8');assert.equal(patchServer(server),server);assert(server.includes("url.pathname === '/api/lab/archive-snapshot'"));
 assert(server.includes('NOT visibility.operational) archive_invoice_only'));
 assert(server.includes('customerId ? "FALSE" : "i.id IS NOT NULL"} OR visibility.operational'));
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8');
  assert.equal(patchUi(ui),ui);assert(ui.includes('pb2176LoadArchive(controller.signal,!loaded)'));
  assert(ui.includes('!K.archive_invoice_only'));
  assert(fs.readFileSync(root+'/index.html','utf8').includes('archiveLive=r2178'));
 }
});
