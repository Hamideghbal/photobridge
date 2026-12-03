import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchServer,patchPortal} from './enable-r2180-equipment-invoice.mjs';
const helper=fs.readFileSync('scripts/r2180-equipment-manual-server.js.txt','utf8');
test('manual invoice validates and calculates authoritative totals including Persian digits',()=>{
 const ctx=vm.createContext({normalizeDigits:s=>s.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))});
 vm.runInContext(helper,ctx);
 const b={items:[{type:'rental',title:'دوربین',quantity:'۲',unitPrice:'۴۰٬۰۰۰'},{type:'service',title:'خدمت',quantity:1,unitPrice:5000}],received:10000};
 assert.equal(ctx.pb2180InvoicePayload(b).total,85000);
 assert.equal(ctx.pb2180InvoicePayload({...b,received:-1}),null);
 assert.equal(ctx.pb2180InvoicePayload({...b,items:[{type:'sale',title:'x',quantity:0,unitPrice:10}]}),null);
 assert.equal(ctx.pb2180InvoicePayload({...b,items:[{type:'sale',title:'x',quantity:2,unitPrice:1.5}]}),null);
});
test('final portal contains one scoped script and server has transaction, shop filter, ledger link, and no fabricated booking',()=>{
 const s=fs.readFileSync('dist/api/server.js','utf8'),p=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8');
 assert.equal(p.split('photobridge-r2180-equipment-invoice.js?v=r2180').length,2);
 assert.equal(patchPortal(p),p);assert.equal(patchServer(s,helper),s);
 assert.match(helper,/pg_advisory_xact_lock/);assert.match(helper,/FOR UPDATE/);assert.match(helper,/shop_id=\$1 AND id=\$2/);
 assert.match(helper,/manual_invoice_id/);assert.match(helper,/ROLLBACK/);assert.doesNotMatch(helper,/INSERT INTO equipment_rental_bookings/);
 new vm.Script(fs.readFileSync('dist/web/photobridge-r2180-equipment-invoice.js','utf8'));
});
