// Public UI only. Session cookies, API responses, uploads and user data remain on their existing paths.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const ORIGIN='https://photobridge.ir',MANIFEST='/pb-native-shell/manifest.json'
const documents=new Map([['/photographer','/pb-native-shell/photographer-entry.html'],['/equipment-rental/book','/pb-native-shell/rental-entry.html'],['/customer-crm.html','/pb-native-shell/crm-entry.html']])
const types={'.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.gif':'image/gif'}
const revision=v=>typeof v==='string'&&/^20\d{2}-\d{2}-\d{2}-r\d+[-\w]*$/.test(v)
const version=v=>Number(v.match(/-r(\d+)/)?.[1]||0)
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const MAX_FILE=32*1024*1024,MAX_TOTAL=384*1024*1024,MAX_FILES=3000
const staticPath=p=>typeof p==='string'&&/^\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+$/.test(p)&&!p.split('/').some(s=>s==='.'||s==='..')&&!/^\/(?:api|admin|uploads|offline-data|pb-native-shell)(?:\/|$)/i.test(p)&&!!types[path.extname(p).toLowerCase()]
function validate(m){
 if(!m||m.format!==1||!revision(m.revision)||version(m.revision)<2344||!Array.isArray(m.files)||m.files.length>MAX_FILES)throw Error('invalid_ui_manifest')
 let total=0;const keys=new Set()
 for(const f of m.files){
  const doc=documents.get(f?.path)
  if(!f||keys.has(f.path)||!(doc?f.source===doc:staticPath(f.path)&&f.source===f.path)||! /^[a-f0-9]{64}$/.test(f.sha256)||!Number.isSafeInteger(f.size)||f.size<=0||f.size>MAX_FILE)throw Error('invalid_ui_entry')
  keys.add(f.path);total+=f.size
 }
 if(total>MAX_TOTAL||[...documents.keys(),'/assets/photobridge-handover-vazirmatn.woff2'].some(p=>!keys.has(p)))throw Error('incomplete_ui_manifest')
 return m
}
const readManifest=dir=>validate(JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')))
function verify(dir,f){
 const b=fs.readFileSync(path.join(dir,f.sha256))
 if(b.length!==f.size||hash(b)!==f.sha256)throw Error('ui_integrity_mismatch')
 return b
}
function snapshot(dir){
 const m=readManifest(dir),files=new Map(m.files.map(f=>[f.path,f]))
 // Verify the complete snapshot before trusting any executable code.
 const seen=new Set()
 for(const f of files.values()){if(!seen.has(f.sha256)){verify(dir,f);seen.add(f.sha256)}}
 return {dir,manifest:m,files}
}
async function responseBytes(res,maximum){
 if(!res.ok||res.redirected)throw Error('ui_download_failed')
 const announced=Number(res.headers?.get?.('content-length')||0)
 if(announced>maximum&&(!res.headers?.get?.('content-encoding')||res.headers.get('content-encoding')==='identity'))throw Error('ui_download_too_large')
 const reader=res.body?.getReader()
 if(!reader){const b=Buffer.from(await res.arrayBuffer());if(b.length>maximum)throw Error('ui_download_too_large');return b}
 const parts=[];let size=0
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maximum)throw Error('ui_download_too_large');parts.push(Buffer.from(value))}return Buffer.concat(parts,size)}
 finally{await reader.cancel().catch(()=>{})}
}
async function getRevision(fetcher){
 const r=await fetcher(ORIGIN+'/pb-native-shell/revision.txt?v='+Date.now(),{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)})
 const v=(await responseBytes(r,512)).toString('utf8').trim()
 if(!revision(v)||version(v)<2344)throw Error('ui_revision_missing')
 return v
}
async function getManifest(fetcher){
 const res=await fetcher(ORIGIN+MANIFEST+'?v='+Date.now(),{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)})
 return validate(JSON.parse((await responseBytes(res,2*1024*1024)).toString('utf8')))
}
async function stage(m,root,reader,previous){
 validate(m);fs.mkdirSync(root,{recursive:true})
 const dir=fs.mkdtempSync(path.join(root,'stage-'))
 try{
  const prev=new Map((previous?.manifest.files||[]).map(f=>[f.sha256,f]))
  const unique=[...new Map(m.files.map(f=>[f.sha256,f])).values()]
  // Bounded parallel downloads; byte-for-byte identical assets are reused.
  let cursor=0,error=null
  await Promise.all(Array.from({length:Math.min(6,unique.length)},async()=>{
   while(!error&&cursor<unique.length){
    const f=unique[cursor++]
    try{
     let b
     if(prev.has(f.sha256))try{b=verify(previous.dir,f)}catch{}
     if(!b)b=await reader(f)
     if(b.length!==f.size||hash(b)!==f.sha256)throw Error('ui_integrity_mismatch: '+f.path)
     fs.writeFileSync(path.join(dir,f.sha256),b,{flag:'wx'})
    }catch(e){error=e}
   }
  }))
  if(error)throw error
  fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(m))
  return snapshot(dir)
 }catch(e){fs.rmSync(dir,{recursive:true,force:true});throw e}
}
function remoteReader(fetcher){return async f=>{
 let error
 for(let attempt=0;attempt<3;attempt++){
  try{
   const url=ORIGIN+f.source+'?pbShell='+f.sha256+(attempt?'&pbRetry='+Date.now()+'-'+attempt:'')
   const b=await responseBytes(await fetcher(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(90000)}),f.size)
   if(b.length!==f.size||hash(b)!==f.sha256)throw Error('ui_integrity_mismatch')
   return b
  }catch(e){error=e}
 }
 throw Error('ui_asset_failed: '+f.path+' ('+error?.message+')')
}}
function localEntry(request,snap){
 if(!snap||!['GET','HEAD'].includes(request.method)||request.headers?.has('range'))return null
 const u=new URL(request.url)
 if(u.origin!==ORIGIN||u.searchParams.has('pbUiRevisionCheck'))return null
 let key=u.pathname
 const isDocument=request.mode==='navigate'||['document','iframe','frame'].includes(request.destination)||['document','iframe','frame'].includes(request.headers?.get('sec-fetch-dest'))||request.headers?.get('accept')?.includes('text/html')
 if(/^\/photographer(?:\/|$)/.test(key)){
  if(!isDocument||u.searchParams.has('maintenance_preview')||!/^\/photographer(?:\/(?:login|gallery|orders|upload|archive|finance|album|album-design|ai|wallet|settings)(?:\/[^/]*)*)?\/?$/.test(key)||u.hash.startsWith('#reset='))return null
  key='/photographer'
 }else if(key==='/equipment-rental/book'){
  if(!isDocument||!(u.searchParams.get('pbDesktopFrameStore')==='1'||/PhotoBridgePhotographerDesktop\//.test(request.headers?.get('user-agent')||'')))return null
 }else if(key==='/customer-crm.html'){
  if(!isDocument||u.searchParams.get('portal')!=='photographer')return null
 }
 const f=snap.files.get(key)
 if(!f)return null
 // Immutable local files are checked on load; never substitute an unrelated revision.
 const content=verify(snap.dir,f)
 return new Response(request.method==='HEAD'?null:content,{headers:{'content-type':documents.has(key)?'text/html; charset=utf-8':types[path.extname(key).toLowerCase()],'cache-control':'no-store','x-content-type-options':'nosniff','x-photobridge-deploy-revision':snap.manifest.revision}})
}
function createShell({ses,root,bundled}){
 let active=null,pending=null,inflight=null
 try{active=snapshot(bundled)}catch{}
 try{
  const pointer=JSON.parse(fs.readFileSync(path.join(root,'current.json'),'utf8'))
  if(!/^stage-[A-Za-z0-9]+$/.test(pointer.dir))throw Error('invalid_pointer')
  const disk=snapshot(path.join(root,pointer.dir))
  if(!active||version(disk.manifest.revision)>=version(active.manifest.revision))active=disk
 }catch{}
 const fetcher=(url,options)=>ses.fetch(url,{...options,bypassCustomProtocolHandlers:true})
 // Use the normal Electron HTTPS stack for every non-local request.
 function install(){
  if(!active)return false
  ses.protocol.handle('https',async request=>{
   try{const response=localEntry(request,active);if(response)return response}catch{}
   return ses.fetch(request,{bypassCustomProtocolHandlers:true})
  })
  return true
 }
 async function prepare(m){
  if(!active)return false
  validate(m)
  if(m.revision===active.manifest.revision)return true
  if(version(m.revision)<version(active.manifest.revision))return false
  if(pending?.manifest.revision===m.revision)return true
  if(inflight){await inflight;return pending?.manifest.revision===m.revision}
  inflight=stage(m,root,remoteReader(fetcher),active).then(s=>{if(pending)fs.rmSync(pending.dir,{recursive:true,force:true});pending=s;return true}).finally(()=>{inflight=null})
  return inflight
 }
 function commit(target){
  if(active?.manifest.revision===target)return true
  if(pending?.manifest.revision!==target)return false
  const p=path.join(root,'current.json'),tmp=p+'.'+process.pid+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify({dir:path.basename(pending.dir)}))
  fs.renameSync(tmp,p)
  active=pending;pending=null
  // Keep the installed fallback untouched; prune previous cached snapshots after commit.
  for(const name of fs.readdirSync(root))if(/^stage-[A-Za-z0-9]+$/.test(name)&&name!==path.basename(active.dir))try{fs.rmSync(path.join(root,name),{recursive:true,force:true})}catch{}
  return true
 }
 async function check(){
  const target=await getRevision(fetcher)
  if(active?.manifest.revision===target)return active.manifest
  if(pending?.manifest.revision===target)return pending.manifest
  const m=await getManifest(fetcher)
  if(m.revision!==target)throw Error('ui_release_changed_during_check')
  return m
 }
 return {get active(){return active},install,getManifest:check,prepare,commit}
}
module.exports={ORIGIN,MANIFEST,documents,types,revision,version,staticPath,hash,validate,snapshot,stage,getManifest,remoteReader,localEntry,createShell}

