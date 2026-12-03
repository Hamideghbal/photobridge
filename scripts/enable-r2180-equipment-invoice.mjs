import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const serverPath='dist/api/server.js',portalPath='dist/api/equipment-rental-portal.html';
export function once(s,a,b){const n=s.split(a).length-1;if(n!==1)throw Error('[R2180] anchor count '+n+': '+a.slice(0,120));return s.replace(a,()=>b)}
export function patchServer(s,helper){
 if(s.includes('function pb2180ManualRoute('))return s;
 s=once(s,'async function equipmentRentalAccountingOverview(shopId) {',helper+'\nasync function equipmentRentalAccountingOverview(shopId) {\n    await pb2180EnsureSchema();');
 s=once(s,"const markedInvoices = await externalAccountingAttachMarks(pool, 'rental', shopId, invoicesQ.rows);","const markedInvoices = await externalAccountingAttachMarks(pool, 'rental', shopId, [...invoicesQ.rows,...await pb2180ManualRows(shopId)].sort((a,b)=>new Date(b.issued_at)-new Date(a.issued_at)));");
 s=once(s,"    if (req.method === 'GET' && url.pathname === '/api/rental/accounting') {","    if (await pb2180ManualRoute(req,res,url,a)) return;\n    if (req.method === 'GET' && url.pathname === '/api/rental/accounting') {");
 const start=s.indexOf('async function equipmentRentalAccountingOverview(shopId) {'),end=s.indexOf('function equipmentRentalBusinessCategory(',start);if(start<0||end<0)throw Error('[R2180] overview bounds missing');
 const query=s.slice(start,end),anchor='pool.query('+String.fromCharCode(96)+'SELECT inv.id,inv.invoice_number,inv.booking_id,inv.total_amount,inv.deposit_amount,inv.issued_at,';
 s=s.slice(0,start)+once(query,anchor,anchor.replace('inv.total_amount','inv.photographer_id,inv.total_amount'))+s.slice(end);
 // Keep the entire Equipment invoice history available to the date-range filter; retain the Frame limit.
 const a=s.indexOf('async function equipmentRentalAccountingOverview(shopId) {'),b=s.indexOf('function equipmentRentalBusinessCategory(',a);const limit='ORDER BY inv.issued_at DESC LIMIT 1000';s=s.slice(0,a)+once(s.slice(a,b),limit,"ORDER BY inv.issued_at DESC,inv.id DESC LIMIT (SELECT CASE WHEN business_category IN ('frame','chassis','frame_chassis') THEN 1000 ELSE NULL END FROM equipment_rental_shops WHERE id=$1)")+s.slice(b);
 // Preserve sequence progress on restart, including manual invoice allocations.
 const seq="GREATEST(COALESCE((SELECT max(invoice_number::bigint) FROM equipment_rental_invoices WHERE invoice_number ~ '^[0-9]+$'),0),10000),true)";
 s=once(s,seq,seq.replace(',10000)',",(SELECT last_value FROM equipment_rental_invoice_number_seq),10000)"));
 return s;
}
export function patchPortal(s){
 if(s.includes('photobridge-r2180-equipment-invoice.js?v=r2180'))return s;
 s=once(s,'host.innerHTML=rows.length?rows.map(x=>{\n      const recorded=Boolean(x.external_accounting_recorded);','host.innerHTML=rows.length?rows.map(x=>{\n      const custom=window.pb2180?.row(x,invoiceEquipmentSummary(x));if(custom)return custom;\n      const recorded=Boolean(x.external_accounting_recorded);');
 const pickerStart=s.indexOf('function enhanceSelect(sel,{searchable=false'),pickerEnd=s.indexOf('function mountFinancePickers()',pickerStart);if(pickerStart<0||pickerEnd<0)throw Error('[R2180] picker bounds missing');
 s=s.slice(0,pickerStart)+once(s.slice(pickerStart,pickerEnd),"sel.insertAdjacentElement('afterend',wrap);","if(sel.id==='pb855FinanceInvoicePhotographer')wrap.dataset.pb2180InvoicePicker='1';sel.insertAdjacentElement('afterend',wrap);")+s.slice(pickerEnd);

 // R2181: selected customer handler must call the CURRENT renderer, not its obsolete initial implementation.
 s=once(s,"document.getElementById('pb855FinanceInvoicePhotographer')?.addEventListener('change',pb855RenderAdminInvoices);","document.getElementById('pb855FinanceInvoicePhotographer')?.addEventListener('change',()=>pb855RenderAdminInvoices());");
 s=once(s,"const d=String(x.issued_at||'').slice(0,10);\n      return(!from||d>=from)&&(!to||d<=to);","if(window.pb2180?.active())return window.pb2180.withinRange(x,from,to);\n      const d=String(x.issued_at||'').slice(0,10);\n      return(!from||d>=from)&&(!to||d<=to);");
 s=once(s,"invoiceRangeFrom=isoFromInput('pb890InvoiceFrom');invoiceRangeTo=isoFromInput('pb890InvoiceTo');box.classList.remove('pb897RangePending');pb855RenderAdminInvoices()","const start=isoFromInput('pb890InvoiceFrom'),end=isoFromInput('pb890InvoiceTo');if(window.pb2180?.active()&&((q('pb890InvoiceFrom')?.value&&!start)||(q('pb890InvoiceTo')?.value&&!end)||(start&&end&&start>end))){if(typeof storeNotice==='function')storeNotice('بازه تاریخ معتبر نیست. تاریخ ابتدا باید قبل از تاریخ انتها یا برابر با آن باشد.','فیلتر فاکتورها');return}invoiceRangeFrom=start;invoiceRangeTo=end;box.classList.remove('pb897RangePending');pb855RenderAdminInvoices()");
 const tag='<link rel="stylesheet" href="/photobridge-r2180-equipment-invoice.css?v=r2180&r2181"><script defer src="/photobridge-r2180-equipment-invoice.js?v=r2180&r2181"></script>';
 const i=s.lastIndexOf('</body>');if(i<0)throw Error('[R2180] portal body missing');return s.slice(0,i)+tag+s.slice(i);
}
export function run(){
 const read=p=>fs.readFileSync(p,'utf8'),helper=read('scripts/r2180-equipment-manual-server.js.txt');
 const s=patchServer(read(serverPath),helper),p=patchPortal(read(portalPath));
 fs.writeFileSync(serverPath,s);fs.writeFileSync(portalPath,p);
 execFileSync(process.execPath,['--check',serverPath],{stdio:'inherit'});
 execFileSync(process.execPath,['--check','dist/web/photobridge-r2180-equipment-invoice.js'],{stdio:'inherit'});
 // Rebuild the desktop hot-update manifest after the final portal writer.
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2180] Equipment invoice list and manual invoice ledger applied');
}