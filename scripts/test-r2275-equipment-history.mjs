import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchServer,patchPortal} from './enable-r2275-equipment-history.mjs';
const read=p=>fs.readFileSync(p,'utf8'),server=read('dist/api/server.js'),portal=read('dist/api/equipment-rental-portal.html'),route=read('scripts/r2275-equipment-history-route.js.txt'),ui=read('scripts/r2275-equipment-history-ui.js'),css=read('scripts/r2275-equipment-history.css');
const item='11111111-1111-4111-8111-111111111111',unit='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333';
const start=server.indexOf('    const rentalHistoryRoute='),end=server.indexOf('    const rentalAssetRoute=',start);
const run=new Function('req','url','res','a','equipmentRentalCurrentShop','ensureEquipmentRentalAssetTrackingSchema','pool','sendJson','return (async()=>{'+server.slice(start,end)+'})()');
async function call({shop={id:'shop'},assetId='',page=1,exists=true,rows=[]}={}){
 const queries=[],headers={};
 const pool={query:async(sql,params)=>{queries.push({sql,params});if(sql.startsWith('SELECT id,title'))return {rowCount:exists?1:0,rows:exists?[{id:item,title:'lens'}]:[]};if(sql.startsWith('SELECT id,system_code'))return {rows:[{id:unit,system_code:'10000501',deleted_at:'2025-01-01'}]};return {rows}}};
 const url={pathname:'/api/rental/items/'+item+'/history',searchParams:{get:k=>({page:String(page),assetId})[k]}};
 const result=await run({method:'GET'},url,{setHeader:(k,v)=>headers[k]=v},{},async()=>shop,async()=>{},pool,(_,status,data)=>({status,data}));return {...result,queries,headers};
}
test('history scoped to shop and physical unit, preserves retired units and distinguishes extensions',async()=>{
 const denied=await call({shop:null});assert.equal(denied.status,401);assert.equal(denied.queries.length,0);
 assert.equal((await call({exists:false})).status,404);assert.equal((await call({assetId:other})).status,404);assert.equal((await call({page:-1})).status,400);
 const r=await call({assetId:unit,rows:[{id:'one',booking_status:'returned',returned_at:'2026-01-05',transferred:true,continuation:false},{id:'two',booking_status:'picked_up',returned_at:null,transferred:false,continuation:true},{id:'three',booking_status:'returned',returned_at:null,transferred:false},{id:'four',booking_status:'returned',returned_at:'2026-01-10',transferred:false}]});
 assert.equal(r.status,200);assert.equal(r.data.units[0].deleted_at,'2025-01-01');assert.deepEqual(r.data.rows.map(x=>x.custody_status),['extended','out','missing_return','received']);
 assert.equal(r.data.rows[0].returned_at,null);assert.equal(r.data.rows[0].extension_transfer_at,'2026-01-05');assert.equal(r.data.rows[1].continuation,true);
 assert.equal(r.headers['Cache-Control'],'private, no-store');assert.deepEqual(r.queries[2].params,['shop',item,unit,31,0]);
 assert.match(r.queries[2].sql,/ba.shop_id=\$1 AND ba.item_id=\$2/);assert.match(r.queries[2].sql,/ORDER BY ba.handed_out_at ASC/);assert.match(r.queries[2].sql,/FROM equipment_rental_booking_assets ba/);
});
test('paginated history does not silently truncate old records',async()=>{
 const r=await call({page:2,rows:Array.from({length:31},(_,i)=>({id:i,booking_status:'returned',returned_at:'2026-01-01'}))});
 assert.equal(r.data.rows.length,30);assert.equal(r.data.hasMore,true);assert.equal(r.queries[2].params[4],30);
});
test('both model and unit history actions delivered in final shared portal',()=>{
 assert.equal(patchServer(server,route),server);assert.equal(patchPortal(portal,ui,css),portal);
 assert.match(portal,/data-unit-history/);assert.match(portal,/pb2275EquipmentHistory\(m\[1\]\)/);assert.match(portal,/pb2275EquipmentHistory\(itemId,a.id\)/);
 assert.match(ui,/date\(row.handed_out_at\)/);assert.match(ui,/row.returned_at/);assert.match(ui,/cache:'no-store'/);
});
