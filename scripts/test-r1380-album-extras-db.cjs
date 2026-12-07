const {test}=require('node:test'),assert=require('node:assert/strict'),{PGlite}=require(process.env.PB_PGLITE_PATH||'@electric-sql/pglite');
const {readFileSync}=require('node:fs');
const lab='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
async function setup(){const db=new PGlite();await db.exec(`CREATE TABLE labs(id uuid PRIMARY KEY);CREATE TABLE lab_album_extras(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),lab_id uuid REFERENCES labs(id),name text,price bigint,pricing_mode text,active boolean,sort_order int);CREATE TABLE cover_prices(price bigint);INSERT INTO cover_prices VALUES(900);`);await db.exec(readFileSync('migrations/2230_required_album_services.sql','utf8'));await db.query('INSERT INTO labs VALUES($1),($2)',[lab,other]);return {db,pool:{connect:async()=>({query:db.query.bind(db),release(){}})}};}
test('add, edit, per-spread pricing, delete and reload extras independently while preserving IDs and another lab',async()=>{const f=await setup();try{const {saveAlbumExtras}=await import('../dist/api/album-extras-editor.js');const own=await saveAlbumExtras({pool:f.pool,labId:lab,extras:[{id:'draft-1',name:'طلاکوب',price:25000,pricingMode:'flat'},{id:'draft-2',name:'لمینت',price:10000,pricingMode:'per_spread'}]});assert.equal(own.length,2);assert.equal(own[1].pricingMode,'per_spread');const theirs=await saveAlbumExtras({pool:f.pool,labId:other,extras:[{name:'خدمت دیگر',price:9,pricingMode:'flat'}]});const edited=await saveAlbumExtras({pool:f.pool,labId:lab,extras:[{...own[0],price:30000}]});assert.equal(edited.length,1);assert.equal(edited[0].id,own[0].id);assert.equal(edited[0].price,30000);assert.equal((await f.db.query('SELECT * FROM lab_album_extras WHERE lab_id=$1',[other])).rows[0].id,theirs[0].id);assert.equal((await f.db.query('SELECT price FROM cover_prices')).rows[0].price,900);await saveAlbumExtras({pool:f.pool,labId:lab,extras:[]});assert.equal((await f.db.query('SELECT * FROM lab_album_extras WHERE lab_id=$1',[lab])).rows.length,0);}finally{await f.db.close()}});
test('invalid amount or foreign service ID cannot partially overwrite own services',async()=>{const f=await setup();try{const {saveAlbumExtras}=await import('../dist/api/album-extras-editor.js');const own=await saveAlbumExtras({pool:f.pool,labId:lab,extras:[{name:'اصلی',price:10,pricingMode:'flat'}]});const theirs=await saveAlbumExtras({pool:f.pool,labId:other,extras:[{name:'دیگر',price:20,pricingMode:'flat'}]});for(const invalid of ['',-1,0.5,'NaN'])await assert.rejects(()=>saveAlbumExtras({pool:f.pool,labId:lab,extras:[{...own[0],price:invalid}]}),{message:'album_extra_invalid'});await assert.rejects(()=>saveAlbumExtras({pool:f.pool,labId:lab,extras:[{...own[0],price:999},{...theirs[0],name:'غیرمجاز'}]}),{message:'album_extra_not_found'});assert.equal(Number((await f.db.query('SELECT price FROM lab_album_extras WHERE id=$1',[own[0].id])).rows[0].price),10);}finally{await f.db.close()}});

test('required services are fixed, survive an older editor update and enter orders once',async()=>{
 const f=await setup();
 try{
  const {saveAlbumExtras,selectAlbumExtras}=await import('../dist/api/album-extras-editor.js');
  const [required,optional,inactive]=await saveAlbumExtras({pool:f.pool,labId:lab,extras:[
    {name:'بسته‌بندی',price:10000,pricingMode:'per_spread',required:true},
    {name:'طلاکوب',price:12000,pricingMode:'per_spread'},
    {name:'خدمت غیرفعال',price:5000,pricingMode:'flat',required:true,active:false}
  ]});
  assert.equal(required.required,true);
  assert.equal(required.pricingMode,'flat');
  assert.equal(optional.required,false);
  assert.deepEqual(selectAlbumExtras([required,optional,inactive],[]).map(row=>row.id),[required.id]);
  assert.deepEqual(selectAlbumExtras([required,optional,inactive],[required.id,required.id,optional.id,inactive.id,'unknown']).map(row=>row.id),[required.id,optional.id]);
  const {required:unused,...legacyRequest}=required;
  const [updated]=await saveAlbumExtras({pool:f.pool,labId:lab,extras:[{...legacyRequest,price:15000},optional,inactive]});
  assert.equal(updated.required,true);
  assert.equal(updated.price,15000);
 }finally{await f.db.close()}
});
