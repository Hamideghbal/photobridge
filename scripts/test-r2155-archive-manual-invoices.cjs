'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {patchServer,patchUi,pb2155DayCounts}=require('./r2155-archive-manual-invoices.cjs');
let PGlite;try{({PGlite}=require(process.env.PB_PGLITE_PATH||path.resolve('work/test-deps/node_modules/@electric-sql/pglite')))}catch(error){if(error.code!=='MODULE_NOT_FOUND'||process.env.PB_PGLITE_PATH)throw error;try{({PGlite}=require('@electric-sql/pglite'))}catch(fallback){if(fallback.code!=='MODULE_NOT_FOUND')throw fallback}}
test('production archive query scopes manual and cancelled invoices to lab; daily count fixture',async()=>{
 const server=fs.readFileSync('dist/api/server.js','utf8'),a=server.indexOf('async function archiveOrdersForLab('),b=server.indexOf('async function financeDocumentsForCustomer(',a);
 const load=new Function(server.slice(a,b)+'\nreturn archiveOrdersForLab')();
 const calls=[],db={query:async(sql,params)=>{calls.push({sql,params});return {rows:[]}}};
 await load(db,'lab');await load(db,'lab','customer');
 assert.equal(calls.length,2);
 for(const [index,flag] of ['TRUE','FALSE'].entries()){
  const {sql,params}=calls[index];assert(sql.includes("AND (o.status<>'cancelled' OR ("+flag+" AND i.id IS NOT NULL))"));assert(sql.includes("AND (COALESCE(o.source,'')<>'manual_invoice' OR ("+flag+" AND i.id IS NOT NULL))"));assert(params.includes('lab'));if(index)assert(params.includes('customer'));
 }
 const rows=Array.from({length:21},(_,i)=>({order_id:'o'+i,invoice_id:'i'+i,manual_invoice:i<19}));assert.deepEqual(pb2155DayCounts([...rows,rows[0],rows[20]]),{invoices:21,orders:2});
});
test('real archive SQL: 21 issued invoices including 19 manual, 2 photo orders, isolated lab/customer scope',{skip:PGlite?false:'PGlite not installed in production build; run with PB_PGLITE_PATH for database integration'},async()=>{
 const server=fs.readFileSync('dist/api/server.js','utf8'),a=server.indexOf('async function archiveOrdersForLab('),b=server.indexOf('async function financeDocumentsForCustomer(',a);
 const load=new Function(server.slice(a,b)+'\nreturn archiveOrdersForLab')();
 const d=new PGlite();
 try{
 await d.exec("CREATE TABLE users(id text,name text);CREATE TABLE labs(id text,name text);CREATE TABLE orders(id text,number int,mode text,status text,album_stage text,updated_at timestamptz,created_at timestamptz,printed_at timestamptz,walkin_customer_name text,customer_id text,lab_id text,source text);CREATE TABLE invoices(id text,order_id text,number int,total int,issued_at timestamptz,pdf_ready boolean);CREATE TABLE order_status_events(order_id text,status text,created_at timestamptz);CREATE TABLE order_files(id text,order_id text,original_state text,original_delete_after timestamptz);INSERT INTO users VALUES('customer','Studio');INSERT INTO labs VALUES('lab','Lab'),('foreign','Other');");
 for(let i=1;i<=21;i++){
 await d.query("INSERT INTO orders(id,number,mode,status,updated_at,created_at,customer_id,lab_id,source) VALUES($1,$2,'print','completed','2026-12-01T10:00:00Z','2026-12-01T09:00:00Z','customer','lab',$3)",['o'+i,i,i<=19?'manual_invoice':'photographer']);
 await d.query("INSERT INTO invoices VALUES($1,$2,$3,100,'2026-12-01T10:00:00Z',false)",['i'+i,'o'+i,i]);
 }
 await d.exec("INSERT INTO orders(id,number,mode,status,updated_at,created_at,customer_id,lab_id,source) VALUES('foreign',99,'print','completed','2026-12-01T10:00:00Z','2026-12-01T09:00:00Z','customer','foreign','manual_invoice');INSERT INTO invoices VALUES('foreign','foreign',99,100,'2026-12-01T10:00:00Z',false);");
 const rows=await load(d,'lab');assert.equal(rows.length,21);assert.deepEqual(pb2155DayCounts(rows),{invoices:21,orders:2});assert.equal(rows.filter(r=>r.manual_invoice).length,19);
 assert.equal((await load(d,'lab','customer')).length,2);assert.equal(patchServer(server),server);
 }finally{await d.close()}
});
test('calendar separates invoice and order counts; web and native omit print actions on manual invoice',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
 assert.equal(patchUi(ui),ui);assert(ui.includes('pb2155DayLabel(B.get(be)||[])'));assert(ui.includes('pb2155DayLabel(ae)'));assert(ui.includes('!pb2155IsManual(K)&&K.raw_order_status!=="cancelled"'));assert(ui.includes('فاکتور دستی #'));assert(html.includes('archiveManual=r2155'));
 }
});
