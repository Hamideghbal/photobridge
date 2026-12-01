'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {patchServer,patchUi,inlinePicker}=require('./r2153-archive-inline.cjs');
test('laboratory archive SQL no longer truncates to 1000, customer contract stays intact',()=>{
 const s=fs.readFileSync('dist/api/server.js','utf8'),a=s.indexOf('async function archiveOrdersForLab('),b=s.indexOf('async function financeDocumentsForCustomer(',a),q=s.slice(a,b);
 assert.match(q,/customerId \? "LIMIT 1000" : ""/);
 assert.match(q,/WHERE o.lab_id=\$1/);assert.match(q,/o.id DESC/);assert.equal(patchServer(s),s);
});
test('inline picker is valid JS, has two billing choices, cleanup and shared submission guard',()=>{
 const source=fs.readFileSync('scripts/r2091-archive-reprint-ui.js.txt','utf8'),p=inlinePicker(source);
 new vm.Script(p);
 assert(!p.includes('showModal('));assert(!p.includes('document.body.append(dialog)'));
 assert.match(p,/run\(false\)/);assert.match(p,/run\(true\)/);assert.match(p,/busy\|\|!selected.size/);
 assert.match(p,/fields.hidden=!value/);assert.match(p,/await submit\(invoiceRequired,rows\)/);assert.match(p,/return finish/);
});
test('both final assets use inline selection for print orders and preserve album flow',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const s=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),h=fs.readFileSync(root+'/index.html','utf8');
  assert.equal(patchUi(s,''),s);assert(s.includes('m.order.mode==="album"&&e.jsxs("div",{className:"archiveRecoveryActions"'));
  assert(s.includes('m.order.mode!=="album"?e.jsx(PB2153InlineArchive'));
  assert(s.includes('const selection=inlineSelection'));assert(s.includes('m.files.filter(v=>ids.has(String(v.id)))'));
  assert(h.includes('archiveInline=r2153'));
 }
});
