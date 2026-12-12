'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const helper=fs.readFileSync('scripts/r2272-photographer-notifications-server.js.txt','utf8');
const labA='11111111-1111-4111-8111-111111111111',labB='22222222-2222-4222-8222-222222222222',order='33333333-3333-4333-8333-333333333333',invoice='44444444-4444-4444-8444-444444444444';
const ctx=vm.createContext({URLSearchParams,pool:{query:async(sql,args)=>({rows:sql.includes('FROM labs')?[{name:args[0]===labA?'قصر عکس':'لابراتوار دوم'}]:[{mode:'album'}]})}});
vm.runInContext(helper,ctx);
test('R2272 two collaborating labs remain separate, use real names and exact order IDs',async()=>{
 const a=await ctx.pb2272Metadata('customer','order_status',{orderId:order},labA);
 const b=await ctx.pb2272Metadata('customer','order_status',{orderId:order},labB);
 assert.equal(a.labName,'قصر عکس');assert.equal(b.labName,'لابراتوار دوم');
 assert.match(a.targetUrl,/\/photographer\/album\/flow/);
 assert.equal(new URL(a.targetUrl,'https://example.test').searchParams.get('pbOrder'),order);
 assert.equal(new URL(b.targetUrl,'https://example.test').searchParams.get('pbLab'),labB);
 assert.match(ctx.pb2272Copy({title:'آماده تحویل',message:'متن'},a.labName).title,/^قصر عکس/);
});
test('R2272 exact invoice ID takes precedence over order ID only for invoice events',()=>{
 const data={labId:labA,orderId:order,invoiceId:invoice};
 assert.equal(new URL(ctx.pb2272Target('invoice_ready',data),'https://example.test').searchParams.get('pbInvoice2272'),invoice);
 assert.equal(new URL(ctx.pb2272Target('order_status',data),'https://example.test').searchParams.get('pbOrder'),order);
 assert.equal(ctx.pb2272Target('equipment_sale_status',data),'');
});
test('R2272 built worker, customer account isolation, exact scoped invoice and RTL are present',()=>{
 const server=fs.readFileSync('dist/api/server.js','utf8'),sw=fs.readFileSync('dist/web/photobridge-sw-v710.js','utf8'),ui=fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8'),html=fs.readFileSync('dist/web/index.html','utf8');
 assert.match(server,/WHERE i.id=\$1 AND i.lab_id=\$2 AND i.customer_id=\$3/);
 assert.match(server,/notifications:\s*await pb2272DecorateRows\(items\.rows\)/);
 assert.match(sw,/const visible=!customerLab/);assert.match(sw,/windows\.filter/);
 assert.match(ui,/function pb2272NotificationDetail/);assert.match(ui,/e.jsx\(jv,\{order:view.order/);assert.match(ui,/e.jsx\(Oc,\{role:'customer',invoice:view.invoice/);
 assert.match(html,/pb2272NotificationRTL/);assert.match(html,/text-align:right!important/);
});

test('R2272a preserves existing list filtering and labels only returned lab events',async()=>{
 const rows=[{id:'one',event_key:'order_status',title:'سفارش',metadata:{labId:labA,orderId:order}},{id:'two',event_key:'equipment_sale_status',title:'فروشگاه',metadata:{shopId:labB}}];
 const result=await ctx.pb2272DecorateRows(rows);
 assert.equal(result.length,2);
 assert.equal(result[1],rows[1]);
 assert.equal(new URL(result[0].metadata.targetUrl,'https://example.test').searchParams.get('pbLab'),labA);
});
