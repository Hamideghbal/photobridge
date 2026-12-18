const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {stage,hash,snapshot,createShell,localEntry,validate,documents}=require('../ui-shell.cjs')
const {createUiUpdater}=require('../ui-update.cjs')
const v=n=>'2026-12-18-r'+n+'-local-photographer-shell'
const make=(n,change='')=>{
 const entries=[...documents.entries(),['/assets/photobridge-handover-vazirmatn.woff2','/assets/photobridge-handover-vazirmatn.woff2'],['/assets/main.js','/assets/main.js']]
 const bytes=new Map(entries.map(([p])=>[p,Buffer.from(p+(p==='/assets/main.js'?change:''))]))
 return {manifest:{format:1,revision:v(n),files:entries.map(([p,source])=>({path:p,source,sha256:hash(bytes.get(p)),size:bytes.get(p).length}))},bytes}
}
function work(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'pb2344-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));return root}
const request=(url,method='GET',dest='')=>({url:'https://photobridge.ir'+url,method,destination:dest,headers:new Headers()})
test('installer snapshot serves initial shell, store, CRM and font without a network request; API never comes from disk',async t=>{
 const root=work(t),old=make(2344),s=await stage(old.manifest,root,f=>old.bytes.get(f.path))
 let pass=0,handler
 const ses={protocol:{handle:(scheme,fn)=>{assert.equal(scheme,'https');handler=fn}},fetch:async(req,opts)=>{pass++;assert.equal(opts.bypassCustomProtocolHandlers,true);return new Response('network')}}
 const shell=createShell({ses,root:path.join(root,'cache'),bundled:s.dir});assert.equal(shell.install(),true)
 for(const [url,key,dest] of [['/photographer','/photographer','document'],['/photographer/login','/photographer','document'],['/photographer/orders/flow?pbDesktopContent=1','/photographer','iframe'],['/equipment-rental/book?pbDesktopFrameStore=1','/equipment-rental/book','iframe'],['/customer-crm.html?portal=photographer','/customer-crm.html','iframe'],['/assets/photobridge-handover-vazirmatn.woff2','/assets/photobridge-handover-vazirmatn.woff2','font']]){
  assert.equal(await (await handler(request(url,'GET',dest))).text(),old.bytes.get(key).toString())
 }
 assert.equal(pass,0)
 for(const [url,method,dest] of [['/api/auth/me','GET',''],['/api/customer/orders','POST',''],['/photographer?pbUiRevisionCheck=1','GET',''],['/photographer/invite/abc','GET','document'],['/equipment-rental/book','GET','document'],['/assets/main.js','POST',''],['/uploads/file','GET','']])assert.equal(await (await handler(request(url,method,dest))).text(),'network')
 assert.equal(pass,7)
})
test('changed bytes only; candidate cannot mix with active or survive an invalid transfer',async t=>{
 const root=work(t),old=make(2344),next=make(2345,'new'),bad=make(2346,'bad'),s=await stage(old.manifest,root,f=>old.bytes.get(f.path))
 let activeServer=next,reads=0,broken=false
 const ses={protocol:{handle(){}},fetch:async u=>{reads++;const p=new URL(u).pathname;const f=activeServer.manifest.files.find(f=>f.source===p);return new Response(broken?Buffer.from('bad'):activeServer.bytes.get(f.path))}}
 const cache=path.join(root,'cache'),shell=createShell({ses,root:cache,bundled:s.dir})
 await shell.prepare(next.manifest);assert.equal(reads,1);assert.equal(shell.active.manifest.revision,v(2344))
 assert.equal(await (await localEntry(request('/assets/main.js'),shell.active)).text(),old.bytes.get('/assets/main.js').toString())
 assert.equal(shell.commit(v(2345)),true);assert.equal(shell.active.manifest.revision,v(2345))
 assert.equal(createShell({ses,root:cache,bundled:s.dir}).active.manifest.revision,v(2345))
 activeServer=bad;broken=true;await assert.rejects(shell.prepare(bad.manifest));assert.equal(shell.active.manifest.revision,v(2345))
 assert.equal(shell.commit(v(2346)),false)
 const file=shell.active.files.get('/assets/main.js');fs.writeFileSync(path.join(shell.active.dir,file.sha256),'corrupt')
 assert.equal(createShell({ses,root:cache,bundled:s.dir}).active.manifest.revision,v(2344))
})
test('manifest rejects private paths, traversal, missing font and unauthenticated routes',()=>{
 const {manifest}=make(2344),f=manifest.files.at(-1)
 for(const p of ['/api/secret.js','/../bad.js','/uploads/a.js','/pb-native-shell/evil.js','https://evil.test/a.js'])assert.throws(()=>validate({...manifest,files:[...manifest.files.slice(0,-1),{...f,path:p,source:p}]}))
 assert.throws(()=>validate({...manifest,files:manifest.files.filter(f=>!f.path.endsWith('.woff2'))}))
})
test('native updater verifies before switching, keeps active editors intact',async()=>{
 const {EventEmitter}=require('node:events')
 let current=v(2344),safe=false,prepared=0,committed=0,reloads=0
 const wc=Object.assign(new EventEmitter(),{getURL:()=> 'https://photobridge.ir/photographer',isLoading:()=>false,executeJavaScript:async code=>code.includes('showApplied')?undefined:{revision:current,ready:true,safe},reloadIgnoringCache(){reloads++;current=v(2345);this.emit('did-finish-load')}})
 const shell={getManifest:async()=>make(2345).manifest,prepare:async()=>{prepared++;return true},commit:()=>{committed++;return true}}
 const u=createUiUpdater({win:{webContents:wc},ses:{clearCache:()=>{throw Error('must not erase browser cache')}},shell,online:()=>true,delay:async()=>{},now:()=>100000})
 assert.equal((await u.run()).status,'deferred');assert.equal(prepared,1);assert.equal(committed,0);assert.equal(reloads,0)
 safe=true;assert.equal((await u.run()).status,'applied');assert.equal(committed,1);assert.equal(reloads,1)
})
test('unchanged release checks only the tiny revision marker and does not download assets',async t=>{
 const root=work(t),old=make(2344),s=await stage(old.manifest,root,f=>old.bytes.get(f.path))
 const requests=[]
 const ses={protocol:{handle(){}},fetch:async u=>{requests.push(new URL(u).pathname);return new Response(v(2344))}}
 const shell=createShell({ses,root:path.join(root,'cache'),bundled:s.dir})
 const m=await shell.getManifest();assert.equal(m.revision,v(2344));assert.equal(await shell.prepare(m),true)
 assert.deepEqual(requests,['/pb-native-shell/revision.txt'])
})
