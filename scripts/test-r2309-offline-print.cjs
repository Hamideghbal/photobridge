const test=require('node:test');
const assert=require('node:assert/strict');
const {createManager}=require('./r1854-print-recovery.cjs');

function fixture(){
 let snapshot=null,online=false,remote=null,creates=0,transfers=0,requests=0;
 const files=new Map();
 const store={load:async()=>structuredClone(snapshot),save:async s=>{snapshot=structuredClone(s);return s},putFile:async(id,blob)=>files.set(id,blob),getFile:async id=>files.get(id),deleteFile:async id=>files.delete(id)};
 const create=()=>createManager({store,online:()=>online,locks:null,
  hash:async()=> 'a'.repeat(64),sleep:async()=>{},
  request:async(path,options={})=>{
   requests++;assert.ok(online,'must never request the server offline');
   if(path==='/api/customer/recovery-orders'){creates++;const b=JSON.parse(options.body);remote={id:b.recoveryId,status:'uploading'};return {order:remote,fresh:true}}
   if(path==='/api/customer/uploads/recovery-presign'){const b=JSON.parse(options.body);return {fileId:b.clientFileId,fresh:true,uploadUrl:'/upload'}}
   if(path.endsWith('/submit')){remote={...remote,status:'submitted'};return {order:remote}}
   if(path.startsWith('/api/customer/orders/')){if(!remote)throw Object.assign(Error('not_found'),{status:404});return {order:remote,files:[]}}
   throw Error('unexpected request '+path)
  },transfer:async()=>{transfers++},verify:async()=>{}});
 const select=manager=>manager.selection([{id:'size',sizeId:'10x15',files:[{id:'photo',file:new File(['test image bytes'],'photo.jpg',{type:'image/jpeg'})}]}],{delivery:'pickup',priority:'normal'});
 return {create,select,connect:()=>{online=true},counts:()=>({creates,transfers,requests})}
}
const payload=()=>({bytes:16});
test('offline selection alone never authorizes an upload; deliberate Send persists and resumes the same order after reload',async()=>{
 const f=fixture(),m=f.create();await f.select(m);
 assert.equal(m.canResumeAutomatically(),false);
 await m.run(payload,{autoResume:'live'});
 const queued=m.snapshot();
 assert.ok(queued.orderId);assert.equal(queued.autoResume,true);assert.equal(queued.offlineReserved,true);
 assert.deepEqual(f.counts(),{creates:0,transfers:0,requests:0});
 const restarted=f.create();await restarted.restore();
 assert.equal(restarted.snapshot().orderId,queued.orderId);
 assert.equal(restarted.canResumeAutomatically(),true);
 f.connect();const result=await restarted.run(payload,{autoResume:'live'});
 assert.equal(result.order.id,queued.orderId);
 assert.equal(restarted.snapshot().state,'submitted');
 assert.equal(restarted.canResumeAutomatically(),false);
 assert.equal(f.counts().creates,1);assert.equal(f.counts().transfers,1);
});
test('discard offline reservation prevents automatic upload after restart',async()=>{
 const f=fixture(),m=f.create();await f.select(m);await m.run(payload);await m.discard();
 const restarted=f.create();await restarted.restore();f.connect();
 assert.equal(restarted.snapshot().state,'empty');
 assert.equal(restarted.canResumeAutomatically(),false);
 assert.equal(f.counts().requests,0);
});
test('pause persists across restart even when the offline attempt is already idle',async()=>{
 const f=fixture(),m=f.create();await f.select(m);await m.run(payload);await m.pause();
 const restarted=f.create();await restarted.restore();f.connect();
 assert.equal(restarted.canResumeAutomatically(),false);
 assert.equal(f.counts().requests,0);
});
test('unpersisted photo cannot be promised automatic offline sending',async()=>{
 const store={load:async()=>null,save:async s=>s,putFile:async()=>{throw Error('quota')},deleteFile:async()=>{}};
 const m=createManager({store,online:()=>false,locks:null,hash:async()=> 'a'.repeat(64)});
 await m.selection([{id:'s',files:[{id:'f',file:new File(['x'],'x.jpg')}]}],{});
 await m.run(payload);
 assert.equal(m.snapshot().orderId,undefined);assert.equal(m.canResumeAutomatically(),false);
 assert.equal(m.snapshot().error.code,'local_checkpoint_failed');
});
