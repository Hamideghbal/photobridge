const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {Queue}=require('./queue.cjs')
const vault={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()}
async function setup(t,transport){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'queue-'))
 t.after(()=>fs.rm(root,{force:true,recursive:true}))
 const meta={id:randomUUID(),lab:randomUUID(),owner:randomUUID(),count:2,settings:{delivery:'pickup',priority:'normal'}}
 const queue=new Queue(root,vault,transport)
 const batch=await queue.begin(meta)
 const one=randomUUID(),two=randomUUID()
 const add=id=>queue.add(batch,id,{bytes:id.length},Buffer.from(id))
 const file=path.join(root,meta.id+'.job')
 return {queue,batch,one,two,add,root,file,meta}
}
test('incomplete staging never starts, originals encrypted and corruption rejected',async t=>{
 const {queue,batch,one,two,add,root,file}=await setup(t,()=>assert.fail())
 await add(one)
 await assert.rejects(queue.commit(batch))
 assert.equal((await queue.tick()).waiting,0)
 await add(two); await queue.commit(batch)
 const p=path.join(root,batch,one)
 const bytes=await fs.readFile(p)
 assert.equal(bytes.includes(one),false)
 bytes[15]^=1
 await fs.writeFile(p,bytes)
 const job=await queue.read(file)
 await assert.rejects(queue.original(job,job.files[0]))
})
test('lost PUT and submit responses, restart, other files continue, no duplicate writes',async t=>{
 const stored=new Set(), uploaded=[],completed=[], orders=new Set()
 let submissions=0,offline=true
 const transport=job=>({
  async api(route,b,headers){
   if(offline) throw Error('offline')
   if(route==='/recovery-orders'){
    orders.add(b.recoveryId)
    return {order:{id:b.recoveryId,status:submissions?'submitted':'uploading'}}
   }
   if(route.endsWith('presign')){
    assert.match(b.checksum,/^[a-f0-9]{64}$/)
    return {fileId:b.clientFileId}
   }
   if(route.endsWith('retry')){
    const id=route.split('/')[2]
    return {fileId:id,uploaded:stored.has(id),uploadUrl:id}
   }
   if(route.endsWith('complete')){completed.push(b.fileId);return {ok:true}}
   assert.equal(route,'/orders/'+job.id+'/submit')
   assert.equal(headers['x-photobridge-upload-count'],'2')
   submissions++; throw Error('lost response')
  },
  async put(id,data){
   assert.equal(data.toString(),id)
   uploaded.push(id);stored.add(id)
   if(uploaded.length===1)throw Error('timeout')
  }
 })
 const {queue,batch,one,two,add,root,file,meta}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 assert.equal((await queue.tick()).errors,1)
 offline=false
 const restart=async()=>{
  const q=new Queue(root,vault,transport),job=await q.read(file)
  assert.ok(job.next>Date.now())
  job.next=0;for(const f of job.files)f.next=0
  await fs.writeFile(file,JSON.stringify(job))
  return q.tick()
 }
 await restart()
 assert.deepEqual(completed,[two])
 await restart()
 assert.equal((await restart()).done,1)
 assert.deepEqual(uploaded,[one,two])
 assert.deepEqual(completed,[two,one])
 assert.equal(submissions,1)
 assert.deepEqual([...orders],[meta.id])
 assert.ok((await fs.stat(path.join(root,batch,one))).size)
})
test('expired URL is renewed, conversion is polled and overlapping timers cannot duplicate a draft',async t=>{
 const puts=[],seen=new Set()
 let creates=0,submits=0,converting=true
 const transport=job=>({
  async api(route,b){
   if(route==='/recovery-orders'){
    creates++
    return {order:{id:b.recoveryId,status:'uploading'}}
   }
   if(route.endsWith('presign')){
    const fresh=!seen.has(b.clientFileId)
    seen.add(b.clientFileId)
    return {fileId:b.clientFileId,fresh,uploadUrl:'expired'}
   }
   if(route.endsWith('retry')){
    const id=route.split('/')[2]
    return {fileId:id,uploaded:id===two,uploadUrl:'renewed'}
   }
   if(route.endsWith('complete')){
    if(b.fileId===two && converting){converting=false;return {processing:true}}
    return {ok:true}
   }
   submits++
   return {order:{id:job.id,status:'sent'}}
  },
  async put(url,data,type,id){
    puts.push([id,url])
    if(url==='expired' && id===one)throw Error('expired')
  }
 })
 const {queue,batch,one,two,add,file}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 await Promise.all([queue.tick(),queue.tick()])
 assert.equal(creates,1)
 assert.equal(submits,0)
 const job=await queue.read(file)
 job.next=0;for(const f of job.files)f.next=0
 await fs.writeFile(file,JSON.stringify(job))
 assert.equal((await queue.tick()).done,1)
 assert.deepEqual(puts,[[one,'expired'],[two,'expired'],[one,'renewed']])
 assert.equal(submits,1)
})

