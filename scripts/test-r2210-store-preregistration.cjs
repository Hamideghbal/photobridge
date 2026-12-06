const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {PGlite}=require(process.env.PB_PGLITE_PATH||'@electric-sql/pglite');
const server=fs.readFileSync('dist/api/server.js','utf8');
function source(name){
 const start=server.indexOf('async function '+name+'(');
 const end=server.indexOf('\nasync function ',start+1);
 assert(start>=0&&end>start);
 return server.slice(start,end);
}

test('office preregistration is shop-scoped and stays inactive until verified acceptance',async()=>{
 const pg=new PGlite();
 const db={async query(sql,params){const q=await pg.query(sql,params);return {...q,rowCount:q.rows.length}}};
 try{
  await pg.exec(`
   CREATE TABLE users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text,mobile text UNIQUE,password_hash text,platform_role text,active boolean,photographer_enabled boolean);
   CREATE TABLE equipment_rental_shop_memberships(shop_id uuid,user_id uuid REFERENCES users(id),role text,active boolean NOT NULL,updated_at timestamptz DEFAULT now(),UNIQUE(shop_id,user_id,role));
   CREATE TABLE bookings(shop_id uuid,photographer_id uuid REFERENCES users(id));
  `);
  await pg.exec(fs.readFileSync('migrations/2210_store_office_preregistration.sql','utf8'));
  const identity=async (db,mobile)=>(await db.query('SELECT * FROM users WHERE mobile=$1',[mobile])).rows[0];
  const {equipmentRentalEnsurePhotographerPreRegistration:add,equipmentRentalEnsurePhotographerLink:link}=
   new Function('photographerIdentityByMobile','normalizeMobile','passwordHash','crypto',
    source('equipmentRentalEnsurePhotographerLink')+'\n'+source('equipmentRentalEnsurePhotographerPreRegistration')+
    '\nreturn {equipmentRentalEnsurePhotographerPreRegistration,equipmentRentalEnsurePhotographerLink};'
   )(identity,x=>x,x=>x,require('node:crypto'));
  const mobile='09120000000',first=randomUUID(),second=randomUUID();
  const before=await add(db,first,mobile,'نام دفتر',{officeOnly:true});
  assert.equal(before.preRegistered,true);
  assert.equal((await add(db,first,mobile,'نام اصلاح‌شده',{officeOnly:true})).id,before.id);
  assert.equal((await add(db,second,mobile,'نام فروشگاه دوم',{officeOnly:true})).id,before.id);
  await db.query('INSERT INTO bookings VALUES($1,$2)',[first,before.id]);
  const visibility=server.match(/const rentalBookingNotOfficePending = `([^`]+)`;/)[1];
  const visibleBookings=()=>db.query('SELECT b.* FROM bookings b WHERE b.photographer_id=$1 AND '+visibility,[before.id]);
  assert.equal((await visibleBookings()).rowCount,0);

  await link(db,first,before.id); // booking and invite issuance cannot activate the membership
  const get=async shop=>(await db.query('SELECT active,office_preregistration_name FROM equipment_rental_shop_memberships WHERE shop_id=$1',[shop])).rows[0];
  assert.deepEqual(await get(first),{active:false,office_preregistration_name:'نام اصلاح‌شده'});
  assert.equal((await identity(db,mobile)).photographer_enabled,false);
  await db.query("UPDATE users SET name='نام ثبت‌نامی',photographer_enabled=true WHERE id=$1",[before.id]);
  await link(db,first,before.id,{confirmedInvite:true});
  assert.deepEqual(await get(first),{active:true,office_preregistration_name:null});
  assert.equal((await visibleBookings()).rowCount,1);
  assert.deepEqual(await get(second),{active:false,office_preregistration_name:'نام فروشگاه دوم'});
  assert.equal((await db.query('SELECT u.name FROM bookings b JOIN users u ON u.id=b.photographer_id WHERE b.shop_id=$1',[first])).rows[0].name,'نام ثبت‌نامی');
  assert.equal((await add(db,first,mobile,'نباید جایگزین شود',{officeOnly:true})).alreadyConnected,true);
 }finally{await pg.close()}
});

test('collaboration honors reach without granting access to another inviter-only shop',async()=>{
 const {reachAllows}=await import('../dist/api/equipmentShopPolicy.js');
 const shop={active:true,rental_enabled:true,rental_reach:{mode:'all'}};
 let visible=true;
 let location={province:'آذربايجان شرقی',city:'تبريز'};
 const db={query:async sql=>sql.includes('admin_mobile_viewer')?{rowCount:Number(visible),rows:[{}]}:
  sql.includes('photographer_profiles')?{rows:[location]}:{rows:[shop]}};
 const can=new Function('ensureEquipmentRentalV727Schema','equipmentRentalShopSubscriptionActive','testAccountSql','adminMobileViewerSql','testAccountVisibleSql','isProductionShop','photographerInitialInviteType','equipmentRentalInvitedShopIds','reachAllows',
  source('equipmentRentalPhotographerCanDiscoverShop')+'\nreturn equipmentRentalPhotographerCanDiscoverShop;'
 )(async()=>{},row=>row.active,()=>'',()=>'',()=>'',()=>false,async()=>'rental',async()=>[],reachAllows);
 assert.equal(await can(db,'photo','shop'),false);
 assert.equal(await can(db,'photo','shop','rental',{collaboration:true}),true);
 shop.rental_reach={mode:'selected',provinces:['آذربایجان شرقی']};
 assert.equal(await can(db,'photo','shop','rental',{collaboration:true}),true);
 shop.rental_reach={mode:'selected',cities:['آذربایجان شرقی/تبریز']};
 assert.equal(await can(db,'photo','shop','rental',{collaboration:true}),true);
 location={province:'تهران',city:'تهران'};
 assert.equal(await can(db,'photo','shop','rental',{collaboration:true}),false);
 shop.rental_reach={mode:'all'};
 visible=false;
 assert.equal(await can(db,'photo','shop','rental',{collaboration:true}),false);
});


test('R2211 Karaj collaboration uses the same canonical reach policy for directory and authenticated request',async()=>{
 const {reachAllows,collaborationReach}=await import('../dist/api/equipmentShopPolicy.js');
 const shop={active:true,activation_status:'approved',rental_enabled:true,sale_enabled:false,province:'البرز',city:'کرج',rental_reach:{mode:'local'}};
 let viewer={province:'استان البرز',city:'شهر كرج'},visible=true;
 const available=s=>s.active&&s.activation_status==='approved'&&!s.suspended;
 const db={query:async(sql,params)=>{
  if(sql.includes('photographer_profiles'))return {rows:[viewer]};
  assert.match(sql,/s\.deleted_at IS NULL/);
  assert.deepEqual(params,['shop','photo']);
  return {rows:visible?[shop]:[]};
 }};
 const decide=new Function('ensureEquipmentRentalV727Schema','testAccountVisibleSql','equipmentRentalShopSubscriptionActive','collaborationReach',
  source('equipmentRentalCollaborationDecision')+'\nreturn equipmentRentalCollaborationDecision;'
 )(async()=>{},()=> 'true',available,collaborationReach);
 async function check(allowed,reason=null){
  const expected={allowed,reason};
  assert.deepEqual(collaborationReach(shop,viewer,available(shop)),expected);
  assert.deepEqual(await decide(db,'photo','shop'),expected);
 }
 await check(true);
 shop.rental_reach={mode:'selected',cities:['استان البرز/شهر کرج']};
 await check(true);
 viewer={province:'البرز',city:'فردیس'};
 await check(false,'rental_shop_scope_forbidden');
 viewer={province:'البرز',city:''};
 await check(false,'rental_photographer_location_required');
 shop.rental_reach={mode:'selected',provinces:['البرز']};
 await check(true);
 shop.activation_status='requested';
 await check(false,'rental_shop_unavailable');
 shop.activation_status='approved';visible=false;
 assert.deepEqual(await decide(db,'photo','shop'),{allowed:false,reason:'rental_shop_unavailable'});
 assert.equal(reachAllows({active:true,rental_reach:{mode:'local'},province:'چهارمحال و بختیاری',city:'شهرکرد'},'rental',{province:'چهارمحال و بختیاری',city:'کرد'}),false);
 const requestRoute=server.slice(server.indexOf("const customerRentalMembershipProfile="),server.indexOf("if (req.method === 'GET' && url.pathname === '/api/customer/equipment-rental/finance')"));
 assert.equal(requestRoute.split('equipmentRentalCollaborationDecision(pool,a.userId,shopId)').length,3);
 assert.match(server,/canRequestCollaboration:cooperation\.allowed,collaborationBlockedReason:cooperation\.reason/);
 const html=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 assert.match(html,/s\.canRequestCollaboration===false/);
 assert.match(html,/rental_photographer_location_required/);
});
