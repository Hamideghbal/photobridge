'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {patchServer,patchUi,pb2154ArchiveSnapshot}=require('./r2154-archive-authoritative.cjs');
test('archive count uses distinct orders and Tehran invoice date, including midnight and no-invoice orders',()=>{
 const rows=[{order_id:'a',invoice_issued_at:'2026-12-01T20:29:59Z',completed_at:'2026-12-03T00:00:00Z'},{order_id:'b',invoice_issued_at:'2026-12-01T20:30:00Z'},{order_id:'c',completed_at:'2026-12-01T20:30:00Z'},{order_id:'a',invoice_issued_at:'2026-12-01T20:29:59Z'},{order_id:'d'}];
 const out=pb2154ArchiveSnapshot(rows,new Date('2026-12-02T00:00:00Z'));assert.equal(out.archiveSnapshot.total,4);assert.equal(out.archiveSnapshot.undated,1);assert.notEqual(out.orders[0].archive_day,out.orders[1].archive_day);assert.equal(out.orders[1].archive_day,out.orders[2].archive_day);assert.equal(out.archiveSnapshot.dayCounts[out.orders[1].archive_day],2);
 const big=pb2154ArchiveSnapshot(Array.from({length:1301},(_,i)=>({order_id:String(i),completed_at:'2026-12-01T20:30:00Z'})));assert.equal(big.archiveSnapshot.total,1301);assert.equal(Object.values(big.archiveSnapshot.dayCounts)[0],1301);
});
test('both final clients use same server archive day and identify offline data',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
  assert.equal(patchUi(ui),ui);assert(ui.includes('p.pb2154Offline=g.headers.get("X-PhotoBridge-Offline")==="1"'));assert(ui.includes('t==="lab"?pb2154ArchiveDay(fe):Wi(be)'));assert(ui.includes('PB2154ArchiveStatus'));assert(html.includes('archiveCounts=r2154'));
 }
 const server=fs.readFileSync('dist/api/server.js','utf8');assert.equal(patchServer(server),server);assert(server.includes('pb2154ArchiveSnapshot(await archiveOrdersForLab(c, labId))'));
});
