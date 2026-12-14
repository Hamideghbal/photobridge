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
