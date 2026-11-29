'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),os=require('node:os'),path=require('node:path');
const id=crypto.randomUUID(),other=crypto.randomUUID(),marker='.photobridge-folder-id.json',backup='.photobridge-folder-id.backup.json';
const source=fs.readFileSync('scripts/r2132-storage-identity-recovery.js','utf8');
const pair={paired:true,isThisDevice:true,folderId:id,revision:'rev'};
function fixture(initial={},options={}){
 const disk=new Map(Object.entries(initial)),writes=[],state={target:pair,confirm:true,denied:false};
 const root={queryPermission:async()=>state.denied?'denied':'granted',async getFileHandle(name,opt={}){
  if(!disk.has(name)){if(!opt.create)throw Object.assign(Error('missing'),{name:'NotFoundError'});disk.set(name,'');}
  return {getFile:async()=>({size:Buffer.byteLength(disk.get(name)),text:async()=>disk.get(name)}),createWritable:async()=>({write:async v=>{writes.push(name);disk.set(name,v)},close:async()=>{},abort:async()=>{}})};
 }};
 const ctx={PB1395Marker:marker,crypto,DOMException,window:{confirm:()=>state.confirm},Me:async()=>state.target,qs:async()=>root,Uc(){},...options};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {ctx,root,disk,writes,state};
}
const json=id=>JSON.stringify({version:1,id});
test('web UI no longer creates a visible backup; existing legacy backup can still restore',async()=>{
 const f=fixture({[marker]:json(id)});
 assert.equal((await f.ctx.pb2132Check(f.root,pair)).kind,'valid');
 assert.equal(f.disk.has(backup),false);assert.equal(f.writes.length,0);
 f.disk.set(backup,json(id));f.disk.delete(marker);
 assert.equal((await f.ctx.pb2132Check(f.root,pair)).kind,'restored');assert.equal(f.disk.get(marker),json(id));
});
test('missing both files never guesses; explicit confirmation restores existing pairing',async()=>{
 const f=fixture();assert.equal((await f.ctx.pb2132Check(f.root,pair)).kind,'missing');assert.equal(f.writes.length,0);
 f.state.confirm=false;await assert.rejects(f.ctx.pb2132SelectIdentity(f.root,pair),{name:'AbortError'});
 f.state.confirm=true;const identity=await f.ctx.pb2132SelectIdentity(f.root,pair);
 assert.equal(identity.id,id);assert.equal(identity.expectedPairRevision,'rev');assert.equal(f.disk.get(marker),json(id));
});
test('different marker, damaged marker, permission failure and revision change never silently overwrite',async()=>{
 const f=fixture({[marker]:json(other),[backup]:json(id)});assert.equal((await f.ctx.pb2132Check(f.root,pair)).kind,'different');assert.equal(f.writes.length,0);
 f.disk.set(marker,'{}');assert.equal((await f.ctx.pb2132Check(f.root,pair)).kind,'invalid');assert.equal(f.writes.length,0);
 f.state.confirm=false;await assert.rejects(f.ctx.pb2132SelectIdentity(f.root,pair),{name:'AbortError'});
 f.disk.delete(marker);f.state.denied=true;await assert.rejects(f.ctx.pb2132Check(f.root,pair));assert.equal(f.writes.length,0);
 f.state.denied=false;f.state.target={...pair,revision:'new'};await assert.rejects(f.ctx.pb2132Check(f.root,pair));assert.equal(f.writes.length,0);
});
test('invalid JSON can be restored only with explicit confirmation',async()=>{
 const f=fixture({[marker]:'{bad json',[backup]:json(id)});
 const result=await f.ctx.pb2132SelectIdentity(f.root,pair);assert.equal(result.id,id);assert.equal(f.disk.get(marker),json(id));
});
test('server recovery is a compare-and-swap no-op preserving every paired device',async()=>{
 const {selectStoragePair}=await import('../dist/api/lab-storage-pair.js');
 const device='pblab-12345678901234567890',peer='browser-12345678901234567890';
 const row={ui_preferences:{storageFolderPair:{folderId:id,revision:'rev',name:'Photos',devices:{[device]:{folderId:id},[peer]:{folderId:id}}}}};
 const calls=[];const c={query:async(sql)=>{calls.push(sql);return {rows:[row]}},release(){}};
 const args={pool:{connect:async()=>c},labId:'lab',deviceId:device,user:{labRole:'lab_admin'},body:{pairFolderId:id,expectedPairRevision:'rev',expectedPairFolderId:id}};
 assert.equal((await selectStoragePair(args)).folderId,id);assert(!calls.some(s=>s.startsWith('UPDATE')));
 await assert.rejects(selectStoragePair({...args,body:{...args.body,expectedPairRevision:'stale'}}),{status:409});
});
test('native AppData backup migrates legacy marker, survives restart and restores same root online/offline',async()=>{
 const {installConfiguredStorage}=require('../apps/lab-desktop/configured-storage.cjs');
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'pb2133-')),root=path.join(base,'photos'),privateDir=path.join(base,'AppData','StorageBackup');
 fs.mkdirSync(root);let saved={id:'root',path:root},offline=false,account='lab';
 const make=()=>installConfiguredStorage({account:()=>account,checkAccount:a=>assert.equal(a,account),key:()=> 'key',store:{get:()=>saved,set:(_,v)=>{saved=v}},fs:fs.promises,identityBackupDirectory:privateDir,record:async()=>saved,status:async()=>({root:saved,permission:'granted'}),descriptor:x=>x,request:async()=>{if(offline)throw Error('offline');return {ok:true,json:async()=>pair}},writers:new Map()});
 try{
  fs.writeFileSync(path.join(root,marker),json(id));fs.writeFileSync(path.join(root,backup),json(id));
  const original=make();assert.equal((await original.status()).permission,'granted');
  assert(!fs.existsSync(path.join(root,backup)),'old shared backup removed only after verified private copy');
  const files=fs.readdirSync(privateDir);assert.equal(files.length,1);
  const stored=JSON.parse(fs.readFileSync(path.join(privateDir,files[0]),'utf8'));assert.equal(stored.folderId,id);assert.equal(stored.revision,pair.revision);
  const restarted=make();fs.unlinkSync(path.join(root,marker));
  assert.equal((await restarted.status()).permission,'granted');assert.equal(fs.readFileSync(path.join(root,marker),'utf8'),json(id));
  fs.unlinkSync(path.join(root,marker));offline=true;
  await restarted.status();assert.equal(fs.readFileSync(path.join(root,marker),'utf8'),json(id));
  fs.unlinkSync(path.join(root,marker));account='other';await make().status();
  assert(!fs.existsSync(path.join(root,marker)),'another account cannot use the previous account backup');
  account='lab';await restarted.status();assert.equal(fs.readFileSync(path.join(root,marker),'utf8'),json(id));
  offline=false;fs.unlinkSync(path.join(root,marker));fs.writeFileSync(path.join(root,marker),json(other),{flag:'wx'});
  assert.equal((await restarted.status()).permission,'denied');assert.equal(fs.readFileSync(path.join(root,marker),'utf8'),json(other));
  fs.rmSync(root,{recursive:true,force:true});assert.equal((await restarted.status()).permission,'denied');assert.equal(saved.path,root);assert(!fs.existsSync(root));
  fs.mkdirSync(root);assert.equal((await restarted.status()).permission,'denied');assert(!fs.existsSync(path.join(root,marker)),'same path with new physical root is not proof');
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
test('private backup failure never removes shared backup or blocks valid photos root',async()=>{
 const {installConfiguredStorage}=require('../apps/lab-desktop/configured-storage.cjs');
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'pb2133-fail-')),root=path.join(base,'photos'),blocked=path.join(base,'file');
 fs.mkdirSync(root);fs.writeFileSync(blocked,'not a directory');
 let saved={id:'root',path:root};
 const storage=installConfiguredStorage({account:()=> 'lab',checkAccount(){},key:()=> 'key',store:{get:()=>saved,set:(_,v)=>{saved=v}},fs:fs.promises,identityBackupDirectory:blocked,record:async()=>saved,status:async()=>({root:saved,permission:'granted'}),descriptor:x=>x,request:async()=>({ok:true,json:async()=>pair}),writers:new Map()});
 try{
  fs.writeFileSync(path.join(root,marker),json(id));fs.writeFileSync(path.join(root,backup),json(id));
  assert.equal((await storage.status()).permission,'granted');assert.equal(fs.readFileSync(path.join(root,backup),'utf8'),json(id));
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
test('final web and native payload carry recovery code and correct hashes',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const asset='assets/index-UIRefine-v655-r84.js',text=fs.readFileSync(root+'/'+asset,'utf8');
  assert(text.includes('read:pb2132ReadPanel,'));assert(text.includes('return await pb2132GuardIdentity(root,target)'));assert(text.includes('function pb2132SelectIdentity'));assert(fs.readFileSync(root+'/index.html','utf8').includes('folderRecovery=r2132'));assert(fs.readFileSync(root+'/index.html','utf8').includes('privateStorageBackup=r2133'));
  if(root.endsWith('lab-desktop-ui')){const m=JSON.parse(fs.readFileSync(root+'/manifest.json','utf8'));const hash=v=>crypto.createHash('sha256').update(v).digest('hex');for(const name of [asset,'index.html'])assert.equal(m.files.find(f=>f.name===name).sha256,hash(fs.readFileSync(root+'/'+name)));assert.equal(m.build,hash(JSON.stringify(m.files)));}
 }
});