test('a new process resumes the committed manifest without loading a page',async t=>{
  const transport=job=>({api:async(route,body)=>{
    if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading'}}
    if(route.endsWith('presign'))return {fileId:body.clientFileId,fresh:true,uploadUrl:'local'}
    if(route.endsWith('complete'))return {ok:true}
    assert.ok(route.endsWith('submit'))
    return {order:{id:job.id,status:'sent'}}
  },put:async()=>{uploaded++}})
  let uploaded=0
  const {queue,batch,one,two,add,root}=await setup(t,transport)
  await add(one);await add(two);await queue.commit(batch)
  const resumed=await new Queue(root,vault,transport).tick()
  assert.equal(resumed.done,1)
  assert.equal(resumed.uploads[0].count,2)
  assert.deepEqual((await new Queue(root,vault,transport).tick()).uploads,[])
  assert.equal(uploaded,2)
})
const {collect,monitor}=require('./alerts.cjs')
test('download and shop transitions produce one alert each across restarts',()=>{
  const state={sources:{},items:[]}
  collect(state,'lab',[{id:'1',status:'sent'}],'lab')
  collect(state,'shop',[{id:'1',status:'pending'}],'shop')
  assert.equal(state.items.length,0)
  const restored=JSON.parse(JSON.stringify(state))
  for(let i=0;i<2;i++){
    collect(restored,'lab',[{id:'1',status:'downloaded',downloaded_at:'today'}],'lab')
    collect(restored,'shop',[{id:'1',status:'approved'}],'shop')
  }
  assert.equal(restored.items.length,2)
  assert.match(restored.items[1].body,/دریافت/)
  assert.match(restored.items[0].body,/تأیید/)
})
test('polling handles offline periods and isolates photographer sessions',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'alerts-'))
  t.after(()=>fs.rm(root,{force:true,recursive:true}))
  let value='one',status='sent',offline=false,shown
  const notices=[]
  const session={cookies:{get:async()=>[{value}],on(){}},fetch:async url=>{
    if(offline)throw Error('offline')
    return {ok:true,json:async()=>({memberships:[{active:true,id:'a'}],labId:'a',notifications:[],bookings:[],orders:url.includes('_lab')?[{id:'1',status}]:[]})}
  }}
  const start=()=>monitor({session,origin:'https://photobridge.ir',vault:{...vault,isEncryptionAvailable:()=>true},root,notify:x=>notices.push(x),render:x=>shown=x})
  await start()()
  offline=true;status='printing';await start()()
  offline=false;await start()();await start()()
  assert.equal(notices.length,1)
  assert.equal(shown.length,1)
  value='two';await start()()
  assert.equal(shown.length,0)
})
test('Windows registers tray startup once and respects an opt-out',async t=>{
  const {startup}=require('./desktop.cjs')
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'startup-'))
  t.after(()=>fs.rm(root,{force:true,recursive:true}))
  let current={openAtLogin:false}
  const app={isPackaged:true,getPath:()=>root,setLoginItemSettings:s=>current=s,getLoginItemSettings:()=>current}
  const item=startup(app,'win32')
  assert.deepEqual(current,{openAtLogin:true,args:['--tray']})
  item.click({checked:false})
  assert.equal(startup(app,'win32').checked,false)
})
test('popup stays inside the taskbar monitor including secondary and vertical displays',()=>{
 const {placement}=require('./desktop.cjs')
 const area={x:-1920,y:0,width:1920,height:1040}
 assert.deepEqual(placement({x:-60,y:1050,width:16,height:16},area),{x:-430,y:600,width:420,height:430})
 assert.equal(placement({x:-1930,y:900,width:16,height:16},area).x,-1910)
 assert.equal(placement({x:0,y:0,width:0,height:0},area).y,600)
})
test('photographer update requires correct key, channel, size, hash and newer version',async t=>{
 const {generateKeyPairSync}=require('node:crypto')
 const {privateKey,publicKey}=generateKeyPairSync('ed25519')
 const {sign}=require('./sign.cjs'),{download}=require('./signed.cjs')
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'signed-'))
 t.after(()=>fs.rm(root,{force:true,recursive:true}))
 const bytes=Buffer.from('test data')
 const manifest=sign(bytes,'1.0.5',privateKey,publicKey)
 assert.throws(()=>sign(bytes,'1.0.5',privateKey))
 let body=bytes
 const get=async url=>url.endsWith('download')?new Response(body,{headers:{'content-length':body.length}}):Response.json(manifest)
 const check=()=>download(root,'1.0.2',get,publicKey)
 assert.deepEqual(await fs.readFile((await check()).file),bytes)
 assert.equal(await download(root,'1.0.5',get,publicKey),null)
 body=Buffer.from('bad')
 await assert.rejects(check,/invalid_size/)
 body=Buffer.from('test datb')
 await assert.rejects(check,/invalid_hash/)
 manifest.channel='store'
 await assert.rejects(check,/invalid_signature/)
})

