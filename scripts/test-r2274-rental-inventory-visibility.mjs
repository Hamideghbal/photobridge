import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {runtime,patchPortal,patchServer,pb2276SearchMatch} from './enable-r2274-rental-inventory-visibility.mjs';
const server=fs.readFileSync('dist/api/server.js','utf8'),portal=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8');
test('real inventory only, category conflict before stock or QR mutation, patch idempotent',()=>{
 assert.equal(patchServer(server),server);assert.equal(patchPortal(portal),portal);
 const a=server.indexOf("if (req.method === 'POST' && url.pathname === '/api/rental/items')"),b=server.indexOf('const rentalItemRoute =',a),p=server.slice(a,b);
 assert.match(p,/sku NOT ILIKE 'SOFIA-DEMO-%'/);
 assert.match(p,/ORDER BY \(lower\(btrim\(coalesce\(category,''\)\)\)=lower\(btrim\(\$3\)\)\) DESC/);
 assert.ok(p.indexOf("error:'rental_item_existing_category'")<p.indexOf('UPDATE equipment_rental_items SET stock_total'));
 assert.ok(p.indexOf("error:'rental_item_existing_category'")<p.indexOf('INSERT INTO equipment_rental_assets'));
 assert.match(p,/category:savedCategory,brand:savedBrand/);
});
test('brand aliases by case and whitespace and saved stock verification',async()=>{
 let selections=[],data={items:[{id:'one',category:'sony_lens',brand:'SONY',stock_total:3}]};
 const env={data,itemsCategory:'all',itemsBrand:'all',pb918EquipmentBrand:r=>r.brand,pb837ActiveDesktopTab:()=> 'items',applyCategoryFilter:(scope,category)=>selections.push([scope,category]),pb854RefreshOverview:async()=>{},console};
 vm.createContext(env);vm.runInContext(runtime,env);
 assert.equal(env.pb2274BrandKey(' Sony '),env.pb2274BrandKey('SONY'));
 assert.equal(await env.pb2274RefreshSavedRental({itemId:'one',newStockTotal:3}),true);
 assert.equal(env.itemsCategory,'sony_lens');assert.equal(env.itemsBrand,'sony');assert.equal(selections.length,1);
 assert.equal(await env.pb2274RefreshSavedRental({itemId:'one',newStockTotal:4}),false);
 assert.equal(await env.pb2274RefreshSavedRental({itemId:'hidden',newStockTotal:1}),false);
 assert.equal(selections.length,1);
});
test('save refresh is cache-bypassed and reports committed-but-unverified state',()=>{
 assert.match(portal,/pb854RefreshOverview\(tab\)\{const next=await api\('\/api\/rental\/overview',\{cache:'no-store'\}\)/);
 assert.match(portal,/inventoryListWarning:!verified/);
 assert.match(portal,/pb2274BrandKey\(el.dataset.brand\)===pb2274BrandKey\(brand\)/);
 assert.match(portal,/موجودی کل این مدل/);
});

test('R2276 rental search handles model variants, Persian digits, QR and wrong-category recovery',()=>{
 assert.equal(pb2276SearchMatch('Sony F ۳۵',['Sony','FE F35']),true);
 assert.equal(pb2276SearchMatch('FC5',['FC 5']),true);
 assert.equal(pb2276SearchMatch('۱۰۰۰۰۵۰۱',['10000501']),true);
 assert.equal(pb2276SearchMatch('Canon',['Sony','FE F35']),false);
 assert.match(portal,/id="pb2276RentalSearch"/);
 assert.match(portal,/data-pb2276-item-id=/);
 assert.match(portal,/جست‌وجو در همه دسته‌ها/);
 assert.match(portal,/categoryOk&&brandOk&&\(!q\.trim\(\)\|\|pb2276RentalSearchMatch/);
});
