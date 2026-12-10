import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {patchOrders,patchHome,patchHtml,css} from './enable-r2129-mobile-order-invoice.mjs';
test('R2129 final order card has mobile invoice next to details; existing desktop button retained',()=>{
 const p='dist/web/assets/index-UIRefine-v655-r84.js',s=fs.readFileSync(p,'utf8');
 assert.match(s,/children:"جزئیات"\}\), De\.invoice_id&&e\.jsx\("button",\{type:"button",className:"pb2129MobileInvoice",title:"مشاهده فاکتور"/);
 assert.doesNotMatch(s,/className:"pb2129MobileInvoice",disabled:!De\.invoice_id/);
 assert.match(css,/\.customerOrderQuickActions:has\(>button\.pb2129MobileInvoice\)>button\.danger\{display:none!important\}/);
 assert.ok(s.includes('pb2129MobileInvoice'));
 assert.ok(s.includes('new CustomEvent("pb1661-invoice-open",{detail:{invoiceId:String(De.invoice_id)}})'));
 assert.equal(patchOrders(s),s);
 assert.match(css,/@media\(max-width:820px\)/);
 assert.match(css,/\.pb2129LegacyInvoice\{display:none!important\}/);
 for(const [ext,decode] of [['.br',zlib.brotliDecompressSync],['.gz',zlib.gunzipSync]])if(fs.existsSync(p+ext))assert.equal(decode(fs.readFileSync(p+ext)).toString(),s);
});
test('R2129 home status is concurrent without removing wallet, pilot or status checks',()=>{
 const s=fs.readFileSync('dist/api/server.js','utf8');
 assert.ok(s.includes('Promise.all([photographerWalletSnapshot(a.userId), simplePrintUploadPilotEnabled(a.userId), labOpenStatus(labId)])'));
 assert.ok(s.includes('profile: profile.rows[0] || {}, status: openStatus, prices:'));
 assert.equal(patchHome(s),s);
});
test('R2129 mobile HTML uses versioned bundle and scoped CSS',()=>{
 const p='dist/web/index.html',s=fs.readFileSync(p,'utf8');
 assert.ok(s.includes('id="pb2129MobileInvoiceStyle"'));
 assert.ok(s.includes('mobileInvoice=r2129'));
 assert.equal(patchHtml(s),s);
});

test('R2129 tolerates older build stages decorating or removing the original invoice action',()=>{
 const detail='e.jsx("button",{className:"detail",onClick:()=>y(De),children:"جزئیات"})';
 const build=old=>'className:"customerOrderQuickActions",children:['+old+detail+']} if(L(0),!Ce.length)return;let De=0;';
 const decorated=patchOrders(build('De.invoice_id&&e.jsx("button",{className:"olderInvoice",onClick:()=>Ze(De),children:"فاکتور"}),'));
 assert.ok(decorated.includes('olderInvoice pb2129LegacyInvoice'));
 const pdf=patchOrders(build('De.invoice_id&&De.invoice_pdf_ready&&e.jsx("button",{onClick:()=>Ke(De),children:"PDF"}),'));
 assert.ok(pdf.includes('className:"pb2129LegacyInvoice",onClick:()=>Ke(De),children:"PDF"'));
 const removed=patchOrders(build(''));
 assert.ok(removed.includes('pb2129MobileInvoice'));
});

test('R2129 preserves already optimized rendering and still installs invoice',()=>{
 const detail='e.jsx("button",{className:"detail",onClick:()=>y(De),children:"جزئیات"})';
 const input='className:"customerOrderQuickActions",children:['+detail+']} const Fe=Ce;';
 const result=patchOrders(input);
 assert.ok(result.includes('pb2129MobileInvoice'));
 assert.ok(result.endsWith('const Fe=Ce;'));
});

test('R2129 stylesheet only enters the real document head, not a nested print template',()=>{
 const html='<html><head></head>\n<body class="app"><script>const printHtml=`<html><head></head><body>print</body></html>`;</script></body></html>';
 const result=patchHtml(html);
 assert.equal(result.split('id="pb2129MobileInvoiceStyle"').length,2);
 assert.ok(result.includes('</style></head>\n<body class="app">'));
 assert.ok(result.includes('<html><head></head><body>print</body></html>'));
});