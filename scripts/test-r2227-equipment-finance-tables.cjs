'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
test('R2227 final equipment finance UI is identical on web and Windows',()=>{
 const portal=read('dist/api/equipment-rental-portal.html'),native='dist/web/desktop-ui/';
 assert.equal(portal,read(native+'equipment-rental-portal.html'));
 assert(portal.lastIndexOf('id="pb2227FinanceTables"')>portal.lastIndexOf('id="pb2216FinanceTheme"'));
 const m=JSON.parse(read(native+'manifest.json'));
 assert.equal(m.channel,'store');assert.equal(m.build,hash(JSON.stringify(m.files)));
 assert.equal(m.files.find(x=>x.name==='equipment-rental-portal.html').sha256,hash(Buffer.from(portal)));
 const css=read('scripts/r2227-equipment-finance-tables.css'),js=read('scripts/r2227-equipment-finance-tables.js');
 assert.match(css,/linear-gradient\(180deg,#e1eaff 0%,#d1dff6 100%\)/);
 assert.match(css,/position:sticky!important;top:0!important/);
 assert.match(css,/--pb2227-list-height/);
 assert.match(js,/#accountingBalances/);assert.match(js,/#pb2186Statement/);assert.match(js,/#pb855FinanceInvoices/);
 new Function(js);
});