test('failed durable manifest commit retains staging for retry',async t=>{
 const {queue,batch,one,two,add,file}=await setup(t,()=>assert.fail())
 await add(one);await add(two)
 const original=queue.vault
 queue.vault={encryptString(){throw Error('vault_failure')}}
 await assert.rejects(queue.commit(batch),/vault_failure/)
 queue.vault=original
 await queue.commit(batch)
 assert.equal((await queue.read(file)).files.length,2)
})
test('safe API error stage and HTTP code persist in native queue',async t=>{
 const transport=()=>({api:async()=>{throw Object.assign(Error('draft_identity_conflict'),{status:409,code:'draft_identity_conflict',stage:'create_order'})}})
 const {queue,batch,one,two,add,file}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 const state=await queue.tick()
 assert.equal(state.errors,1)
 assert.equal(state.issues[0].status,409)
 assert.equal(state.issues[0].code,'draft_identity_conflict')
 assert.equal(state.issues[0].stage,'create_order')
 const job=await queue.read(file)
 assert.equal(job.errorCode,'draft_identity_conflict')
 assert.equal(job.errorStage,'create_order')
 assert.ok(job.next>Date.now())
})

test('notice progress cannot interrupt baseline transfer or duplicate finalization',async t=>{
 let submitted=0
 const transport=job=>({api:async(route,b)=>{
  if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading'}}
  if(route.endsWith('presign'))return {fileId:b.clientFileId,fresh:true,uploadUrl:b.clientFileId}
  if(route.endsWith('complete'))return {ok:true}
  submitted++;return {order:{id:job.id,status:'sent'}}
 },put:async()=>{}})
 const {queue,batch,one,two,add}=await setup(t,transport)
 queue.progress=()=>{throw Error('notice closed')}
 await add(one);await add(two);await queue.commit(batch)
 assert.equal((await queue.tick()).done,1)
 assert.equal(submitted,1)
})
test('restart reports verified and total pending files from the saved queue',async t=>{
 const transport=()=>({api:async()=>{throw Error('offline')}})
 const {queue,batch,one,two,add,root,file}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 const job=await queue.read(file);job.files[0].done=true
 await fs.writeFile(file,vault.encryptString(JSON.stringify(job)))
 const summary=await new Queue(root,vault,transport).tick()
 assert.equal(summary.verified,1);assert.equal(summary.total,2);assert.equal(summary.waiting,1)
})
test('notification page uses packaged project font and has explicit open and close actions',()=>{
 const fs=require('node:fs'),html=fs.readFileSync(path.join(__dirname,'notice.html'),'utf8')
 assert.match(html,/Vazirmatn/);assert.match(html,/notice-font\.woff2/)
 assert.ok(fs.statSync(path.join(__dirname,'notice-font.woff2')).size>1000)
 assert.match(html,/id="open"/);assert.match(html,/id="dismiss"/)
})
test('server notification history is collected without duplicating rows or announcing old read items',()=>{
 const state={sources:{},items:[]}
 const rows=[{id:'a',title:'a',message:'a',read_at:'yes'},{id:'b',title:'b',message:'b'}]
 collect(state,'notifications',rows,'اعلان');collect(state,'notifications',rows,'اعلان')
 assert.equal(state.items.length,2);assert.ok(state.items.every(x=>!x.fresh))
})

test('native handoff lookup is scoped and matches exact originals and print payload',async t=>{
 const {queue,batch,one,two,add,meta,root,file}=await setup(t,()=>assert.fail())
 await add(one);await add(two);await queue.commit(batch)
 const job=await queue.read(file)
 const identity={id:meta.id,owner:meta.owner,lab:meta.lab,settings:meta.settings,files:job.files.map(f=>({id:f.id,checksum:f.checksum,payload:f.payload}))}
 const restarted=new Queue(root,vault,()=>assert.fail())
 assert.equal(await restarted.hasCommitted(identity),true)
 assert.equal(await restarted.hasCommitted({...identity,owner:randomUUID()}),false)
 assert.equal(await restarted.hasCommitted({...identity,lab:randomUUID()}),false)
 assert.equal(await restarted.hasCommitted({...identity,id:randomUUID()}),false)
 assert.equal(await restarted.hasCommitted({...identity,files:[{...identity.files[0],payload:{bytes:123}},identity.files[1]]}),false)
 assert.equal(await restarted.hasCommitted({...identity,files:[{...identity.files[0],checksum:'wrong'},identity.files[1]]}),false)
})

