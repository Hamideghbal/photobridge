import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchServer,patchBook,patchFinance,patchPortal} from './enable-r2293-frame-finance-cooperation.mjs';
const read=p=>fs.readFileSync(p,'utf8');
test('frame access requires active photographer membership, including direct access and revocation',async()=>{
 const s=read('dist/api/server.js'),a=s.indexOf('async function equipmentRentalPhotographerCanAccessShop('),b=s.indexOf('async function equipmentRentalCreateBooking(',a);
 assert(a>=0&&b>a);let approved=false,visible=true;
 const gate=vm.runInNewContext('('+s.slice(a,b).trim()+')',{equipmentRentalPhotographerCanDiscoverShop:async()=>visible});
 const db={query:async(sql,args)=>{assert.match(sql,/role='photographer' AND active=true/);assert.deepEqual(Array.from(args),['shop','user']);return {rowCount:approved?1:0}}};
 for(const channel of ['sale','rental']){
  approved=false;assert.equal(await gate(db,'user','shop',channel),false);
  approved=true;assert.equal(await gate(db,'user','shop',channel),true);
  approved=false;assert.equal(await gate(db,'user','shop',channel),false);
 }
 approved=true;visible=false;assert.equal(await gate(db,'user','shop','sale'),false);
 assert.match(s,/R2293 approved collaboration/);
 assert.match(s,/canBuy:available&&\(!isProductionShop\(shop\)\|\|Boolean\(shop.connected\)\)/);
 assert.match(s,/role='photographer' AND active=true FOR SHARE/);
 assert(!s.includes("if(b.action==='confirm'){await equipmentRentalEnsurePhotographerLink(c,shop.id,order.buyer_user_id)"));
 assert.equal(patchServer(s),s);
});
test('both chooser renderers and direct selection require confirmed connection',()=>{
 const s=read('dist/api/equipment-rental-book.html');
 assert.match(s,/connected=Boolean\(s.connected\),pending/);
 assert.match(s,/R2293 approved cooperation \*\/if\(!target.connected\)/);
 assert(!s.includes('تأیید عضویت با اولین سفارش'));
 assert.match(s,/data-request-store-r96/);
 assert.equal(patchBook(s),s);
});
test('shared finance for frame and equipment uses the same mounted controls, scoped receipts and safe correction actions',()=>{
 const f=read('dist/web/photobridge-r2186-equipment-finance.js'),p=read('dist/api/equipment-rental-portal.html');
 const ctx=vm.createContext({window:{},document:{readyState:'loading',addEventListener(){}},data:{shop:{business_category:'frame_chassis'}}});
 vm.runInContext(f,ctx);
 for(const category of ['frame','chassis','frame_chassis','equipment_rental_sale','equipment_sale','']){
  ctx.data.shop.business_category=category;assert.equal(ctx.window.pb2186.active(),true,category);
 }
 ctx.data.staffMode=true;assert.equal(ctx.window.pb2186.active(),false);
 const row=ctx.window.pb2186.receiptMarkup([{id:'r',entry_type:'payment',sale_order_id:'production',amount:100}]);
 assert(!row.includes('data-r2186-correct='));
 for(const marker of ['pb2187EquipmentFinanceRuntime','pb2293FrameFinance','pb2227FinanceTables','pb890InvoiceRange'])assert(p.includes(marker),marker);
 assert.match(f,/frameCategory\(data\?\.shop\)&&i/);
 assert.equal(patchFinance(f),f);assert.equal(patchPortal(p),p);
 assert.match(read('dist/api/server.js'),/row\.booking_id\|\|row\.manual_invoice_id\|\|row\.sale_order_id/);
 const manifest=JSON.parse(read('dist/web/desktop-ui/manifest.json'));
 assert(manifest.files.some(x=>x.name==='equipment-rental-portal.html'));
});
