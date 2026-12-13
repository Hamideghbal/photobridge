import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8'),runtime=read('scripts/r2276-inventory-search-runtime.js.txt'),portal=read('dist/api/equipment-rental-portal.html'),server=read('dist/api/server.js');
test('search finds exact physical code, Sony lens in other category, Persian numbers and FC5',()=>{
 const env={pb918EquipmentBrand:r=>r.brand,categoryLabel:c=>c==='lens'?'لنز':'سایر'};vm.createContext(env);vm.runInContext(runtime,env);
 const rows=[{id:'one',brand:'SONY',model:'FE 35mm F1.4 GM',category:'other'},{id:'two',brand:'Sony',model:'FC5',category:'camera'}],assets=[{item_id:'one',system_code:'10000501'}];
 for(const q of ['FE35','سونی ۳۵','۱۰۰۰۰۵۰۱','FE 35mm'])assert.deepEqual(Array.from(env.pb2276InventoryMatches(q,rows,assets)),['one']);
 assert.deepEqual(Array.from(env.pb2276InventoryMatches('FC5',rows,assets)),['two']);
 assert.equal(env.pb2276InventoryMatches('not-found',rows,assets).size,0);
});
test('canonical Sony chip identity is preserved while filtering ignores case',()=>{
 assert.ok(portal.includes("b==='sony'?'Sony':label"));assert.ok(portal.includes('data-brand-filter="${esc(labels[b])}"'.replace('\\$','$')));
 assert.ok(portal.includes('pb2274BrandKey(b.dataset.brandFilter)===pb2274BrandKey(brand)'));
 assert.match(portal,/data-pb2276-item-id/);assert.match(portal,/const visible=matches\?matches\.has/);
});
test('inspection does not mutate or disclose other shops',async()=>{
 const a=server.indexOf("    if(req.method==='GET'&&url.pathname==='/api/rental/inventory-inspect')"),b=server.indexOf('    const rentalAssetRoute=',a);
 const run=new Function('req','url','res','a','equipmentRentalCurrentShop','ensureEquipmentRentalAssetTrackingSchema','normalizeDigits','pool','sendJson','return (async()=>{'+server.slice(a,b)+'})()');
 let queries=[];const call=(shop,q)=>run({method:'GET'},{pathname:'/api/rental/inventory-inspect',searchParams:{get:()=>q}},{setHeader(){}},{},async()=>shop,async()=>{},String,{query:async(sql,params)=>{queries.push({sql,params});return {rows:[{visibility:'legacy_demo_sku',unit_codes:['10000501']}]}}},(_,status,data)=>({status,data}));
 assert.equal((await call(null,'Sony')).status,401);assert.equal(queries.length,0);
 assert.equal((await call({id:'shop'},'')).status,400);
 const out=await call({id:'shop'},'10000501');assert.equal(out.status,200);assert.equal(out.data.rows[0].visibility,'legacy_demo_sku');
 assert.deepEqual(queries[0].params,['shop','10000501']);assert.match(queries[0].sql,/i.shop_id=\$1/);assert.doesNotMatch(queries[0].sql,/\b(?:UPDATE|DELETE FROM|INSERT INTO)\b/i);
});