test('cold restart ignores stale retry deadline once and completes without a renderer',async t=>{
 let sent=0,submitted=0
 const transport=job=>({api:async(route,b)=>{
  if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading'}}
  if(route.endsWith('presign'))return {fileId:b.clientFileId,fresh:true,uploadUrl:b.clientFileId}
  if(route.endsWith('complete'))return {ok:true}
  submitted++;return {order:{id:job.id,status:'sent'}}
 },put:async()=>{sent++}})
 const {queue,batch,one,two,add,root,file}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 const job=await queue.read(file);job.next=Date.now()+120000;job.files[0].done=true;job.files[1].next=job.next
 await fs.writeFile(file,vault.encryptString(JSON.stringify(job)))
 const restarted=new Queue(root,vault,transport)
 assert.equal((await restarted.tick({wake:true,online:false})).waiting,1)
 const state=await restarted.tick({wake:true,online:true})
 assert.equal(state.done,1);assert.equal(sent,1);assert.equal(submitted,1)
 assert.equal(state.recent.length,1);assert.ok(state.recent[0].time)
 const afterCrash=await new Queue(root,vault,transport).tick({wake:true})
 assert.equal(afterCrash.done,1);assert.equal(afterCrash.recent[0].id,job.id)
 assert.equal(afterCrash.uploads.length,0);assert.equal(submitted,1)
})
test('restart recovers fully committed manifest if interrupted before link',async t=>{
 const transport=job=>({api:async(route,b)=>{
  if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading'}}
  if(route.endsWith('presign'))return {fileId:b.clientFileId,fresh:true,uploadUrl:b.clientFileId}
  if(route.endsWith('complete'))return {ok:true}
  return {order:{id:job.id,status:'sent'}}
 },put:async()=>{}})
 const {queue,batch,one,two,add,root,file}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 await fs.unlink(file)
 assert.equal((await new Queue(root,vault,transport).tick({wake:true})).done,1)
})
test('byte progress is observed during transfer; verified files checkpoint before the next original',async t=>{
 let file,root,observed=[],puts=0
 const transport=job=>({api:async(route,b)=>{
  if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading'}}
  if(route.endsWith('presign'))return {fileId:b.clientFileId,fresh:true,uploadUrl:b.clientFileId}
  if(route.endsWith('complete'))return {ok:true}
  return {order:{id:job.id,status:'sent'}}
 },put:async(url,data,type,id,progress)=>{
  if(++puts===2){const saved=JSON.parse(await fs.readFile(file,'utf8'));assert.equal(saved.files.filter(f=>f.done).length,1)}
  progress(.5)
 }})
 const fixture=await setup(t,transport);file=fixture.file;root=fixture.root
 fixture.queue.progress=(done,total,partial,phase)=>observed.push({done,total,partial,phase})
 await fixture.add(fixture.one);await fixture.add(fixture.two);await fixture.queue.commit(fixture.batch)
 assert.equal((await fixture.queue.tick()).done,1)
 assert.ok(observed.some(x=>x.partial===.5));assert.ok(observed.some(x=>x.phase==='finalizing'))
})

