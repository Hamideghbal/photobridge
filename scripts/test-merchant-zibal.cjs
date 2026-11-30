const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');
const {randomUUID}=require('node:crypto');
const {PGlite}=require(process.env.PB_PGLITE_PATH||'@electric-sql/pglite');

async function fixture(){
 const db=new PGlite();
 await db.exec(`CREATE TABLE labs(id uuid PRIMARY KEY,service_only boolean DEFAULT false,suspended boolean DEFAULT false);
  CREATE TABLE equipment_rental_shops(id uuid PRIMARY KEY,deleted_at timestamptz);
  CREATE TABLE equipment_rental_bookings(id uuid PRIMARY KEY);
  CREATE TABLE platform_settings(key text PRIMARY KEY,value jsonb,updated_at timestamptz)`);
 const migration=fs.readFileSync('migrations/2078_merchant_zibal.sql','utf8');
 await db.exec(migration);
 await db.exec(migration);
 return db;
}
const labId=randomUUID(),shopId=randomUUID(),customerId=randomUUID();
const origin='https://photobridge.ir';
const load=()=>import('../dist/api/merchant-zibal.js');
const encrypt=value=>'encrypted:'+value;
const decrypt=value=>value.replace(/^encrypted:/,'');

test('platform settings isolate each owner and return no merchant credential',async()=>{
 const db=await fixture();
 try{
  const {handleMerchantZibalSettings,merchantZibalSettings}=await load();
  await db.query('INSERT INTO labs(id) VALUES($1)',[labId]);
  await db.query('INSERT INTO equipment_rental_shops(id) VALUES($1)',[shopId]);
  async function settings(kind,id,method,body,role='platform_admin',requestOrigin=origin){
   const res={};
   await handleMerchantZibalSettings({method,headers:{origin:requestOrigin}},res,
    new URL(origin+'/api/admin/merchant-zibal/'+kind+'/'+id),{role,userId:customerId},{
     pool:db,encrypt,publicOrigin:origin,requireRole:(actor,required)=>actor.role===required,
     bodyJson:async()=>body,sendJson:(r,status,data)=>Object.assign(r,{status,data}),audit:async()=>{}
    });
   return res;
  }
  assert.equal((await settings('lab',labId,'PUT',{enabled:true})).status,409);
  assert.equal((await settings('lab',labId,'PUT',{enabled:true,merchant:'merchant-lab'},'lab_admin')).status,403);
  assert.equal((await settings('lab',labId,'PUT',{enabled:true,merchant:'merchant-lab'},'platform_admin','https://example.org')).status,403);
  for(const [kind,id] of [['lab',labId],['shop',shopId]]){
   const response=await settings(kind,id,'PUT',{enabled:true,merchant:'merchant-'+kind});
   assert.deepEqual(response.data,{enabled:true,configured:true});
   assert.deepEqual((await settings(kind,id,'GET')).data,{enabled:true,configured:true,reviews:[],canEnable:true});
  }
  assert.equal((await merchantZibalSettings(db,'lab',labId)).encryptedMerchant,'encrypted:merchant-lab');
  assert.equal((await merchantZibalSettings(db,'shop',shopId)).encryptedMerchant,'encrypted:merchant-shop');
  await settings('lab',labId,'PUT',{enabled:false});
  assert.equal((await merchantZibalSettings(db,'lab',labId)).enabled,false);
  assert.equal((await merchantZibalSettings(db,'shop',shopId)).enabled,true);
  assert.equal((await settings('lab',labId,'PUT',{enabled:true})).status,200);
  const ownRes={};
  const ownUrl=new URL(origin+'/api/lab/merchant-zibal');
  await handleMerchantZibalSettings({method:'PUT',headers:{origin}},ownRes,ownUrl,{role:'lab_admin',labId,userId:customerId},{
   pool:db,encrypt,publicOrigin:origin,resolveOwner:(actor,kind)=>kind==='lab'&&actor.role==='lab_admin'?actor.labId:null,
   bodyJson:async()=>({merchant:'replacement-for-lab',ownerId:shopId,enabled:true}),
   sendJson:(r,status,data)=>Object.assign(r,{status,data}),audit:async()=>{}
  });
  assert.equal(ownRes.status,200);
  assert.deepEqual(await merchantZibalSettings(db,'lab',labId),{enabled:false,encryptedMerchant:'encrypted:replacement-for-lab'});
  assert.deepEqual(await merchantZibalSettings(db,'shop',shopId),{enabled:true,encryptedMerchant:'encrypted:merchant-shop'});

 }finally{await db.close();}
});

