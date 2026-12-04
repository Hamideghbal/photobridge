import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patch2186Server,patch2186Portal} from './enable-r2186-equipment-finance.mjs';
const read=p=>fs.readFileSync(p,'utf8');
test('equipment statement preserves opening, credits/debits, ending and detail rows without double counting',()=>{
 const ctx=vm.createContext({window:{},document:{readyState:'loading',addEventListener(){}},isoToJalaliInput:s=>s});
 vm.runInContext(read('dist/web/photobridge-r2186-equipment-finance.js'),ctx);
 const cache={openingBalance:800,rows:[{id:'one',direction:'debit',amount:400,entry_type:'booking_charge',booking_id:'b',entry_date:'2026-12-01',items:[{title:'Camera',quantity:1,subtotal:400}]},{id:'two',direction:'credit',amount:1400,entry_type:'payment',entry_date:'2026-12-02'}]};
 const m=ctx.window.pb2186.statementModel(cache);
 assert.equal(m.opening,800);assert.equal(m.debit,400);assert.equal(m.credit,1400);assert.equal(m.ending,-200);
 assert.equal(m.rows[0].running,-200);assert.equal(m.rows[1].running,1200);
 const html=ctx.window.pb2186.statementHtml(cache,{name:'<test>',mobile:'0912'},[{booking_id:'b',invoice_number:'123'}],'Shop',true);
 for(const label of ['مانده اول دوره','جمع بدهکار','جمع بستانکار','مانده پایان دوره','شماره سند','باقیمانده','#123','Camera','&lt;test&gt;'])assert(html.includes(label),label);
 assert(!ctx.window.pb2186.statementHtml(cache,{},[],'Shop',false).includes('Camera'));
 const receipt=ctx.window.pb2186.receiptMarkup([{id:'one',entry_type:'payment',payment_method:'cash',amount:400,photographer_name:'test'},{id:'two',entry_type:'payment',booking_id:'b',amount:500,external_accounting_recorded:true}]);
 assert(receipt.includes('نقدی'));assert(receipt.includes('ثبت‌شده در حسابداری'));assert.equal(receipt.split('data-r2186-correct=').length,2);
});
test('final portal includes new scoped assets and the desktop manifest contains matching files',()=>{
 const p=read('dist/api/equipment-rental-portal.html'),s=read('dist/api/server.js'),helper=read('scripts/r2186-equipment-receipts-server.js.txt');
 assert.equal(patch2186Portal(p),p);assert.equal(patch2186Server(s,helper),s);
 assert.equal(p.split('photobridge-r2186-equipment-finance.js?v=r2186').length,2);
 assert(p.includes('id="pb2187EquipmentFinanceRuntime"'));assert(p.includes('id="pb2187EquipmentFinanceStyle"'));
 assert(p.includes('photobridge-r1442-store-finance.js?v=r1442&r2187'));
 const manifest=JSON.parse(read('dist/web/desktop-ui/manifest.json'));
 for(const name of ['photobridge-r2186-equipment-finance.js','photobridge-r2186-equipment-finance.css','equipment-rental-portal.html'])assert(manifest.files.some(x=>x.name===name),name);
 assert.match(helper,/e\.shop_id=\$1/);assert.match(helper,/document_type='receipt'/);assert.match(helper,/FOR UPDATE/);assert.match(helper,/receipt_correction_of/);assert.match(helper,/row\.booking_id\|\|row\.manual_invoice_id/);
 assert.match(read('dist/web/photobridge-r2186-equipment-finance.css'),/repeat\(4,minmax\(0,1fr\)\)/);
});
test('receipt list and mark API require a valid shop, apply scoped date filters and reject cross-shop ids',async()=>{
 const calls=[],id='11111111-1111-4111-8111-111111111111',shopId='22222222-2222-4222-8222-222222222222';let allowed=true,found=true,category='equipment_rental_sale';
 const ctx=vm.createContext({equipmentRentalCurrentShop:async()=>allowed?{id:shopId,business_category:category}:null,pb2180EnsureSchema:async()=>{},ensureExternalAccountingMarksSchema:async()=>{},equipmentRentalDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null,pool:{query:async(sql,args)=>{calls.push({sql,args});return {rows:[],rowCount:found?1:0}}},bodyJson:async()=>({recorded:true}),audit:async()=>{},sendJson:(r,status,value)=>{r.status=status;r.value=value}});
 vm.runInContext(read('scripts/r2186-equipment-receipts-server.js.txt'),ctx);
 const run=async(method,path)=>{const res={};await ctx.pb2186ReceiptsRoute({method},res,new URL('https://test'+path),{userId:'actor'});return res};
 const root='/api/rental/accounting/receipts';
 assert.equal((await run('GET',root+'?photographerId='+id+'&from=2026-12-01&to=2026-12-04')).status,200);
 const query=calls.find(x=>x.sql.includes('LIMIT 101'));
 assert.deepEqual(Array.from(query.args),[shopId,id,'2026-12-01','2026-12-04',0]);
 assert.equal((await run('GET',root+'?from=2026-12-04&to=2026-12-01')).status,400);
 found=false;assert.equal((await run('POST',root+'/'+id+'/mark')).status,404);
 found=true;assert.equal((await run('POST',root+'/'+id+'/mark')).status,200);
 assert(calls.some(x=>x.sql.includes("VALUES('rental',$1,'receipt'")&&x.args[0]===shopId));
 for(const value of ['equipment_rental','equipment_sale','']){category=value;assert.equal((await run('GET',root)).status,200)}
 category='frame_chassis';assert.equal((await run('GET',root)).status,403);
 allowed=false;assert.equal((await run('GET',root)).status,403);
});

