import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import crypto from 'node:crypto'
import vm from 'node:vm'
import {validatePhotographerUpdate,cleanPhotographerUpdate} from '../dist/api/photographer-native-update.js'
import {sign} from '../apps/photographer-desktop/sign.cjs'
const server=fs.readFileSync('dist/api/server.js','utf8')
test('only platform admin can publish matching signed photographer files, isolated from Store',async()=>{
 const keys=crypto.generateKeyPairSync('ed25519')
 const file=Buffer.from('installer')
 const updateManifest=sign(file,'1.0.2',keys.privateKey,keys.publicKey)
 const ctx={crypto,storageConfigured:true,MAX_UPLOAD_BYTES:1000000,
  safeFileName:String,storageKey:String,storagePresign:async()=>'/upload',storageStat:async()=>({ContentLength:file.length}),
  cleanPhotographerUpdate:(m,r)=>cleanPhotographerUpdate(m,r,keys.publicKey),
  validatePhotographerUpdate:(m,r)=>validatePhotographerUpdate(m,r,async()=>({Body:[file]}),keys.publicKey),
  sendJson:(_,status,data)=>({status,...data}),audit:async()=>{},requireRole:(a,b)=>a===b,bodyJson:async req=>req.body}
 let saved
 ctx.pool={query:async(sql,params)=>{
   assert.equal(params[0],'photographer_desktop_release')
   if(sql.includes('INSERT'))saved=JSON.parse(params[1])
   return {rows:[{value:saved}],rowCount:saved?1:0}
 }}
 const helpers=server.slice(server.indexOf('const PHOTOGRAPHER_DESKTOP_RELEASE_SETTING_KEY'),server.indexOf('const STORE_DESKTOP_RELEASE_SETTING_KEY'))
 const routes=server.slice(server.indexOf("    if(req.method==='GET' && ['/api/public/photographer-desktop-release'"),server.indexOf("    if (req.method === 'GET' && url.pathname === '/api/admin/store-desktop-release')"))
 const run=vm.runInNewContext(helpers+'\n(async (a,req,url,res={setHeader(){}})=>{'+routes+'})',ctx)
 const call=(suffix,body,role='platform_admin')=>run(role,{method:'POST',body},{pathname:'/api/admin/photographer-desktop-release/upload'+suffix})
 const data={name:'PhotoBridge-Photographer-Setup-1.0.2-x64.exe',version:'1.0.2',bytes:file.length}
 assert.equal((await call('',data,'customer')).status,403)
 const {uploadId}=await call('',data)
 assert.ok(uploadId)
 for(const patch of [{channel:'store'},{size:1},{sha256:'f'.repeat(64)}]){
   assert.equal((await call('/complete',{uploadId,updateManifest:{...updateManifest,...patch}})).status,400)
   assert.equal(saved,undefined)
 }
 assert.equal((await call('/complete',{uploadId,updateManifest})).status,200)
 assert.deepEqual(saved.verifiedManifest,updateManifest)
 const result=await run(null,{method:'GET'},{pathname:'/api/public/photographer-desktop-release'})
 assert.equal(result.sha256,updateManifest.sha256)
 assert.equal(result.objectKey,undefined)
})
