'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {patchNativeFinance,patchManual,pb2145ConfirmedCorrection,pb2145MergeConfirmed}=require('./r2145-native-finance.cjs');
test('confirmed correction uses server identity, signed amount and source customer; stale read cannot remove it',()=>{
 const target={id:'i',number:'25',customer_id:'customer',customer_name:'Studio',lab_name:'Lab'};
 const correction={id:'c',target_id:'i',target_type:'invoice',document_number:'COR-1',amount:250,created_at:'2026-12-01T10:00:00Z',correction_kind:'invoice_decrease',note:'reason'};
 assert.equal(pb2145ConfirmedCorrection({queued:true},target),null);
 assert.equal(pb2145ConfirmedCorrection({correction:{...correction,target_id:'wrong'}},target),null);
 const row=pb2145ConfirmedCorrection({correction},target);
 assert.equal(row.total,-250);assert.equal(row.customer_id,'customer');assert.equal(row.source_invoice_number,'25');
 assert.equal(pb2145ConfirmedCorrection({correction:{...correction,correction_kind:'invoice_increase'}},target).total,250);
 const pending=new Map([['c',row]]);
 assert.deepEqual(pb2145MergeConfirmed([{id:'i'}],pending).map(x=>x.id),['c','i']);
 assert.equal(pending.size,1);
 const canonical={...row,external_accounting_recorded:true};
 assert.deepEqual(pb2145MergeConfirmed([canonical,{id:'i'}],pending),[canonical,{id:'i'}]);assert.equal(pending.size,0);
});
test('final native financial shell, portal and manual confirmation are installed and integrity checked',()=>{
 const root='dist/web/lab-desktop-ui/',asset='assets/index-UIRefine-v655-r84.js',manual='photobridge-r1176-lab-finance.js';
 const ui=fs.readFileSync(root+asset,'utf8'),m=fs.readFileSync(root+manual,'utf8'),html=fs.readFileSync(root+'index.html','utf8');
 assert.equal(patchNativeFinance(ui),ui);assert.equal(patchManual(m),m);
 assert.match(ui,/B&&e\.jsxs\(PB2145FinanceDialog/);assert.match(ui,/ae&&e\.jsxs\(PB2145FinanceDialog/);
 assert(ui.includes("A.current?.closest('dialog.pb2145FinanceDialog')||document.body"));
 assert(ui.includes('pb2145PendingCorrections.current.set'));
 assert(m.includes('confirmation!==fingerprint'));assert(m.includes('if(saving)return;'));
 const region=m.slice(m.indexOf('function manual('),m.indexOf('const escape='));
 assert(!/\b(?:alert|confirm)\(/.test(region));
 assert(html.includes('nativeFinanceForms=r2145'));assert(html.includes('photobridge-r1176-lab-finance.js?v=r2145'));
 const manifest=JSON.parse(fs.readFileSync(root+'manifest.json','utf8'));
 for(const name of [asset,manual,'index.html']){
  const row=manifest.files.find(x=>x.name===name);
  assert(row);assert.equal(row.sha256,crypto.createHash('sha256').update(fs.readFileSync(root+name)).digest('hex'));
 }
});
