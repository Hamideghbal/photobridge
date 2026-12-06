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
