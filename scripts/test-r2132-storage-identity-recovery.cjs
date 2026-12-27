'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),os=require('node:os'),path=require('node:path');
const id=crypto.randomUUID(),other=crypto.randomUUID(),marker='.photobridge-folder-id.json',backup='.photobridge-folder-id.backup.json';
const source=fs.readFileSync('scripts/r2132-storage-identity-recovery.js','utf8');
const pair={paired:true,isThisDevice:true,folderId:id,revision:'rev'};
function fixture(initial={},options={}){
 const disk=new Map(Object.entries(initial)),writes=[],state={target:pair,confirm:true,denied:false};
 const root={queryPermission:async()=>state.denied?'denied':'granted',async getFileHandle(name,opt={}){
  if(!disk.has(name)){if(!opt.create)throw new DOMException('missing','NotFoundError');disk.set(name,'');}
  return {getFile:async()=>({size:Buffer.byteLength(disk.get(name)),text:async()=>disk.get(name)}),createWritable:async()=>({write:async v=>{writes.push(name);disk.set(name,v)},close:async()=>{},abort:async()=>{}})};
 }};
 const ctx={PB1395Marker:marker,crypto,DOMException,setTimeout:fn=>fn(),window:{confirm:()=>state.confirm},Me:async()=>state.target,qs:async()=>root,Uc(){},...options};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {ctx,root,disk,writes,state};
}
const json=id=>JSON.stringify({version:1,id});
function downloadFixture(native){
 const f=fixture({[marker]:json(id)});
 const calls={picker:0,registration:0,browserReads:0,nativeReads:0,permission:0};
 let saved=f.root,readError;
 const read=async()=>{if(readError)throw readError;return saved;};
 Object.assign(f.ctx,{
  Iy:'folder-db',ai:()=>true,
  Hu:async()=>({...f.state.target,registered:true,locked:true}),
  pb1143ReadRoot:async()=>{calls.browserReads++;return read();},
  qs:async()=>{throw Error('paired download must use the stored handle directly');},
  Vs:async()=>{calls.permission++;return !f.state.denied;},
  no:async()=>{calls.picker++;throw Error('unexpected picker');},
  vc:async()=>{calls.registration++;throw Error('unexpected registration');}
 });
 if(native)f.ctx.window.pbNativeFolder={root:async()=>{calls.nativeReads++;return read();}};
 const flow=fs.readFileSync('scripts/r1450-download-workflow.js','utf8');
 vm.runInContext(flow.slice(flow.indexOf('function pb1450Code('),flow.indexOf('function pb1450Missing('))+
  flow.slice(flow.indexOf('async function pb1450ReadDevice('),flow.indexOf('// New order filenames')),f.ctx);
 return {...f,calls,clearSaved:()=>{saved=null;},failRead:error=>{readError=error;}};
}
for(const native of [false,true]){
 const client=native?'Windows':'browser';
 test(`${client}: manual and automatic downloads reuse the locked folder after permission is granted`,async()=>{
  const f=downloadFixture(native);
  f.ctx.Vs=async root=>{assert.equal(root,f.root);assert.equal(await root.queryPermission(),'denied');f.state.denied=false;return true;};
  f.state.denied=true;
  assert.equal(await f.ctx.pb1450Root(true),f.root);
  f.state.denied=true;
  assert.equal(await f.ctx.pb1450Root(false),f.root);
  assert.deepEqual(f.calls,{picker:0,registration:0,browserReads:native?0:2,nativeReads:native?2:0,permission:0});
 });
 test(`${client}: a permission, marker or read failure never opens the picker for a paired download`,async()=>{
  const f=downloadFixture(native);
  f.state.denied=true;
  await assert.rejects(f.ctx.pb1450Root(true),/folder_permission_denied/);
  f.state.denied=false;
  f.disk.set(marker,json(other));
  await assert.rejects(f.ctx.pb1450Root(true),/paired_folder_mismatch/);
  f.disk.delete(marker);
  await assert.rejects(f.ctx.pb1450Root(true),/paired_folder_identity_unavailable/);
  f.failRead(Error('temporary read error'));
  await assert.rejects(f.ctx.pb1450Root(true),/paired_folder_check_failed/);
  f.failRead(null);
  f.disk.set(marker,json(id));
  assert.equal(await f.ctx.pb1450Root(true),f.root);
  f.clearSaved();
  await assert.rejects(f.ctx.pb1450Root(true),/paired_folder_unavailable/);
  f.state.target={...pair,isThisDevice:false};
  await assert.rejects(f.ctx.pb1450Root(true),/not_primary_download_device/);
  assert.equal(f.calls.picker,0);
  assert.equal(f.calls.registration,0);
  assert.deepEqual(f.writes,[]);
 });
}
test('settings keeps the saved browser handle available for a new permission grant',async()=>{
 const f=downloadFixture(false);
 f.state.denied=true;
 const panel=await f.ctx.pb2132ReadPanel();
 assert.equal(panel.root,f.root);
 assert.equal(panel.state.isThisDevice,false);
 assert.match(panel.state.message,/دسترسی خواندن و نوشتن/);
 f.state.denied=false;
 assert.equal((await f.ctx.pb2132ReadPanel()).state.isThisDevice,true);
});
test('transient device and marker reads recover inside one download attempt',async()=>{
 const f=downloadFixture(true);
 let deviceReads=0,markerReads=0;
 f.ctx.Hu=async()=>{if(++deviceReads===1)throw Object.assign(Error('registration_offline'),{status:503});return {...pair,registered:true};};
 const getFileHandle=f.root.getFileHandle.bind(f.root);
 f.root.getFileHandle=async(...args)=>{if(++markerReads===1)throw Object.assign(Error('disk waking up'),{code:'EBUSY'});return getFileHandle(...args);};
 assert.equal(await f.ctx.pb1450Root(true),f.root);
 assert.deepEqual([deviceReads,markerReads,f.calls.picker],[2,2,0]);
 f.ctx.Hu=async()=>{deviceReads++;throw Object.assign(Error('login_required'),{status:401});};
 await assert.rejects(f.ctx.pb1450Root(true),/login_required/);
 assert.equal(deviceReads,3);
});
test('the registered device already checked for the order is reused to open its default folder',async()=>{
 const f=downloadFixture(false);
 f.ctx.Hu=async()=>{throw Error('unexpected second device request');};
 assert.equal(await f.ctx.pb1450Root(true,{...pair,registered:true}),f.root);
});
test('a stale browser record can reuse the previously registered and granted handle',async()=>{
 const f=downloadFixture(false),stale=fixture({[marker]:json(other)}).root;
 stale.isSameEntry=async handle=>handle===stale;
 f.ctx.pb1143ReadRoot=async name=>name==='folder-db_v2'?stale:f.root;
 assert.equal(await f.ctx.pb1450Root(true),f.root);
 assert.equal((await f.ctx.pb2132ReadPanel()).root,f.root);
 f.ctx.Me=async()=>({...pair,folderId:other,revision:'new'});
 await assert.rejects(f.ctx.pb1450Root(true),/paired_folder_mismatch/);
 assert.equal(f.calls.picker,0);
 assert.deepEqual(f.writes,[]);
});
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