test('a genuinely new empty folder requires a separate explicit confirmation',async()=>{
 const f=fixture();let prompts=0;
 f.ctx.window.confirm=()=>++prompts===2;
 f.ctx.pb1395FolderId=async(root,create)=>{assert.equal(create,true);return other;};
 const selected=await f.ctx.pb2132SelectIdentity(f.root,pair);
 assert.equal(selected.id,other);assert.equal(prompts,2);assert.equal(selected.expectedPairRevision,undefined);
});

test('browser root guard recovers before hiding the verified shared folder',async()=>{
 const f=fixture({[backup]:json(id)});
 assert.equal(await f.ctx.pb2132GuardIdentity(f.root,pair),f.root);
 assert.equal(f.disk.get(marker),json(id));
 f.disk.set(marker,json(other));
 assert.equal(await f.ctx.pb2132GuardIdentity(f.root,pair),null);
 assert.equal(f.disk.get(marker),json(other));
});

test('installed native deferred-create handle reports ENOENT on getFile until writer closes; recover both markers',async()=>{
 const f=fixture();const disk=new Map(),writes=[];
 const root={queryPermission:async()=> 'granted',async getFileHandle(name,opts={}){
  // The bridge can return a descriptor for a nonexistent file. Actual stat
  // happens only inside getFile(); createWritable commits bytes on close().
  return {async getFile(){
   if(!disk.has(name))throw Error("ENOENT: no such file or directory, lstat 'E:\\app\\"+name+"'");
   return {size:Buffer.byteLength(disk.get(name)),text:async()=>disk.get(name)};
  },async createWritable(){
   assert.equal(opts.create,true);let pending;
   return {write:async v=>{pending=String(v)},close:async()=>{disk.set(name,pending);writes.push(name)},abort:async()=>{}};
  }};
 }};
 assert.equal((await f.ctx.pb2132Check(root,pair)).kind,'missing');
 const restored=await f.ctx.pb2132SelectIdentity(root,pair);
 assert.equal(restored.id,id);assert.equal(disk.get(marker),json(id));
 await f.ctx.pb2132BackupVerified(root,pair);assert.equal(disk.has(backup),false);
 disk.set(backup,json(id));disk.delete(marker);assert.equal((await f.ctx.pb2132Check(root,pair)).kind,'restored');
 assert.equal(disk.get(marker),json(id));assert.deepEqual(writes,[marker,marker]);
});
test('missing unrelated path or denied native stat is never treated as deleted marker',async()=>{
 const f=fixture();
 for(const err of [Object.assign(Error("ENOENT: no such file or directory, lstat 'E:\\other\\photo.jpg'"),{code:'ENOENT'}),Object.assign(Error('denied'),{code:'EACCES'})]){
  let touched=false;
  const root={getFileHandle:async()=>({getFile:async()=>{throw err},createWritable:async()=>{touched=true;throw Error('unexpected')}})};
  await assert.rejects(f.ctx.pb2132SelectIdentity(root,pair));assert.equal(touched,false);
 }
});

test('private identity backup does not change shared marker attributes',()=>{const native=fs.readFileSync('apps/lab-desktop/configured-storage.cjs','utf8');assert(!native.includes('attrib.exe'));assert(native.includes('R2133B'));});
