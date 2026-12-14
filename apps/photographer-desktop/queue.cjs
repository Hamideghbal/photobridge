const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const digest = data => crypto.createHash('sha256').update(data).digest('hex')
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)
function check(ok) { if (!ok) throw Error('invalid_queue_data') }

async function atomic(file, bytes) {
  const temp = file + '.' + crypto.randomUUID()
  await fs.writeFile(temp, bytes, {flush:true, mode:0o600})
  await fs.rename(temp, file)
}

// A batch is invisible to the worker until its encrypted manifest is committed.
class Queue {
  constructor(root, vault, transport, progress=()=>{}) {
    this.progress=progress
    this.finished=new Set()
    this.recent=new Map()
    this.recovered=false
    this.cancelled=new Set()
    this.active=null
    Object.assign(this,{root,vault,transport})
    this.staging = new Map()
  }
  async begin({id,owner,lab,labName,count,settings}) {
    check([id,owner,lab].every(uuid) && Number.isSafeInteger(count) && count>0)
    const batch = crypto.randomUUID()
    await fs.mkdir(path.join(this.root,batch),{recursive:true,mode:0o700})
    this.staging.set(batch,{id,owner,lab,labName:typeof labName==='string'?labName.slice(0,160):'',count,settings:{delivery:settings.delivery,priority:settings.priority},
      batch,key:crypto.randomBytes(32).toString('hex'),files:[]})
    return batch
  }
  async add(batch,id,payload,data) {
    const job = this.staging.get(batch)
    check(job && uuid(id) && data instanceof Uint8Array && data.length>0 &&
      payload.bytes===data.length && !job.files.some(f=>f.id===id))
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm',Buffer.from(job.key,'hex'),iv)
    const bytes = Buffer.concat([iv,cipher.update(data),cipher.final(),cipher.getAuthTag()])
    await atomic(path.join(this.root,batch,id),bytes)
    job.files.push({id,payload,checksum:digest(data)})
  }
  async commit(batch) {
    const job=this.staging.get(batch)
    check(job && job.files.length===job.count)
    if(await this.isCancelled(job.id))throw Error('queue_cancelled')
    const file=path.join(this.root,job.id+'.job')
    const manifest=this.vault.encryptString(JSON.stringify(job))
    const staged=path.join(this.root,batch,'manifest')
    await atomic(staged,manifest)
    // Exclusive link prevents a renderer replay from replacing an in-flight job.
    try { await fs.link(staged,file) }
    catch(e) {
      if(e.code!=='EEXIST') throw e
      const old=await this.read(file)
      const identity=j=>JSON.stringify([j.owner,j.lab,j.settings,j.files.map(f=>[f.id,f.payload,f.checksum])])
      check(identity(old)===identity(job))
    }
    // Only release staging after the encrypted durable job is committed.
    this.staging.delete(batch)
    return {id:job.id,owner:job.owner,lab:job.lab,labName:job.labName,count:job.count,verified:0}
  }
  // Only answer whether the exact renderer draft has already been durably handed off.
  async hasCommitted({id,owner,lab,settings,files}={}) {
    check([id,owner,lab].every(uuid)&&Array.isArray(files)&&files.length>0)
    let job
    try{job=await this.read(path.join(this.root,id+'.job'))}
    catch(error){if(error.code==='ENOENT')return false;throw error}
    if(job.id!==id||job.owner!==owner||job.lab!==lab||job.count!==files.length||
       job.settings.delivery!==settings?.delivery||job.settings.priority!==settings?.priority)return false
    const byId=new Map(job.files.map(f=>[f.id,f]))
    return new Set(files.map(f=>f.id)).size===files.length&&files.every(f=>{
      const stored=byId.get(f.id)
      return stored&&stored.checksum===f.checksum&&JSON.stringify(stored.payload)===JSON.stringify(f.payload)
    })
  }
  async isCancelled(id){
    if(this.cancelled.has(id))return true
    try{await fs.access(path.join(this.root,id+'.cancel'));this.cancelled.add(id);return true}
    catch(error){if(error.code==='ENOENT')return false;throw error}
  }
  async cancel({id,owner,lab}={}){
    check([id,owner,lab].every(uuid))
    let job
    try{job=await this.read(path.join(this.root,id+'.job'))}
    catch(error){if(error.code!=='ENOENT')throw error;job=[...this.staging.values()].find(x=>x.id===id);if(!job)return {found:false}}
    check(job.owner===owner&&job.lab===lab)
    if(job.done&&!job.cancelled)return {found:true,alreadySubmitted:true}
    await atomic(path.join(this.root,id+'.cancel'),this.vault.encryptString(JSON.stringify({id,owner,lab,time:Date.now()})))
    this.cancelled.add(id)
    if(this.active?.id===id)this.active.controller.abort()
    return {found:true,cancelled:true}
  }
  async isPaused(id){try{await fs.access(path.join(this.root,id+'.pause'));return true}catch(e){if(e.code==='ENOENT')return false;throw e}}
  async setPaused({id,owner,lab,paused}={}){
    check([id,owner,lab].every(uuid)&&typeof paused==='boolean');const job=await this.read(path.join(this.root,id+'.job'));check(job.owner===owner&&job.lab===lab)
    if(job.done||job.cancelled||await this.isCancelled(id))return {changed:false}
    const file=path.join(this.root,id+'.pause');if(paused){await atomic(file,this.vault.encryptString(JSON.stringify({id,owner,lab})));if(this.active?.id===id)this.active.controller.abort()}else await fs.rm(file,{force:true})
    return {changed:true,paused}
  }
  async assertNotCancelled(job){if(await this.isCancelled(job.id))throw Error('queue_cancelled');if(await this.isPaused(job.id))throw Error('queue_paused')}
  async read(file) {
    return JSON.parse(this.vault.decryptString(await fs.readFile(file)))
  }
  async original(job,f) {
    const buf=await fs.readFile(path.join(this.root,job.batch,f.id))
    const cipher=crypto.createDecipheriv('aes-256-gcm',Buffer.from(job.key,'hex'),buf.subarray(0,12))
    cipher.setAuthTag(buf.subarray(-16))
    const data=Buffer.concat([cipher.update(buf.subarray(12,-16)),cipher.final()])
    check(digest(data)===f.checksum)
    return data
  }
  async transfer(job,f,api,put,onBytes=()=>{}) {
    const id=f.id
    const registered=await api('/uploads/recovery-presign',{...f.payload,orderId:job.id,clientFileId:id,checksum:f.checksum})
    check(registered.fileId===id)
    const probe=registered.fresh===true && registered.uploadUrl
      ? {fileId:id,uploaded:false,uploadUrl:registered.uploadUrl}
      : await api('/uploads/'+id+'/retry',{})
    check(probe.fileId===id && typeof probe.uploaded==='boolean')
    if(!probe.uploaded) await put(probe.uploadUrl,await this.original(job,f),f.payload.contentType,id,onBytes)
    const result=await api('/uploads/complete',{fileId:id})
    if(result.processing) { f.next=Date.now()+5000; return }
    check(result.ok===true)
    f.done=true
  }
  reportProgress(done,total,partial=0,phase='sending',job) { try { this.progress(done,total,partial,phase,job&&{id:job.id,owner:job.owner,lab:job.lab,labName:job.labName,count:job.count,verified:done}) } catch {} }
  async process(job,checkpoint) {
    this.reportProgress(job.files.filter(f=>f.done).length,job.count,0,'connecting',job)
    const transport=this.transport(job),signal=this.active?.controller.signal
    if(!job.labName&&transport.labName)try{job.labName=await transport.labName(signal)||''}catch{}
    const api=async(route,body,extra)=>{await this.assertNotCancelled(job);if(signal?.aborted)throw Error('network_interrupted');const result=await transport.api(route,body,extra,signal);await this.assertNotCancelled(job);return result}
    const put=async(...args)=>{await this.assertNotCancelled(job);const result=await transport.put(...args,signal);await this.assertNotCancelled(job);return result}
    const {order}=await api('/recovery-orders',{...job.settings,mode:'print',recoveryId:job.id})
    check(order?.id===job.id && order.status)
    if(order.number!=null)job.orderNumber=String(order.number)
    if(['cancelled','deleted'].includes(order.status)){job.cancelled=true;job.cancelledAt=Date.now();return}
    if(order.status!=='uploading') {job.done=true;return}
    let done=job.files.filter(f=>f.done).length
    let lastSaved=Date.now()
    this.reportProgress(done,job.count,0,'sending',job)
    for(const f of job.files) {
      await this.assertNotCancelled(job)
      if(f.done || f.next>Date.now()) continue
      try { await this.transfer(job,f,api,put,ratio=>this.reportProgress(done,job.count,ratio,'sending',job)); f.error=null; f.errorCode=null; f.errorStage=null }
      catch(e) { if(await this.isCancelled(job.id))throw Error('queue_cancelled');if(await this.isPaused(job.id))throw Error('queue_paused');if(e.code==='recovery_cancelled'||signal?.aborted)throw e;retry(f,e) }
      if(f.done) done++
      this.reportProgress(done,job.count,0,'sending',job)
      // Every verified original is checkpointed before starting another file.
      if(f.done||Date.now()-lastSaved>15000) {
        await checkpoint()
        lastSaved=Date.now()
      }
    }
    if(job.files.every(f=>f.done)) {
      this.reportProgress(job.count,job.count,0,'finalizing',job)
      const result=await api('/orders/'+job.id+'/submit',{}, {'x-photobridge-upload-count':String(job.count)})
      check(result.order?.id===job.id && result.order.status && !['uploading','cancelled','deleted'].includes(result.order.status))
      if(result.order.number!=null)job.orderNumber=String(result.order.number)
      job.done=true
    }
    job.attempt=0
    job.error=null
    job.errorCode=null
    job.errorStage=null
    if(!job.done) job.next=Math.min(...job.files.filter(f=>!f.done).map(f=>f.next||0))
  }
  async recoverCommittedManifests(){
    // A power loss between writing the commit manifest and linking it must not strand a batch.
    for(const entry of await fs.readdir(this.root,{withFileTypes:true})){
      if(!entry.isDirectory()||!uuid(entry.name))continue
      const staged=path.join(this.root,entry.name,'manifest')
      try{
        const job=await this.read(staged)
        if(!uuid(job.id)||job.batch!==entry.name||!Array.isArray(job.files)||job.files.length!==job.count)continue
        await fs.link(staged,path.join(this.root,job.id+'.job')).catch(error=>{if(error.code!=='EEXIST')throw error})
      }catch{}
    }
  }
  interrupt(){if(this.active&&!this.active.controller.signal.aborted){this.active.controller.abort();return true}return false}
  async tick({wake=false,online=true}={}) {
    if(this.busy) return
    this.busy=true
    const summary={waiting:0,done:0,errors:0,uploads:[],issues:[],verified:0,total:0,recent:[],pending:[],cancelled:0,cancelResults:[],online}
    try {
      await fs.mkdir(this.root,{recursive:true})
      if(!this.recovered){await this.recoverCommittedManifests();this.recovered=true}
      for(const name of await fs.readdir(this.root)) {
        if(!name.endsWith('.job')) continue
        if(this.finished.has(name)){summary.done++;continue}
        try {
          const file=path.join(this.root,name),job=await this.read(file)
          const checkpoint=()=>atomic(file,this.vault.encryptString(JSON.stringify(job)))
          if(await this.isCancelled(job.id)&&!job.done&&!job.cancelled){
            if(online&&(!job.cancelNext||wake||job.cancelNext<=Date.now())){
              try{
                const result=await this.transport(job).cancelDraft()
                if(result.cancelled===true){job.cancelled=true;job.cancelledAt=Date.now();job.cancelIssue=null;job.orderNumber=result.orderNumber||job.orderNumber}
                else if(result.alreadySubmitted===true){job.done=true;job.completedAt=Date.now();job.orderNumber=result.orderNumber||job.orderNumber;summary.uploads.push({id:job.id,lab:job.lab,labName:job.labName,orderNumber:job.orderNumber,count:job.count,time:job.completedAt})}
                else throw Error('cancel_not_confirmed')
              }catch(error){job.cancelNext=Date.now()+15000;job.cancelIssue=error.status===401||error.status===403?'auth':error.status===404||error.status===405?'server_version':'retry'}
              await checkpoint()
            }
            if(!job.cancelled&&!job.done){summary.pending.push({id:job.id,owner:job.owner,lab:job.lab,labName:job.labName,count:job.count,verified:job.files.filter(f=>f.done).length,cancelling:true,cancelIssue:job.cancelIssue||(!online?'offline':'retry')});continue}
          }
          if(job.cancelled){summary.cancelled++;summary.cancelResults.push({id:job.id,lab:job.lab,labName:job.labName,orderNumber:job.orderNumber,count:job.count,time:job.cancelledAt||0});continue}
          if(!job.done&&online&&!await this.isPaused(job.id)&&(wake||!(job.next>Date.now()))) {
            if(wake){job.next=0;for(const f of job.files)if(!f.done)f.next=0}
            this.active={id:job.id,controller:new AbortController()}
            try { await this.process(job,checkpoint) } catch(e) {
              if(e.code==='recovery_cancelled'){job.cancelled=true;job.cancelledAt=Date.now()}
              else if(!await this.isCancelled(job.id)&&!await this.isPaused(job.id)){
                if(e.code==='upload_queue_incomplete'){for(const f of job.files){f.done=false;f.next=0}}
                retry(job,e)
              }
            } finally {this.active=null}
            if(job.done)job.completedAt=Date.now()
            await checkpoint()
            if(job.done)summary.uploads.push({id:job.id,lab:job.lab,labName:job.labName,orderNumber:job.orderNumber,count:job.count,time:job.completedAt})
          }
          if(job.cancelled){summary.cancelled++;summary.cancelResults.push({id:job.id,lab:job.lab,labName:job.labName,orderNumber:job.orderNumber,count:job.count,time:job.cancelledAt||0});continue}
          if(await this.isCancelled(job.id)&&!job.done){summary.pending.push({id:job.id,owner:job.owner,lab:job.lab,labName:job.labName,count:job.count,verified:job.files.filter(f=>f.done).length,cancelling:true,cancelIssue:job.cancelIssue||(!online?'offline':'retry')});continue}
          if(job.done) {
            this.finished.add(name);summary.done++
            if(Number.isFinite(job.completedAt))this.recent.set(job.id,{id:job.id,lab:job.lab,labName:job.labName,orderNumber:job.orderNumber,count:job.count,time:job.completedAt})
          }
          else {
            summary.waiting++;
            summary.pending.push({id:job.id,owner:job.owner,lab:job.lab,labName:job.labName,count:job.count,verified:job.files.filter(f=>f.done).length,paused:await this.isPaused(job.id)});
            summary.verified+=job.files.filter(f=>f.done).length
            summary.total+=job.count
            const failed=job.error?job:job.files.find(f=>f.error)
            if(failed){
              summary.errors++
              if(summary.issues.length<10)summary.issues.push({status:typeof failed.error==='number'?failed.error:null,code:failed.errorCode||'retry',stage:failed.errorStage||'queue',next:failed.next||null})
            }
          }
        } catch { summary.errors++ }
      }
      summary.recent=[...this.recent.values()].sort((a,b)=>b.time-a.time).slice(0,80)
      return summary
    } finally { this.busy=false }
  }
}
function retry(item,error) {
  item.attempt=(item.attempt||0)+1
  item.error=error.status||'retry'
  const safe=value=>typeof value==='string'&&/^[a-z0-9_-]{1,80}$/i.test(value)?value:null
  item.errorCode=safe(error.code)||safe(error.message)||'retry'
  item.errorStage=safe(error.stage)||'queue'
  item.next=Date.now()+Math.round(Math.min(120000,2000*2**Math.min(6,item.attempt))*(0.5+Math.random()/2))
}
module.exports={Queue}
