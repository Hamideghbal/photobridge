import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const serverPath='dist/api/server.js',portalPath='dist/api/equipment-rental-portal.html';
export function once(s,a,b){const n=s.split(a).length-1;if(n!==1)throw Error('[R2180] anchor count '+n+': '+a.slice(0,120));return s.replace(a,b)}
export function patchServer(s,helper){
 if(s.includes('function pb2180ManualRoute('))return s;
 s=once(s,'async function equipmentRentalAccountingOverview(shopId) {',helper+'\nasync function equipmentRentalAccountingOverview(shopId) {\n    await pb2180EnsureSchema();');
 s=once(s,"const markedInvoices = await externalAccountingAttachMarks(pool, 'rental', shopId, invoicesQ.rows);","const markedInvoices = await externalAccountingAttachMarks(pool, 'rental', shopId, [...invoicesQ.rows,...await pb2180ManualRows(shopId)].sort((a,b)=>new Date(b.issued_at)-new Date(a.issued_at)));");
 s=once(s,"    if (req.method === 'GET' && url.pathname === '/api/rental/accounting') {","    if (await pb2180ManualRoute(req,res,url,a)) return;\n    if (req.method === 'GET' && url.pathname === '/api/rental/accounting') {");
 s=once(s,'pool.query('+String.fromCharCode(96)+'SELECT inv.id,inv.invoice_number,inv.booking_id,inv.total_amount,inv.deposit_amount,inv.issued_at,','pool.query('+String.fromCharCode(96)+'SELECT inv.id,inv.invoice_number,inv.booking_id,inv.photographer_id,inv.total_amount,inv.deposit_amount,inv.issued_at,');
 return s;
}
export function patchPortal(s){
 if(s.includes('photobridge-r2180-equipment-invoice.js?v=r2180'))return s;
 s=once(s,'host.innerHTML=rows.length?rows.map(x=>{\n      const recorded=Boolean(x.external_accounting_recorded);','host.innerHTML=rows.length?rows.map(x=>{\n      const custom=window.pb2180?.row(x,invoiceEquipmentSummary(x));if(custom)return custom;\n      const recorded=Boolean(x.external_accounting_recorded);');
 const tag='<link rel="stylesheet" href="/photobridge-r2180-equipment-invoice.css?v=r2180"><script defer src="/photobridge-r2180-equipment-invoice.js?v=r2180"></script>';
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
