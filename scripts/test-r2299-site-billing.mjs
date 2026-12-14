import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import vm from 'node:vm'
import {randomUUID} from 'node:crypto'
import {validateRates,manageSiteRates,siteQuote,siteRates,checkoutSite} from '../dist/api/site-billing.js'
const read=file=>readFileSync(file,'utf8')
const rates={labSetup:400,labMonthly:50,shopSetup:800,shopMonthly:100}
const zero={labSetup:0,labMonthly:0,shopSetup:0,shopMonthly:0}
const server=read('dist/api/server.js')
const require=createRequire(import.meta.url)
const {PGlite}=require(process.env.PB_PGLITE_PATH||'@electric-sql/pglite')
const discount=server.slice(server.indexOf('function entityDiscountPercent('),server.indexOf('function rentalShopActionBlocked('))
const discountFn=vm.runInNewContext(discount+';applySpecialDiscount',{moneyAmount:x=>Math.max(0,Math.round(Number(x||0)))})
test('site fees remain outside the application discount',()=>{
 for(const pct of [0,20,20.01,30,75.5,100]){
  const result=discountFn(10000,true,0,pct)
  const q=siteQuote({setup:800,monthly:100},3,result.amount)
  assert.equal(q.price,10000-Math.round(100*pct)+1100)
 }
 for(const bad of [null,-1,0.1,'100',1e13,Infinity])assert.equal(validateRates({...rates,shopSetup:bad}),null)
 assert.deepEqual(validateRates(zero),zero)
})
test('admin discount PATCH, role checks, site activation, historical exemptions and single charge',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 const id=randomUUID(),prior=randomUUID()
 await db.exec(`
 CREATE TABLE platform_settings(key text PRIMARY KEY,value jsonb,updated_at timestamptz);
 CREATE TABLE equipment_rental_shops(id uuid PRIMARY KEY,subscription_discount_amount bigint DEFAULT 10,updated_at timestamptz,deleted_at timestamptz);
 CREATE TABLE labs(id uuid PRIMARY KEY);
 CREATE TABLE equipment_store_domains(shop_id uuid,active boolean,verified_at timestamptz,routed_at timestamptz,released_at timestamptz);
 CREATE TABLE subscription_renewals(lab_id uuid,status text);
 CREATE TABLE equipment_rental_subscription_renewals(shop_id uuid,status text);
 INSERT INTO labs VALUES('${id}'),('${prior}');
 INSERT INTO equipment_rental_shops(id) VALUES('${id}'),('${prior}');
 INSERT INTO equipment_store_domains VALUES('${prior}',true,now(),now(),NULL);
 INSERT INTO platform_settings VALUES('lab_optional_features:${prior}','{"siteEnabled":true}',now());
 `)
 await db.exec(read('migrations/174_admin_entity_subscription_discount_percent.sql'))
 await assert.rejects(db.query('UPDATE equipment_rental_shops SET subscription_discount_percent=37.25'),{code:'23514'})
 for(let i=0;i<2;i++)await db.exec(read('migrations/2299a_store_discount.sql'))
 const start=server.indexOf('const adminRentalShop = url.pathname.match(')
 const cut=server.indexOf('\n        }',server.indexOf("console.error('[admin-store-discount-save]'",start))
 assert.ok(start>0&&cut>start)
 const route=discount+'; (async()=>{'+server.slice(start,cut+10)+'\n}})()'
 const sendJson=(res,status,body)=>({status,body})
 const patch=(value,role='platform_admin')=>vm.runInNewContext(route,{
  pool:db,req:{method:'PATCH'},url:{pathname:'/api/admin/equipment-rental/shops/'+id},
  a:{userId:id},requireRole:(_,wanted)=>role===wanted,res:{},sendJson,bodyJson:async()=>({subscriptionDiscountPercent:value}),
  ensureActivationWorkflowRuntimeSchema:async()=>{},normalizeDigits:s=>s.replace(/[۰-۹٠-٩]/g,d=>d.charCodeAt(0)&15),audit:async()=>{},console
 })
 assert.equal((await patch(35,'shop_admin')).status,403)
 for(const v of ['','-1',100.01,7.123,null])assert.equal((await patch(v)).status,400)
 for(const v of [0,20.01,100,'۳۷٫۲۵'])assert.equal((await patch(v)).status,200)
 const saved=(await db.query('SELECT * FROM equipment_rental_shops WHERE id=$1',[id])).rows[0]
 assert.equal(Number(saved.subscription_discount_percent),37.25)
 assert.equal(Number(saved.subscription_discount_amount),0)
 const migration=read('migrations/2299b_site_billing.sql')
 await db.exec(migration)
 const deps={pool:db,bodyJson:async()=>({rates,previous:zero}),sendJson,audit:async()=>{},publicOrigin:'https://photobridge.ir'}
 const save=(platformRole,origin)=>manageSiteRates({method:'PUT',headers:{'content-type':'application/json',origin}},{setHeader(){}},{platformRole,userId:id},deps)
 assert.equal((await save('user')).status,403)
 assert.equal((await save('platform_admin','https://other.test')).status,403)
 assert.equal((await save('platform_admin')).status,200)
 assert.equal((await save('platform_admin')).status,409)
 for(const kind of ['lab','shop']){
  assert.equal(siteQuote(await siteRates(db,kind,id),3,1000).price,1000)
  assert.equal(siteQuote(await siteRates(db,kind,prior),3,1000).price,1000+3*rates[kind+'Monthly'])
 }
 await db.exec(`INSERT INTO platform_settings VALUES('lab_optional_features:${id}','{"siteEnabled":true}',now());
 INSERT INTO equipment_store_domains VALUES('${id}',true,now(),now(),NULL),('${id}',true,now(),now(),NULL)`)
 await db.exec(migration)
 for(const kind of ['lab','shop']){
  const table=kind==='lab'?'subscription_renewals':'equipment_rental_subscription_renewals'
  const total=1000+rates[kind+'Setup']+3*rates[kind+'Monthly']
  const checkout=expected=>checkoutSite(db,kind,id,{months:3},1000,expected)
  await assert.rejects(checkout(undefined),/subscription_price_changed/)
  await assert.rejects(checkout(1000),/subscription_price_changed/)
  assert.equal((await checkout(total)).price,total)
  const reserve=()=>db.query('INSERT INTO '+table+' VALUES($1,$2,$3,$4)',[id,'payment_pending',rates[kind+'Setup'],3*rates[kind+'Monthly']])
  await reserve()
  await assert.rejects(reserve(),{code:'23505'})
  await assert.rejects(checkout(total),/site_setup_pending/)
  await db.exec("UPDATE "+table+" SET status='payment_failed'")
  assert.equal((await checkout(total)).price,total)
  await reserve()
  await db.exec("UPDATE "+table+" SET status='approved' WHERE status='payment_pending'")
  assert.equal((await checkout(total-rates[kind+'Setup'])).site_setup_amount,0)
 }
 await db.exec("UPDATE equipment_store_domains SET released_at=now();UPDATE platform_settings SET value='{}' WHERE key LIKE 'lab_optional_features:%'")
 for(const kind of ['lab','shop'])assert.equal(siteQuote(await siteRates(db,kind,id),6,200).price,200)
})
test('final wallet code charges the total once and pays referral credit only on the app',async t=>{
 const {paySubscriptionFromWallet}=await import('../dist/api/lab-referrals.js')
 const db=new PGlite()
 t.after(()=>db.close())
 const labId=randomUUID(),inviter=randomUUID(),planId=randomUUID(),key=randomUUID(),userId=randomUUID()
 await db.exec(`
 CREATE TABLE labs(id uuid PRIMARY KEY,name text,active boolean,active_until timestamptz,updated_at timestamptz,subscription_discount_enabled boolean,subscription_discount_amount bigint,subscription_discount_percent numeric);
 CREATE TABLE subscription_plans(id uuid PRIMARY KEY,months integer,active boolean);
 CREATE TABLE subscription_renewals(id uuid PRIMARY KEY,lab_id uuid,plan_id uuid,months int,amount bigint,status text,payment_method text,list_amount bigint,plan_amount bigint,discount_percent numeric,special_discount_amount bigint,submitted_by uuid,submitted_at timestamptz,reviewed_at timestamptz,previous_active_until timestamptz,new_active_until timestamptz,review_note text,created_at timestamptz DEFAULT now(),site_setup_amount bigint NOT NULL,site_maintenance_amount bigint NOT NULL);
 CREATE TABLE platform_payments(lab_id uuid,lab_name text,renewal_id uuid,amount bigint,status text,source text,provider text,paid_at timestamptz,updated_at timestamptz);
 CREATE TABLE lab_service_wallets(lab_id uuid PRIMARY KEY,balance bigint,updated_at timestamptz);
 CREATE TABLE service_wallet_transactions(id serial,lab_id uuid,kind text,amount bigint,balance_after bigint,reference_type text,reference_id uuid,reference_key text,note text,created_by uuid,metadata jsonb);
 CREATE TABLE lab_referrals(inviter_lab_id uuid,referred_lab_id uuid,registered_at timestamptz);
 CREATE TABLE lab_referral_rewards(renewal_id uuid PRIMARY KEY,inviter_lab_id uuid,referred_lab_id uuid,paid_amount bigint,reward_amount bigint,wallet_transaction_id integer);
 INSERT INTO labs(id,name) VALUES('${labId}','Lab');
 INSERT INTO subscription_plans VALUES('${planId}',3,true);
 INSERT INTO lab_service_wallets(lab_id,balance) VALUES('${labId}',2000),('${inviter}',0);
 INSERT INTO lab_referrals VALUES('${inviter}','${labId}',now());
 `)
 const args={labId,planId,userId,key,expectedAmount:1250}
 const pricePlan=async()=>({listAmount:1000,planAmount:1000,discountPercent:0,specialDiscountAmount:300,amount:1250,...siteQuote({setup:400,monthly:50},3,700)})
 const pay=()=>db.transaction(tx=>paySubscriptionFromWallet(tx,args,{pricePlan,ensureWallet:async()=>{}}))
 assert.equal((await pay()).amount,1250)
 assert.equal((await pay()).replayed,true)
 const row=(await db.query('SELECT * FROM subscription_renewals')).rows[0]
 assert.equal(row.site_setup_amount,400)
 assert.equal(row.site_maintenance_amount,150)
 const balance=async id=>(await db.query('SELECT balance FROM lab_service_wallets WHERE lab_id=$1',[id])).rows[0].balance
 assert.equal(await balance(labId),750)
 assert.equal(await balance(inviter),70)
})
test('gateway and receipt handlers store both fee components and send only the quoted total',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 const owner=randomUUID(),userId=randomUUID(),planId=randomUUID()
 const columns=`id uuid primary key,plan_id uuid,months int,amount bigint,status text,submitted_by uuid,submitted_at timestamptz,previous_active_until timestamptz,payment_method text,gateway_provider text,gateway_order_id text,gateway_amount bigint,gateway_track_id text,gateway_result int,gateway_message text`
 await db.exec(`
 CREATE TABLE platform_settings(key text primary key,value jsonb,updated_at timestamptz);
 CREATE TABLE equipment_store_domains(shop_id uuid,active boolean,verified_at timestamptz,routed_at timestamptz,released_at timestamptz);
 CREATE TABLE labs(id uuid PRIMARY KEY,name text,subscription_discount_enabled boolean,subscription_discount_percent numeric,subscription_discount_amount bigint);
 CREATE TABLE users(id uuid,mobile text);
 CREATE TABLE subscription_plans(id uuid,name text,price bigint,months int,discount_percent numeric,active boolean);
 CREATE TABLE equipment_rental_subscription_plans(LIKE subscription_plans);
 CREATE TABLE subscription_renewals(${columns},lab_id uuid,list_amount bigint,plan_amount bigint,discount_percent numeric,special_discount_amount bigint,receipt_object_key text,receipt_name text,receipt_content_type text,receipt_bytes bigint);
 CREATE TABLE equipment_rental_subscription_renewals(${columns},shop_id uuid);
 CREATE TABLE platform_payments(lab_id uuid,lab_name text,renewal_id uuid unique,amount bigint,status text,source text,provider text,authority text,created_at timestamptz,updated_at timestamptz);
 INSERT INTO labs VALUES('${owner}','Lab',true,35,0);
 INSERT INTO users VALUES('${userId}','');
 INSERT INTO subscription_plans VALUES('${planId}','Plan',10000,3,0,true);
 INSERT INTO equipment_rental_subscription_plans SELECT * FROM subscription_plans;
 `)
 await db.exec(read('migrations/2299b_site_billing.sql'))
 await db.exec(`INSERT INTO platform_settings VALUES('website_pricing_v1','${JSON.stringify(rates)}',now()),('lab_optional_features:${owner}','{"siteEnabled":true}',now());
 INSERT INTO equipment_store_domains VALUES('${owner}',true,now(),now(),NULL)`)
 const pool={query:db.query.bind(db),connect:async()=>({query:db.query.bind(db),release(){}})}
 for(const [kind,route,indent] of [['lab','lab/subscription/zibal/request',8],['lab','lab/subscription/renewals/presign',8],['shop','rental/subscription/zibal/request',4],['shop','rental/subscription/renewals',4]]){
  const pathname='/api/'+route
  const start=server.indexOf("if (req.method === 'POST' && url.pathname === '"+pathname+"') {")
  assert.ok(start>0,route)
  const stop=server.indexOf('\n'+' '.repeat(indent)+'}\n',start)
  const code=server.slice(start,stop+indent+2)
  const expectedAmount=6500+rates[kind+'Setup']+3*rates[kind+'Monthly'],requests=[]
  const result=await vm.runInNewContext('(async()=>{'+code+'})()',{
   req:{method:'POST'},url:{pathname},res:{},a:{userId},labId:owner,pool,crypto:{randomUUID},audit:async()=>{},
   equipmentRentalCurrentShop:async()=>({id:owner,subscription_discount_percent:35}),
   zibalConfigured:true,ZIBAL_AMOUNT_MULTIPLIER:10,ZIBAL_MERCHANT:'test',ZIBAL_CALLBACK_URL:'https://example.test',normalizeMobile:String,
   zibalPost:async(action,payload)=>{requests.push(payload.amount);return {result:100,trackId:123}},
   bodyJson:async()=>({planId,expectedAmount,name:'receipt.jpg',bytes:123,contentType:'image/jpeg'}),
   sendJson:(res,status,body)=>({status,body}),getSubscriptionPricing:async()=>({monthlyPrice:1000}),
   planAmountFromBase:()=>({grossAmount:10000,planAmount:10000}),moneyAmount:Number,clampDiscount:Number,
   labReferralPrice:async(db,id,gross,net,original)=>original,applySpecialDiscount:discountFn,checkoutSite,
   uploadAvailable:true,storageConfigured:false,localStorageObjectKey:String,safeFileName:String
  })
  assert.equal(result.status,201,route+' '+JSON.stringify(result.body))
  const table=kind==='lab'?'subscription_renewals':'equipment_rental_subscription_renewals'
  const row=(await db.query('SELECT * FROM '+table+' WHERE id=$1',[result.body.renewalId||result.body.id])).rows[0]
  assert.equal(row.amount,expectedAmount)
  assert.equal(row.site_setup_amount,rates[kind+'Setup'])
  assert.equal(row.site_maintenance_amount,3*rates[kind+'Monthly'])
  assert.deepEqual(requests,route.includes('zibal')?[expectedAmount*10]:[])
  await db.query("UPDATE "+table+" SET status='payment_failed' WHERE id=$1",[row.id])
 }
})