test('fetch transport retains authenticated session and isolates external storage',async()=>{
 const {request}=require('./upload-network.cjs'),calls=[]
 const respond=async(url,options)=>{calls.push({url,options});return url.includes('conflict')?Response.json({error:'recovery_cancelled'},{status:409}):Response.json({ok:true})}
 const ses={fetch:respond}
 assert.deepEqual(await request({},ses,'https://photobridge.ir/api/test',{authenticated:true}),{ok:true})
 assert.equal(calls[0].options.credentials,'include')
 await request({},ses,'https://storage.example/file',{method:'PUT',body:Buffer.from('a'),headers:{'content-type':'image/jpeg',authorization:'secret'},fetchExternal:respond})
 assert.equal(calls[1].options.credentials,'omit')
 assert.deepEqual(calls[1].options.headers,{'content-type':'image/jpeg'})
 await assert.rejects(request({},ses,'https://photobridge.ir/conflict',{authenticated:true}),e=>e.code==='recovery_cancelled')
})
test('cancelled committed order stays stopped across restart and synchronizes cancellation online',async t=>{
 let sends=0,cancels=0
 const transport=()=>({api:async()=>{sends++;assert.fail('cancelled job must never upload')},cancelDraft:async()=>{cancels++;return {cancelled:true}}})
 const {queue,batch,one,two,add,root,meta}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 assert.equal((await queue.cancel(meta)).cancelled,true)
 const restarted=new Queue(root,vault,transport)
 assert.equal((await restarted.tick({online:false})).pending[0].cancelling,true)
 assert.equal((await restarted.tick({wake:true})).cancelled,1)
 assert.equal((await new Queue(root,vault,transport).tick()).cancelled,1)
 assert.equal(sends,0);assert.equal(cancels,1)
})
test('server-cancelled orders never restart or notify successful submission',async t=>{
 const transport=job=>({api:async()=>({order:{id:job.id,status:'cancelled'}}),put:async()=>assert.fail()})
 const {queue,batch,one,two,add}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 const state=await queue.tick()
 assert.equal(state.cancelled,1);assert.equal(state.waiting,0);assert.equal(state.uploads.length,0)
})
test('notification lab name comes from source membership or notification metadata',()=>{
 const state={sources:{},items:[]}
 collect(state,'orders?_lab=x',[{id:'1',status:'sent'}],'قصر عکس')
 collect(state,'orders?_lab=x',[{id:'1',status:'printing'}],'قصر عکس')
 collect(state,'notifications',[{id:'2',title:'اعلان',message:'سفارش',metadata:{labId:'y'}}],'اعلان',{y:'فوتولند'})
 assert.equal(state.items[0].labName,'فوتولند');assert.equal(state.items[1].labName,'قصر عکس')
})
test('cancel during PUT prevents verification and submission',async t=>{
 let signalSeen,uploadedResolve,verified=0
 const started=new Promise(resolve=>{uploadedResolve=resolve})
 const transport=job=>({api:async(route,b)=>{
  if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading'}}
  if(route.endsWith('presign'))return {fileId:b.clientFileId,fresh:true,uploadUrl:b.clientFileId}
  verified++;throw Error('unexpected_after_cancel')
 },put:async(url,data,type,id,progress,signal)=>{signalSeen=signal;uploadedResolve();await new Promise((resolve,reject)=>{if(signal.aborted)reject(Error('cancel'));else signal.addEventListener('abort',()=>reject(Error('cancel')),{once:true})})},cancelDraft:async()=>({cancelled:true})})
 const {queue,batch,one,two,add,meta}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 const tick=queue.tick()
 await started;await queue.cancel(meta);await tick
 assert.equal(signalSeen.aborted,true);assert.equal(verified,0)
 assert.equal((await queue.tick({wake:true})).cancelled,1)
})

test('manual pause survives restart and explicit resume continues same order',async t=>{
 let transfers=0
 const transport=job=>({api:async(route,b)=>{
  if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading'}}
  if(route.endsWith('presign'))return {fileId:b.clientFileId,fresh:true,uploadUrl:b.clientFileId}
  if(route.endsWith('complete'))return {ok:true}
  return {order:{id:job.id,status:'sent'}}
 },put:async()=>{transfers++}})
 const {queue,batch,one,two,add,root,meta}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 assert.equal((await queue.setPaused({...meta,paused:true})).changed,true)
 const restarted=new Queue(root,vault,transport)
 assert.equal((await restarted.tick({wake:true})).pending[0].paused,true);assert.equal(transfers,0)
 await restarted.setPaused({...meta,paused:false})
 assert.equal((await restarted.tick({wake:true})).done,1);assert.equal(transfers,2)
})

test('confirmed server order number survives restart in completion history',async t=>{
 const transport=job=>({api:async(route,b)=>{
  if(route==='/recovery-orders')return {order:{id:job.id,status:'uploading',number:1234}}
  if(route.endsWith('presign'))return {fileId:b.clientFileId,fresh:true,uploadUrl:b.clientFileId}
  if(route.endsWith('complete'))return {ok:true}
  return {order:{id:job.id,status:'sent',number:1234}}
 },put:async()=>{}})
 const {queue,batch,one,two,add,root}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch)
 assert.equal((await queue.tick()).uploads[0].orderNumber,'1234')
 assert.equal((await new Queue(root,vault,transport).tick()).recent[0].orderNumber,'1234')
})
test('offline or unsupported cancellation remains stopped and exposes reason until confirmed',async t=>{
 let supported=false
 const transport=()=>({api:async()=>assert.fail(),cancelDraft:async()=>{if(!supported)throw Object.assign(Error('not_found'),{status:404});return {cancelled:true}}})
 const {queue,batch,one,two,add,meta}=await setup(t,transport)
 await add(one);await add(two);await queue.commit(batch);await queue.cancel(meta)
 assert.equal((await queue.tick({wake:true})).pending[0].cancelIssue,'server_version')
 supported=true;const state=await queue.tick({wake:true});assert.equal(state.cancelResults[0].id,meta.id);assert.equal(state.pending.length,0)
})
test('compact notification height is shorter than history',()=>{
 const {placement}=require('./desktop.cjs'),area={x:0,y:0,width:1600,height:900},bounds={x:1500,y:890,width:20,height:10}
 assert.ok(placement(bounds,area,true).height<placement(bounds,area).height)
})