test('verified amounts and reference IDs drive idempotent settlement and exception review',async()=>{
 const db=await fixture();
 try{
  const {beginMerchantZibal,merchantZibalCheckout,verifyMerchantZibal}=await load();
  const gatewayRequest=async(endpoint,input)=>{
   assert.equal(endpoint,'request');
   assert.equal(input.merchant,'lab-token');
   assert.equal(input.amount,150000);
   assert.equal(new URL(input.callbackUrl).searchParams.get('id'),input.orderId);
   return {result:100,trackId:'10203040'};
  };
  const payment=await beginMerchantZibal(db,{
   kind:'lab',ownerId:labId,customerId,targetId:randomUUID(),amount:15000,multiplier:10,
   settings:{enabled:true,encryptedMerchant:encrypt('lab-token')},gateway:gatewayRequest,decrypt,publicOrigin:origin
  });
  assert.equal(merchantZibalCheckout(payment).paymentUrl,'https://gateway.zibal.ir/start/10203040');
  const pool={query:db.query.bind(db),connect:async()=>({query:db.query.bind(db),release(){}})};
  let applications=0,notices=0;
  const gateway=async(endpoint,payload)=>{
   assert.equal(payload.merchant,'lab-token');
   assert.equal(payload.trackId,'10203040');
   return {result:100,status:1,orderId:payment.id,amount:150000,refNumber:'1234'};
  };
  const verify={pool,trackId:payment.track_id,id:payment.id,gateway,decrypt,apply:async(_client,row)=>{
   assert.equal(row.target_id,payment.target_id);applications++;return true;
  },onPaid:()=>{notices++;}};
  assert.equal(await verifyMerchantZibal({...verify,trackId:'999'}),'unverified');
  assert.equal(await verifyMerchantZibal(verify),'paid');
  assert.equal(await verifyMerchantZibal(verify),'paid');
  assert.equal(applications,1);
  assert.equal(notices,1);

  const shopPayment=await beginMerchantZibal(db,{
   kind:'shop',ownerId:shopId,customerId,targetId:randomUUID(),requestId:randomUUID(),amount:2000,multiplier:10,
   settings:{enabled:true,encryptedMerchant:encrypt('shop-token')},gateway:async()=>({result:100,trackId:'30405060'}),decrypt,publicOrigin:origin
  });
  const shopVerify={...verify,id:shopPayment.id,trackId:shopPayment.track_id,gateway:async()=>({result:100,status:1,orderId:shopPayment.id,amount:20000}),apply:async()=>false};
  assert.equal(await verifyMerchantZibal(shopVerify),'needs_review');
  assert.equal(await verifyMerchantZibal(shopVerify),'needs_review');

  const mismatch=await beginMerchantZibal(db,{
   kind:'lab',ownerId:labId,customerId,targetId:randomUUID(),amount:2000,multiplier:10,
   settings:{enabled:true,encryptedMerchant:encrypt('lab-token')},gateway:async()=>({result:100,trackId:'30405061'}),decrypt,publicOrigin:origin
  });
  assert.equal(await verifyMerchantZibal({...verify,id:mismatch.id,trackId:mismatch.track_id,
   gateway:async()=>({result:100,status:1,orderId:mismatch.id,amount:19000})}),'needs_review');
  assert.equal(applications,1);
 }finally{await db.close();}
});

