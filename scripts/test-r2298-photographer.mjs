import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {createHash} from 'node:crypto'
const read=file=>fs.readFileSync(file,'utf8')
const server=read('dist/api/server.js')
const start=server.indexOf("if (req.method === 'POST' && url.pathname === '/api/public/photographer-signup')")
const route=server.slice(start,server.indexOf("if (req.method === 'POST' && url.pathname === '/api/public/photographer-signup/verify')",start))
async function signup(issuer_type,body={},existing=null) {
 const inv={issuer_type,issuer_lab_id:issuer_type==='lab'?'lab':null,code:'TEST'}
 const mobile='09120000000'
 let payload
 const context={pool:{},req:{method:'POST'},res:{},url:{pathname:'/api/public/photographer-signup'},
  bodyJson:async()=>({mobile,password:'test-password',inviteCode:'TEST',...body}),
  normalizePhotographerInviteCode:String,photographerInviteByCode:async()=>inv,photographerInviteUsable:()=>true,
  normalizeDigits:String,normalizeMobile:String,optionalLatLng:()=>({lat:null,lng:null}),
  photographerIdentityByMobile:async()=>existing,
  createSignupMobileChallenge:async(kind,number,p)=>{payload=p;return {challengeId:'test'}},
  sendJson:(_,status,data)=>({status,data,payload})}
 return vm.runInNewContext('(async()=>{'+route+'})()',context)
}
test('only lab invitations may defer the profile and OTP is still required',async()=>{
 assert.equal((await signup('lab')).data.error,'name_required')
 const result=await signup('lab',{name:'آرش'})
 assert.equal(result.payload.name,'آرش')
 assert.equal(result.status,202)
 assert.equal(result.data.verificationRequired,true)
 assert.equal(result.payload.quickLab,true)
 assert.equal(result.payload.locationLat,null)
 assert.equal(result.payload.birthJalali,'')
 assert.equal((await signup('lab',{password:'tiny',name:'آرش'})).data.error,'password_too_short')
 for(const issuer of ['rental','photographer'])assert.equal((await signup(issuer)).data.error,'name_required')
 assert.equal((await signup('lab',{}, {active:true,adminDeletedPhotographer:{userId:'removed'}})).data.error,'name_required')
})
test('native recovery hashes and browser fingerprint match the final bytes',()=>{
 const root='dist/web/',native=root+'lab-desktop-ui/',bundle='assets/index-UIRefine-v655-r84.js'
 const hash=data=>createHash('sha256').update(data).digest('hex')
 const manifest=JSON.parse(read(native+'manifest.json'))
 for(const name of ['index.html',bundle])assert.equal(manifest.files.find(f=>f.name===name).sha256,hash(fs.readFileSync(native+name)))
 assert.equal(manifest.build,hash(JSON.stringify(manifest.files)))
 const asset=bundle.replace('.js','.lab-'+hash(read(root+bundle)).slice(0,16)+'.js')
 assert.ok(server.includes('/'+asset+'?'))
 assert.ok(read(root+asset)===read(root+bundle))
 assert.ok(read(root+asset).includes('queue.commit(batch)'))
})
test('a verified lab challenge keeps shared credential proof and does not invent a location',async()=>{
 const {payload}=await signup('lab',{name:'آرش'})
 const source=server.slice(server.indexOf('async function completePublicPhotographerSignupVerification('),server.indexOf('async function resolvePasswordResetUser('))
 const queries=[],proof=[],noop=async()=>{}
 const db={release(){},async query(sql,params){
  queries.push(sql)
  if(sql.includes('INSERT INTO users')){
   assert.equal(params[3],null);assert.equal(params[4],null)
   return {rows:[{id:'owner'}]}
  }
  return {rowCount:0,rows:[]}
 }}
 const ctx={
  pool:{connect:async()=>db},normalizeMobile:String,normalizePhotographerInviteCode:String,
  lockAndVerifySignupChallenge:async(c,kind,id,code)=>{
   assert.equal(kind,'photographer')
   if(code!=='valid') throw Error('invalid_otp')
   return {payload,mobile:'09120000000',password_hash:'mock'}
  },
  photographerInviteByCode:async()=>({issuer_type:'lab',issuer_lab_id:'lab'}),
  photographerInviteUsable:()=>true,photographerIdentityByMobile:async()=>null,
  ensurePhotographerProfile:async(c,p)=>{assert.equal(p.lat,null);assert.equal(p.lng,null);return {studio_name:p.studioName}},
  upgradeLegacyRetouchPhotographer:noop,
  ensurePhotographerCoreAccount:async(c,p)=>({activeLabId:p.issuerLabId}),
  finishSignupCredential:async(c,id,challenge)=>proof.push([id,challenge.payload]),
  recordPhotographerInviteRedemptionPostCommit:noop,provisionPhotographerOptionalServices:noop
 }
 const verify=vm.runInNewContext(source+'\ncompletePublicPhotographerSignupVerification',ctx)
 await assert.rejects(verify('id','invalid',0),/invalid_otp/)
 assert.equal(queries.at(-1),'ROLLBACK')
 assert.equal(proof.length,0)
 const out=await verify('id','valid',0)
 assert.equal(out.labId,'lab')
 assert.equal(queries.at(-1),'COMMIT')
 assert.deepEqual(proof,[['owner',payload]])
})
