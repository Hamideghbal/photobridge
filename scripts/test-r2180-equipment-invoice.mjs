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

test('R2181 exact Tehran inclusive invoice dates, selected customer autofill and print content',()=>{
 const source=fs.readFileSync('dist/web/photobridge-r2180-equipment-invoice.js','utf8');
 const helper=source.slice(source.indexOf('function invoiceDay('),source.indexOf('const money='));
 const ctx=vm.createContext({});vm.runInContext(helper,ctx);
 assert.equal(ctx.invoiceDay('2026-12-02T21:00:00Z'),'2026-12-03');
 assert.equal(ctx.invoiceDay('2026-12-03T20:29:59Z'),'2026-12-03');
 assert.equal(ctx.invoiceDay('2026-12-03T20:30:00Z'),'2026-12-04');
 assert.equal(ctx.withinRange({issued_at:'2026-12-02T21:00:00Z'},'2026-12-03','2026-12-03'),true);
 assert.equal(ctx.withinRange({issued_at:'2026-12-03T20:30:00Z'},'2026-12-03','2026-12-03'),false);
 const p=ctx.customerDetails([{user_id:'a',name:'عکاس',mobile:'09123456789'}],'a');assert.equal(p.name,'عکاس');assert.equal(p.mobile,'09123456789');
 const paperSrc=source.slice(source.indexOf('function invoicePaper2181('),source.indexOf('const printStyle='));
 const paperCtx=vm.createContext({money:n=>String(Number(n||0)),esc2180:v=>String(v),types:{service:'خدمات'},invoiceDate:v=>v||'—'});
 vm.runInContext(paperSrc,paperCtx);
 const html=paperCtx.invoicePaper2181({manual_invoice:true,invoice_number:'123',items:[{type:'service',title:'خدمت',quantity:2,unitPrice:25000,subtotal:50000}],total_amount:50000,invoice_paid_amount:10000,photographer_name:'عکاس'},{name:'فروشگاه'});
 assert.match(html,/25000 تومان/);assert.match(html,/40000 تومان/);assert.match(html,/فاکتور دستی/);assert.doesNotMatch(html,/اجاره روزانه/);
 assert.match(source,/frame\.srcdoc/);assert.doesNotMatch(source,/window\.print\(\)/);
 const css=fs.readFileSync('dist/web/photobridge-r2180-equipment-invoice.css','utf8');assert.match(css,/grid-column:8!important/);assert.match(css,/linear-gradient\(180deg,#eaf0ff/);
});