test('settlement applies only to the matching prepaid invoice and an available rental reservation',async()=>{
 const db=await fixture();
 try{
  await db.exec(`CREATE TABLE orders(id uuid PRIMARY KEY,lab_id uuid,customer_id uuid,settlement_mode text,status text,payment_status text,updated_at timestamptz);
   CREATE TABLE invoices(id uuid PRIMARY KEY,lab_id uuid,customer_id uuid,order_id uuid,total bigint);
   CREATE TABLE finance_payments(invoice_id uuid,amount bigint);
   ALTER TABLE equipment_rental_shops ADD COLUMN rental_enabled boolean DEFAULT true;
   ALTER TABLE equipment_rental_bookings ADD COLUMN shop_id uuid,ADD COLUMN photographer_id uuid,
    ADD COLUMN status text,ADD COLUMN total_amount bigint,ADD COLUMN rental_start date,ADD COLUMN rental_end date,
    ADD COLUMN payment_status text,ADD COLUMN paid_at timestamptz,ADD COLUMN updated_at timestamptz;
   CREATE TABLE equipment_rental_booking_items(booking_id uuid,item_id uuid,quantity int);
   CREATE TABLE equipment_rental_accounting_entries(shop_id uuid,photographer_id uuid,booking_id uuid,
    entry_type text,direction text,amount bigint,description text,entry_date date,created_by uuid)`);
  const orderId=randomUUID(),invoiceId=randomUUID();
  await db.query("INSERT INTO orders VALUES($1,$2,$3,'prepaid','awaiting_payment','awaiting_receipt',now())",[orderId,labId,customerId]);
  await db.query('INSERT INTO invoices VALUES($1,$2,$3,$4,5000)',[invoiceId,labId,customerId,orderId]);
  const server=fs.readFileSync('dist/api/server.js','utf8');
  const adapters=server.slice(server.indexOf('async function merchantLabInvoice('),server.indexOf('const merchantZibalVerification'));
  let inStock=false;
  const apply=new Function('recordInvoicePayment','statusEvent','equipmentRentalShopSubscriptionActive',
   'equipmentRentalDate','equipmentRentalAvailability','equipmentRentalRecordBookingCharge',
   'equipmentRentalEnsurePhotographerLink',adapters+'return applyMerchantZibal;')(
   (c,p)=>c.query('INSERT INTO finance_payments VALUES($1,$2)',[p.invoiceId,p.amount]),async()=>{},
   shop=>Boolean(shop),String,async()=>({available:inStock}),async()=>{},async()=>{});
  const labPayment={kind:'lab',owner_id:labId,customer_id:customerId,target_id:orderId,amount:5000,track_id:'10'};
  assert.equal(await apply(db,{...labPayment,customer_id:randomUUID()}),false);
  assert.equal(await apply(db,{...labPayment,amount:4999}),false);
  await db.query("UPDATE orders SET settlement_mode='ledger' WHERE id=$1",[orderId]);
  assert.equal(await apply(db,labPayment),false);
  await db.query("UPDATE orders SET settlement_mode='prepaid' WHERE id=$1",[orderId]);
  assert.equal(await apply(db,labPayment),true);
  assert.equal(await apply(db,labPayment),false);
  assert.equal((await db.query('SELECT count(*)::int n FROM finance_payments')).rows[0].n,1);

  const bookingId=randomUUID();
  await db.query('INSERT INTO equipment_rental_shops(id) VALUES($1)',[shopId]);
  await db.query(`INSERT INTO equipment_rental_bookings(id,shop_id,photographer_id,status,total_amount,rental_start,rental_end,payment_status,merchant_hold_until)
   VALUES($1,$2,$3,'payment_pending',4000,current_date+1,current_date+2,'awaiting_payment',now()+interval '20 minutes')`,[bookingId,shopId,customerId]);
  const shopPayment={kind:'shop',owner_id:shopId,customer_id:customerId,target_id:bookingId,amount:4000,track_id:'20'};
  assert.equal(await apply(db,shopPayment),false);
  assert.equal((await db.query('SELECT status FROM equipment_rental_bookings WHERE id=$1',[bookingId])).rows[0].status,'payment_pending');
  inStock=true;
  assert.equal(await apply(db,shopPayment),true);
  assert.equal(await apply(db,shopPayment),false);
  assert.equal((await db.query('SELECT status FROM equipment_rental_bookings WHERE id=$1',[bookingId])).rows[0].status,'reserved');
  assert.equal((await db.query('SELECT count(*)::int n FROM equipment_rental_accounting_entries')).rows[0].n,1);
 }finally{await db.close();}
});