test('final browser and Windows payloads preserve device and authorization headers on live folder checks',async()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const text=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8');
  const raw=text.includes('async function pb1567RawMe(')?'pb1567RawMe':'Me';
  const start=text.indexOf('async function '+raw+'(t,a={}){');
  const end=text.indexOf('const V=',start);
  assert(start>=0&&end>start,root);
  const ctx={Sr:()=> 'token',oh:()=> 'lab',yg:()=>null,localStorage:{getItem:()=> 'saved-device'},fetch:async(url,options)=>{
   assert.equal(url,'/api/lab/storage-target');
   assert.equal(options.headers['x-photobridge-device-id'],'saved-device');
   assert.equal(options.headers['x-photobridge-portal'],'lab');
   assert.equal(options.headers.authorization,'Bearer token');
   assert.equal(options.cache,'no-store');
   return {ok:true,json:async()=>pair};
  }};
  const targetStart=text.indexOf('async function pb2132LiveTarget()');
  const targetEnd=text.indexOf('\nfunction pb2132SamePair',targetStart);
  vm.createContext(ctx);
  vm.runInContext(text.slice(start,end)+(raw==='Me'?'':`\nconst Me=${raw};`)+'\n'+text.slice(targetStart,targetEnd),ctx);
  assert.equal(await ctx.pb2132LiveTarget(),pair);
  assert(text.includes('if (device.paired) return pb2132RequireDownloadRoot(device);'),root);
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

test('R2271 rejects UNC and mapped network drives but permits local and USB drives',async()=>{
 const {assertLocalStoragePath,configuredPath}=require('../apps/lab-desktop/configured-storage.cjs');
 const queried=[];
 const options={platform:'win32',driveType:async drive=>{queried.push(drive);return {'C:':3,'D:':2,'Z:':4}[drive]}};
 for(const value of ['\\\\server\\share\\photos','//server/share/photos','\\\\?\\UNC\\server\\share\\photos']){
  await assert.rejects(assertLocalStoragePath(value,options),e=>e.code==='network_storage_not_allowed');
  assert.throws(()=>configuredPath(value),e=>e.code==='network_storage_not_allowed');
 }
 assert.deepEqual(queried,[]);
 await assert.rejects(assertLocalStoragePath('Z:\\Photos',options),e=>e.code==='network_storage_not_allowed');
 await assertLocalStoragePath('C:\\Photos',options);
 await assertLocalStoragePath('D:\\Photos',options);
 assert.deepEqual(queried,['Z:','C:','D:']);
});
test('R2271 an unknown or disconnected drive never passes the selection guard',async()=>{
 const {assertLocalStoragePath}=require('../apps/lab-desktop/configured-storage.cjs');
 for(const driveType of [async()=>0,async()=>1,async()=>{throw Error('timeout')}])
  await assert.rejects(assertLocalStoragePath('Z:\\Photos',{platform:'win32',driveType}),e=>e.code==='storage_drive_unverified');
});
test('R2271 picker rejection warns before returning a selected path; cancellation and local selection are unchanged',async()=>{
 const {guardStoragePicker,assertLocalStoragePath}=require('../apps/lab-desktop/configured-storage.cjs');
 let selected={canceled:false,filePaths:['Z:\\Photos']},warnings=[],saved='C:\\Old';
 const storage={selectDirectory:async()=>selected};
 guardStoragePicker(storage,{check:value=>assertLocalStoragePath(value,{platform:'win32',driveType:async d=>d==='Z:'?4:3}),warn:async error=>warnings.push(error.message)});
 const choose=async()=>{const result=await storage.selectDirectory();if(!result.canceled)saved=result.filePaths[0]};
 await assert.rejects(choose,e=>e.code==='network_storage_not_allowed');assert.equal(saved,'C:\\Old');assert.equal(warnings.length,1);
 selected={canceled:true,filePaths:[]};await choose();assert.equal(saved,'C:\\Old');assert.equal(warnings.length,1);
 selected={canceled:false,filePaths:['D:\\Photos']};await choose();assert.equal(saved,'D:\\Photos');
});

for(const choose of [true,false]){
 test('R2383 native '+(choose?'manual':'automatic')+' download with legacy device reply verifies the live locked path without picker',async()=>{
  const f=downloadFixture(true);
  f.ctx.window.pbNativeStorage={};
  f.ctx.Hu=async()=>({registered:true,isThisDevice:true});
  assert.equal(await f.ctx.pb1450Root(choose),f.root);
  assert.equal(f.calls.nativeReads,1);
  assert.equal(f.calls.browserReads+f.calls.picker+f.calls.registration,0);
  f.state.target={...pair,isThisDevice:false};
  await assert.rejects(f.ctx.pb1450Root(choose),/not_primary_download_device/);
  f.state.target={...pair,folderId:other};
  await assert.rejects(f.ctx.pb1450Root(choose),/paired_folder_mismatch/);
  f.state.target=pair;
  f.clearSaved();
  await assert.rejects(f.ctx.pb1450Root(choose),/paired_folder_unavailable/);
  assert.equal(f.calls.picker,0)
 })
}

test('R2383 Windows download bundle validates native root before browser fallback',()=>{
 const src=fs.readFileSync('dist/web/lab-desktop-ui/assets/index-UIRefine-v655-r84.js','utf8');
 assert.ok(src.includes('async function pb2383Device('));
 assert.ok(src.includes('if (!root && choose && !native) root = await no();'));
 for(const match of src.matchAll(/await no\(\)|await window\.showDirectoryPicker\(/g))console.log('R2383 picker audit',src.slice(match.index-110,match.index+40).replace(/\s+/g,' '));
})