test('R2308 compact upload CSS disables scrolling and uses one confirmation row',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'notice.html'),'utf8')
 assert.match(html,/body\.compact #upload\{[^}]*overflow:hidden/)
 assert.match(html,/body\.compact #uploadControls,body\.compact #confirmCancel\{/)
 const pre=require('node:fs').readFileSync(require('node:path').join(__dirname,'notice-preload.cjs'),'utf8')
 assert.match(pre,/getElementById\('uploadControls'\)\.hidden=true/)
})

test('R2308 closing progress does not suppress a single completion popup',async()=>{
 const {EventEmitter}=require('node:events'),vm=require('node:vm'),nativeFs=require('node:fs')
 let panel=null,shows=0,last
 const app=Object.assign(new EventEmitter(),{isPackaged:false,getPath:()=>os.tmpdir(),getVersion:()=> '1.0.10',getLoginItemSettings:()=>({openAtLogin:false})})
 const tray=Object.assign(new EventEmitter(),{getBounds:()=>({x:1000,y:780,width:20,height:20}),setContextMenu(){}})
 const main=Object.assign(new EventEmitter(),{setMenu(){},isVisible:()=>false})
 const ipcMain=new EventEmitter(),cookies=new EventEmitter()
 class Panel extends EventEmitter{
  constructor(){super();panel=this;this.visible=false;this.webContents=Object.assign(new EventEmitter(),{mainFrame:{},send:(_event,data)=>{last=data},setWindowOpenHandler(){}})}
  isDestroyed(){return false}isVisible(){return this.visible}setBounds(){}
  loadFile(){return Promise.resolve()}showInactive(){this.visible=true;shows++}
  show(){this.visible=true;shows++}focus(){}hide(){this.visible=false}
 }
 const electron={app,Menu:{buildFromTemplate:x=>x},session:{defaultSession:{cookies}},screen:{getDisplayMatching:()=>({workArea:{x:0,y:0,width:1200,height:800}})},safeStorage:{},BrowserWindow:Panel,dialog:{},ipcMain}
 const module={exports:{}},source=nativeFs.readFileSync(path.join(__dirname,'desktop.cjs'),'utf8')
 vm.runInNewContext(source,{module,require:name=>name==='electron'?electron:name==='./alerts.cjs'?{monitor:()=>()=>Promise.resolve()}:require(name),process:{argv:[],platform:'test'},__dirname,setInterval:()=>0,console})
 const notices=module.exports.install(main,tray,async()=>{},async()=>{}),job={id:'order-id',labName:'قصر عکس',count:2,orderNumber:'1234',time:Date.now()}
 notices.queued(job);await Promise.resolve();assert.equal(shows,1)
 ipcMain.emit('notice:action',{sender:panel.webContents,senderFrame:panel.webContents.mainFrame},'close')
 assert.equal(panel.visible,false)
 notices.progress(1,2,0,'sending',job);assert.equal(panel.visible,false)
 notices.completed(job);assert.equal(panel.visible,true);assert.equal(last.status.mode,'completed');assert.equal(last.status.orderNumber,'1234');assert.equal(shows,2)
 ipcMain.emit('notice:action',{sender:panel.webContents,senderFrame:panel.webContents.mainFrame},'close')
 notices.completed(job);assert.equal(panel.visible,false);assert.equal(shows,2)
})

test('stalled request releases the worker when interrupted, even if fetch never settles',async()=>{
 const {request}=require('./upload-network.cjs'),controller=new AbortController()
 const promise=request({}, {fetch:()=>new Promise(()=>{})},'https://photobridge.ir/api/test',{authenticated:true,signal:controller.signal})
 controller.abort()
 await assert.rejects(promise,e=>e.code==='network_interrupted')
})
test('multi-order notification expands but never exceeds display height',()=>{
 const {placement}=require('./desktop.cjs'),area={x:0,y:0,width:1200,height:800},bounds={x:1100,y:780,width:20,height:20}
 assert.ok(placement(bounds,area,true,3).height>placement(bounds,area,true,1).height)
 assert.equal(placement(bounds,area,true,20).height,780)
})