test('equipment receipts retain full overpayments and post discounts as unlinked account credits',async()=>{
 const source=read('dist/api/server.js');
 const start=source.indexOf("    if (req.method === 'POST' && (url.pathname === '/api/rental/accounting/entries' ||");
 const stop=source.indexOf("    if (req.method === 'POST' && url.pathname === '/api/rental/accounting/settlement-sms')",start);
 assert(start>=0&&stop>start,'built accounting entry route missing');
 const route=vm.runInNewContext('(async (req,res,url,a)=>{'+source.slice(start,stop)+'})',{
  equipmentRentalCurrentShop:async()=>({id:'shop',business_category:category}),
  ensureEquipmentRentalV620Schema:async()=>{},
  bodyJson:async()=>payload,
  equipmentRentalMoney:Number,
  equipmentRentalDate:value=>value,
  crypto:{randomUUID:()=> 'entry'},
  pool:{
   query:async()=>({rowCount:1}),
   connect:async()=>({
    async query(sql,args){
     if(sql.includes('FROM equipment_rental_invoices'))return {rowCount:1,rows:[{id:invoiceId,booking_id:'booking',photographer_id:owner,total_amount:10000}]};
     if(sql.includes('FILTER(WHERE'))return {rows:[{paid:2000,discounted:0}]};
     if(sql.includes('INSERT INTO equipment_rental_accounting_entries'))writes.push(Array.from(args));
     return {rows:[]};
    },
    release(){}
   })
  },
  audit:async()=>{},
  sendJson:(res,status,body)=>Object.assign(res,{status,body})
 });
 const uid='11111111-1111-4111-8111-111111111111';
 const invoiceId='33333333-3333-4333-8333-333333333333';
 const writes=[];
 let category='equipment_rental_sale',owner=uid,payload;
 const send=async(path,body)=>{
  payload={photographerId:uid,entryDate:'2026-12-04',...body};
  const res={};
  await route({method:'POST'},res,new URL('https://test/api/rental/accounting/'+path),{userId:'actor'});
  return res;
 };
 const paid=await send('invoice-payment',{kind:'payment',amount:12000,invoiceId});
 assert.equal(paid.status,201);
 assert.equal(paid.body.remaining,0);
 assert.deepEqual(writes[0].slice(2,7),[uid,'booking','payment','credit',12000]);

 const discount=await send('entries',{kind:'credit',amount:500,note:'تخفیف حساب · نمونه'});
 assert.equal(discount.status,201);
 assert.deepEqual(writes[1].slice(2,8),[uid,null,'adjustment_credit','credit',500,'تخفیف حساب · نمونه']);
 assert.equal((await send('invoice-payment',{kind:'payment',amount:12000})).status,400);
 owner=invoiceId;
 assert.equal((await send('invoice-payment',{kind:'payment',amount:12000,invoiceId})).status,409);
 category='frame_chassis';
 assert.equal((await send('invoice-payment',{kind:'payment',amount:12000,invoiceId})).status,403);
 assert.equal(writes.length,2);
});
