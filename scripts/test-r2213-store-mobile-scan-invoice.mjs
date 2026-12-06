import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {patchBook,patchPortal,patchInvoice,patchServer} from './enable-r2213-store-mobile-scan-invoice.mjs';
const read=f=>fs.readFileSync(f,'utf8');
test('R2213 final mobile layout does not depend on image loading, and scanner warning sits above scanner',()=>{
 const book=read('dist/api/equipment-rental-book.html'),portal=read('dist/api/equipment-rental-portal.html');
 assert.equal(patchBook(book),book);assert.equal(patchPortal(portal),portal);
 assert.match(book,/grid-template-columns:22px 58px minmax\(0,1fr\)/);
 assert.match(book,/\.itemPhoto\{display:block!important;width:100%!important/);
 assert.match(portal,/#storeNoticeBackdrop:not\(\[hidden\]\)\{z-index:2147483647!important/);
 assert.match(portal,/\|\|tab==='settings'\|\|tab==='sms'/);
 assert.match(portal,/pb2213InvoiceHead\{position:sticky!important;top:0!important/);
 assert.match(portal,/linear-gradient\(180deg,#e5f2ff 0%,#f5faff 140px,#fff 450px\)/);
 assert.equal(read('dist/web/desktop-ui/equipment-rental-portal.html'),portal);
});
test('R2213 invoice sorting is numeric/date aware and supports Persian photographer names',()=>{
 const js=read('dist/web/photobridge-r2180-equipment-invoice.js');
 assert.equal(patchInvoice(js),js);
 assert.equal(read('dist/web/desktop-ui/photobridge-r2180-equipment-invoice.js'),js);
 const code=js.slice(js.indexOf('let invoiceSort='),js.indexOf("document.addEventListener('click',e=>{const b=e.target.closest('[data-pb2213-sort]')"));
 const h=new Function('due',code+';return {sortInvoices,invoiceHeader,set:(key,dir)=>{invoiceSort={key,dir}}}')(
 x=>Math.max(0,Number(x.total_amount||0)-Number(x.invoice_paid_amount||0)-Number(x.invoice_discount_amount||0)));
 const rows=[{id:'a',invoice_number:'2',photographer_name:'حسین',issued_at:'2026-12-01',total_amount:100,invoice_paid_amount:25},{id:'b',invoice_number:'10',photographer_name:'احمد',issued_at:'2026-12-06',total_amount:20,invoice_paid_amount:0}];
 assert.deepEqual(h.sortInvoices([...rows]).map(x=>x.id),['b','a']);
 for(const [key,expected] of [['invoice_number',['a','b']],['photographer_name',['b','a']],['due',['b','a']]]){
 h.set(key,1);assert.deepEqual(h.sortInvoices([...rows]).map(x=>x.id),expected);
 h.set(key,-1);assert.deepEqual(h.sortInvoices([...rows]).map(x=>x.id),[...expected].reverse());
 }
 assert.match(h.invoiceHeader(),/مانده مستقیم/);
});
test('R2213 only committed approvals emit customer event before optional SMS',()=>{
 const s=read('dist/api/server.js'),i=s.indexOf('/* R2213 approval notification before SMS */'),j=s.indexOf('let sms = newlyApproved',i);
 assert.equal(patchServer(s),s);assert(i>0&&j>i);
 assert.match(s.slice(i,j),/if \(newlyApproved && approvedBooking\?\.photographer_id\) publishRentalBookingStatus/);
 const commit=s.lastIndexOf("await c.query('COMMIT')",i);assert(commit>0&&commit<i);
 assert.equal(s.split('if (newlyApproved && approvedBooking?.photographer_id) publishRentalBookingStatus').length,2);
});