test('confirmed deletion notice opens after a hidden transfer and does not repeat',async()=>{
 const {EventEmitter}=require('node:events'),vm=require('node:vm'),nativeFs=require('node:fs')
 let panel,shows=0,last
 const app=Object.assign(new EventEmitter(),{isPackaged:false,getPath:()=>os.tmpdir(),getVersion:()=> '1.0.11',getLoginItemSettings:()=>({openAtLogin:false})})
 const tray=Object.assign(new EventEmitter(),{getBounds:()=>({x:1000,y:780,width:20,height:20}),setContextMenu(){}})
 const main=Object.assign(new EventEmitter(),{setMenu(){},isVisible:()=>false})
 const ipcMain=new EventEmitter(),cookies=new EventEmitter()
 class Panel extends EventEmitter{
  constructor(){super();panel=this;this.visible=false;this.webContents=Object.assign(new EventEmitter(),{mainFrame:{},send:(_,data)=>{last=data},setWindowOpenHandler(){}})}
  isDestroyed(){return false}isVisible(){return this.visible}setBounds(){}
  loadFile(){return Promise.resolve()}showInactive(){this.visible=true;shows++}
  show(){this.visible=true;shows++}focus(){}hide(){this.visible=false}
 }
 const electron={app,Menu:{buildFromTemplate:x=>x},session:{defaultSession:{cookies}},screen:{getDisplayMatching:()=>({workArea:{x:0,y:0,width:1200,height:800}})},safeStorage:{},BrowserWindow:Panel,dialog:{},ipcMain}
 const module={exports:{}},source=nativeFs.readFileSync(path.join(__dirname,'desktop.cjs'),'utf8')
 vm.runInNewContext(source,{module,require:name=>name==='electron'?electron:name==='./alerts.cjs'?{monitor:()=>()=>Promise.resolve()}:require(name),process:{argv:[],platform:'test'},__dirname,setInterval:()=>0,console})
 const notices=module.exports.install(main,tray,async()=>{},async()=>{}),job={id:'order-id',labName:'قصر عکس',count:2,orderNumber:'1234',time:Date.now()}
 notices.queued(job);await Promise.resolve()
 ipcMain.emit('notice:action',{sender:panel.webContents,senderFrame:panel.webContents.mainFrame},'close')
 const state={pending:[],cancelResults:[job],uploads:[],recent:[],online:true,waiting:0,errors:0}
 notices.summary(state);assert.equal(panel.visible,true);assert.equal(last.status.mode,'cancelled');assert.equal(last.status.orderNumber,'1234')
 ipcMain.emit('notice:action',{sender:panel.webContents,senderFrame:panel.webContents.mainFrame},'close')
 notices.summary(state);assert.equal(panel.visible,false);assert.equal(shows,2)
})

test('lab cancellation reaches the photographer during uploads, even after web read and order removal',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pb-lab-cancel-'))
 t.after(()=>fs.rm(root,{force:true,recursive:true}))
 const alerts=[],notifications=[]
 const session={cookies:{get:async()=>[{value:'session'}],on(){}},fetch:async url=>{
   assert.ok(url.endsWith('/notifications'))
   return {ok:true,json:async()=>({notifications})}
 }}
 const poll=monitor({session,root,origin:'https://photobridge.ir',vault:{...vault,isEncryptionAvailable:()=>true},
   render(){},notify:(body,rows)=>alerts.push(rows)})
 await poll(true)
 notifications.push({id:'c',event_key:'order_status',read_at:new Date().toISOString(),metadata:{number:1345,status:'cancelled',labName:'پلاس'}})
 await poll(true);await poll(true)
 assert.equal(alerts.length,1)
 assert.equal(alerts[0][0].labName,'پلاس')
 assert.match(alerts[0][0].body,/1345/)
 assert.match(alerts[0][0].title,/لابراتوار/)
})

test('tariffs, invoices and other new events reach the compact panel exactly once across restart',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pb-notice-test-'))
 t.after(()=>fs.rm(root,{force:true,recursive:true}))
 const alerts=[],notifications=[]
 const opts={session:{cookies:{get:async()=>[{value:'session'}],on(){}},
   fetch:async()=>({ok:true,json:async()=>({notifications})})},root,origin:'https://photobridge.ir',
   vault:{...vault,isEncryptionAvailable:()=>true},render(){},notify:(body,rows)=>alerts.push(rows)}
 const poll=monitor(opts)
 const now=new Date().toISOString()
 notifications.push({id:'1',event_key:'lab_tariff_updated',created_at:now,title:'تعرفه',message:'تعرفه تغییر کرد',metadata:{labName:'پلاس'}})
 await poll(true)
 notifications.unshift({id:'2',event_key:'invoice_ready',read_at:now,created_at:now,title:'فاکتور',message:'فاکتور ۱۲۳'},
   {id:'3',event_key:'courier_update',created_at:now,title:'پیک',message:'ارسال شد'})
 await poll(true)
 await monitor(opts)(true)
 assert.deepEqual(alerts.map(rows=>rows.map(r=>r.title)),[['تعرفه'],['فاکتور','پیک']])
 assert.equal(alerts[0][0].labName,'پلاس')
})

test('desktop notification actions bind to scoped IDs, never a supplied URL',()=>{
 const state={items:[],sources:{}}
 const labId='11111111-1111-4111-8111-111111111111',invoiceId='22222222-2222-4222-8222-222222222222'
 const changes=[{field:'silk',newValue:2000}]
 collect(state,'notifications',[
  {id:'1',event_key:'lab_tariff_updated',metadata:{labId,changes}},
  {id:'2',event_key:'order_status',metadata:{labId,invoice:{id:invoiceId},targetUrl:'https://example.org'}},
  {id:'3',event_key:'invoice_created',metadata:{labId,invoiceId}},
  {id:'4',event_key:'invoice_ready',metadata:{labId,invoiceId:'../wrong'}}
 ],'اعلان')
 assert.deepEqual(state.items.map(x=>x.target),[{lab:labId,tariff:true,changes},{lab:labId,invoice:invoiceId},{lab:labId,invoice:invoiceId},undefined])
})

test('offline key generation encrypts its private key and never rotates installed trust',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pb-key-'))
 t.after(()=>fs.rm(root,{force:true,recursive:true}))
 const {createSigningPair,sign}=require('./sign.cjs')
 const crypto=require('node:crypto'),password=crypto.randomBytes(24).toString('hex')
 const dir=createSigningPair(root,password)
 const priv=await fs.readFile(path.join(dir,'private.pem'),'utf8')
 const pub=await fs.readFile(path.join(dir,'public.pem'),'utf8')
 assert.match(priv,/BEGIN ENCRYPTED PRIVATE KEY/)
 const privateKey=crypto.createPrivateKey({key:priv,passphrase:password})
 const manifest=sign(Buffer.from('fixture'),'1.0.16',privateKey,pub)
 assert.equal(require('./trust.cjs').valid(manifest),false)
 assert.equal(require('./trust.cjs').valid(manifest,pub),true)
})

test('R2324 native UI checks actual HTML revision and confirms completed navigation for manual and auto updates',async()=>{
 const {createUiUpdater,revisionOf}=require('./ui-update.cjs')
 const {EventEmitter}=require('node:events')
 const old='2026-12-15-r2323-native-store-reconnect-guard',target='2026-12-16-r2324-native-ui-store-entry'
 const html=v=>'<meta name="pb-photo-ui-revision" content="'+v+'">'
 assert.equal(revisionOf(html(target)),target);assert.equal(revisionOf('<html>missing</html>'),'')
 let loaded=old,safe=true,online=true,reloads=0,notes=0,finish=true,time=100000
 const wc=Object.assign(new EventEmitter(),{
  getURL:()=> 'https://photobridge.ir/photographer',isLoading:()=>false,
  executeJavaScript:async code=>{if(code.includes('showApplied')){notes++;return}return {revision:loaded,ready:true,safe}},
  reloadIgnoringCache(){reloads++;if(finish){loaded=target;this.emit('did-finish-load')}}
 })
 const updater=createUiUpdater({win:{webContents:wc},ses:{fetch:async()=>({ok:true,text:async()=>html(target)}),clearCache:async()=>{}},online:()=>online,delay:async()=>{},now:()=>time})
 safe=false;assert.equal((await updater.run()).status,'deferred');assert.equal(reloads,0)
 safe=true;assert.equal((await updater.run()).status,'applied');assert.equal(loaded,target);assert.equal(notes,1)
 time+=61000;assert.equal((await updater.run()).status,'current');assert.equal(reloads,1)
 assert.equal((await updater.run(true)).status,'applied');assert.equal(notes,2)
 finish=false;assert.equal((await updater.run(true)).status,'not_confirmed');assert.equal(notes,2)
 online=false;assert.equal((await updater.run(true)).status,'offline');assert.equal(wc.listenerCount('did-finish-load'),0)
})
