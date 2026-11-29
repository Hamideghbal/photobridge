'use strict';
const path=require('node:path'),crypto=require('node:crypto');
const fail=(code,message,status=400)=>Object.assign(Error(message),{code,status});
function configuredPath(value){const raw=String(value||'').trim().replace(/\//g,'\\'),parts=raw.slice(3).split('\\').filter(Boolean);if(raw.length>240||!/^[A-Za-z]:\\/.test(raw)||!parts.length||parts.some(p=>p==='.'||p==='..'||/[<>:"|?*\x00-\x1f]/.test(p)||/[ .]$/.test(p)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)))throw fail('storage_path_invalid','مسیر سایت معتبر نیست؛ یک پوشهٔ کامل روی هارد ویندوز تعیین کنید.');return raw[0].toUpperCase()+path.win32.normalize(raw).slice(1).replace(/\\$/,'');}
const markerName='.photobridge-folder-id.json',backupName='.photobridge-folder-id.backup.json';
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
async function readIdentity(io,file){
 try{
  const text=await io.readFile(file,'utf8');
  if(Buffer.byteLength(text)>512)return {kind:'invalid'};
  let value;try{value=JSON.parse(text)}catch{return {kind:'invalid'}}
  return value?.version===1&&validId(value.id)?{kind:'valid',id:value.id}:{kind:'invalid'};
 }catch(error){if(error.code==='ENOENT')return {kind:'missing'};throw error;}
}
async function exclusiveIdentity(io,file,id){
 let handle;
 try{handle=await io.open(file,'wx');await handle.writeFile(JSON.stringify({version:1,id}));await handle.sync();}
 catch(error){if(error.code!=='EEXIST')throw error;}
 finally{await handle?.close();}
 const value=await readIdentity(io,file);return value.kind==='valid'&&value.id===id;
}
// R2133: the backup lives on this workstation, not on the shared photo disk.
// Keep a per-account/per-native-root record; never accept a renderer path.
const normalizeIdentityPath=p=>process.platform==='win32'?path.win32.normalize(p).toLowerCase():path.normalize(p);
function privateBackupDirectory(storage){
 if(storage.identityBackupDirectory)return storage.identityBackupDirectory; // internal test injection, not IPC
 const home=process.platform==='win32'?(process.env.LOCALAPPDATA||path.join(require('node:os').homedir(),'AppData','Local')):path.join(require('node:os').homedir(),'.local','share');
 return path.join(home,'PhotoBridge','StorageBackup');
}
function insideDirectory(parent,child){
 const a=normalizeIdentityPath(parent),b=normalizeIdentityPath(child),relative=path.relative(a,b);
 return relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative));
}
async function rootIdentity(io,root){
 const st=await io.lstat(root,{bigint:true});
 if(!st.isDirectory()||st.isSymbolicLink())throw Error('storage_root_not_directory');
 const canonical=normalizeIdentityPath(await io.realpath(root));
 const birth=String(st.birthtimeNs??st.birthtimeMs??0),dev=String(st.dev??0),ino=String(st.ino??0);
 // Some network providers do not supply a stable file index. Store the
 // backup, but require online/explicit recovery when no strong proof exists.
 const fingerprint=Number(dev)>0&&Number(ino)>0&&Number(birth)>0?{dev,ino,birth}:null;
 return {canonical,fingerprint};
}
function sameRootProof(a,b){
 return Boolean(a?.canonical===b?.canonical&&a?.fingerprint&&b?.fingerprint&&
  a.fingerprint.dev===b.fingerprint.dev&&a.fingerprint.ino===b.fingerprint.ino&&a.fingerprint.birth===b.fingerprint.birth);
}
function privateBackupPath(storage,account,saved,proof){
 const directory=privateBackupDirectory(storage);
 if(!path.isAbsolute(directory)||insideDirectory(saved.path,directory)||insideDirectory(proof.canonical,directory))throw Error('storage_backup_not_independent');
 const key=crypto.createHash('sha256').update(JSON.stringify([String(account),String(saved.id)])).digest('hex');
 return {directory,file:path.join(directory,key+'.json'),key};
}
async function readPrivateBackup(io,location){
 try{
  const st=await io.lstat(location.file);
  if(!st.isFile()||st.isSymbolicLink()||st.size>8192)return null;
  const value=JSON.parse(await io.readFile(location.file,'utf8'));
  return value?.version===1&&value.key===location.key&&validId(value.folderId)&&typeof value.revision==='string'?value:null;
 }catch{return null;}
}
async function savePrivateBackup(io,location,value,proof,stillCurrent){
 await io.mkdir(location.directory,{recursive:true,mode:0o700});
 const directory=await io.lstat(location.directory);
 if(!directory.isDirectory()||directory.isSymbolicLink())throw Error('storage_backup_unsafe');
 if(insideDirectory(proof.canonical,await io.realpath(location.directory)))throw Error('storage_backup_not_independent');
 if(!stillCurrent())return false;
 const previous=await readPrivateBackup(io,location);
 if(JSON.stringify(previous)===JSON.stringify(value))return true;
 const temp=location.file+'.'+crypto.randomUUID()+'.tmp';let handle;
 try{
  handle=await io.open(temp,'wx',0o600);
  await handle.writeFile(JSON.stringify(value));await handle.sync();await handle.close();handle=null;
  if(!stillCurrent())return false;
  await io.rename(temp,location.file);
  return JSON.stringify(await readPrivateBackup(io,location))===JSON.stringify(value);
 }finally{await handle?.close().catch(()=>{});await io.unlink(temp).catch(()=>{});}
}
function hideMarker(file){
 // Cosmetic only. Never fail storage because the share disallows attributes.
 if(process.platform==='win32')try{require('node:child_process').execFile('attrib.exe',['+h',file],{windowsHide:true,timeout:3000},()=>{});}catch{}
}
async function recoverPairedMarker(storage,saved,target,stillCurrent,account,offline=false){
 const io=storage.fs,root=saved.path;
 if(!saved.id||!stillCurrent()||(!offline&&(!validId(target?.folderId)||!target.revision)))return false;
 const proof=await rootIdentity(io,root);
 const location=privateBackupPath(storage,account,saved,proof);
 const main=path.join(root,markerName),legacy=path.join(root,backupName);
 const mainValue=await readIdentity(io,main);
 const previous=await readPrivateBackup(io,location);
 const trusted=previous&&sameRootProof(previous.proof,proof);
 if(offline){
  if(saved.configurationBlocked||!trusted||!stillCurrent())return false;
  if(mainValue.kind==='valid')return mainValue.id===previous.folderId;
  if(mainValue.kind!=='missing'||!sameRootProof(proof,await rootIdentity(io,root))||!stillCurrent())return false;
  const recovered=await exclusiveIdentity(io,main,previous.folderId);if(recovered)hideMarker(main);return recovered;
 }
 if(mainValue.kind==='valid'&&mainValue.id!==target.folderId||mainValue.kind==='invalid')return false;
 const legacyValue=await readIdentity(io,legacy).catch(()=>({kind:'unavailable'}));
 const privateMatches=trusted&&previous.folderId===target.folderId&&previous.revision===target.revision;
 // A legacy backup is only accepted with a live matching server registration,
 // exactly as before. A newly mapped drive without either proof is never used.
 const legacyMatches=legacyValue.kind==='valid'&&legacyValue.id===target.folderId;
 if(mainValue.kind==='missing'&&!privateMatches&&!legacyMatches)return false;
 const live=await storage.target({signal:AbortSignal.timeout(650)});
 if(!stillCurrent()||!live.paired||!live.isThisDevice||live.folderId!==target.folderId||live.revision!==target.revision)return false;
 if(mainValue.kind==='missing'){
  const currentProof=await rootIdentity(io,root);
  if(!stillCurrent()||currentProof.canonical!==proof.canonical||
   (privateMatches&&!sameRootProof(proof,currentProof)))return false;
  if(!privateMatches){
   const check=await readIdentity(io,legacy);
   if(check.kind!=='valid'||check.id!==target.folderId)return false;
  }
  if(!stillCurrent()||!await exclusiveIdentity(io,main,target.folderId))return false;
  hideMarker(main);
 }
 // Existing valid root remains usable even if AppData is temporarily unwritable.
 const verified=await readIdentity(io,main);
 if(verified.kind!=='valid'||verified.id!==target.folderId||!stillCurrent())return false;
 const value={version:1,key:location.key,folderId:target.folderId,revision:target.revision,proof};
 let persisted=false;
 try{persisted=await savePrivateBackup(io,location,value,proof,stillCurrent);}catch{}
 if(persisted&&stillCurrent()){
  if(!previous||mainValue.kind==='missing')hideMarker(main);
  // Remove ONLY the matching legacy marker, and only after verified AppData
  // backup. A mismatched or damaged file is left untouched for the admin.
  if(legacyMatches){
   try{
    const currentProof=await rootIdentity(io,root);
    const check=await readIdentity(io,legacy);
    const active=await readIdentity(io,main);
    if(stillCurrent()&&currentProof.canonical===proof.canonical&&
      (!proof.fingerprint||sameRootProof(proof,currentProof))&&
      check.kind==='valid'&&check.id===target.folderId&&active.kind==='valid'&&active.id===target.folderId)
     await io.unlink(legacy);
   }catch{}
  }
 }
 return true;
}
function installConfiguredStorage(storage){
 const record=storage.record.bind(storage),status=storage.status.bind(storage);
 storage.record=async function(id){const result=await record(id);if(result.configurationBlocked)throw fail('storage_activation_required','مسیر سایت یا سیستم فعال تغییر کرده است؛ ذخیره‌سازی را دوباره فعال کنید.',409);return result};
 storage.announce=async function(){const account=this.account();const r=await this.request('/api/lab/storage-target/hello',{method:'POST',body:JSON.stringify({label:require('node:os').hostname().slice(0,100),folderPicker:typeof this.pollSitePicker==='function'})});const value=await r.json();this.checkAccount(account);if(!r.ok)throw fail(value.error||'storage_hello_failed',value.display||'سایت هنوز از اتصال مشترک ذخیره‌سازی پشتیبانی نمی‌کند.',r.status);return {...value,pairSupport:true}};
 storage.target=async function({signal}={}){const account=this.account();let response;try{response=await this.request('/api/lab/storage-target',signal?{signal}:{})}catch{throw fail('storage_offline','دریافت مسیر سایت به اینترنت نیاز دارد.',503)}if([502,503,504].includes(response.status))throw fail('storage_offline','دریافت مسیر سایت موقتاً در دسترس نیست.',response.status);const value=await response.json();this.checkAccount(account);if(!response.ok)throw Object.assign(fail(value.error||'storage_target_failed',value.display||'دریافت مسیر انجام نشد.',response.status),{data:value});return value};
 // R1451: a status read must never persist a root captured before a new selection.
 storage.status=async function(attempt=0){
  const account=this.account(),saved=this.store.get(this.key(account));
  const current=()=>{const value=this.store.get(this.key(account));return value?.id===saved?.id&&value?.path===saved?.path};
  const retry=()=>{if(attempt>=2)throw fail('storage_busy','مسیر در حال تغییر است؛ دوباره بازخوانی کنید.',409);return this.status(attempt+1)};
  try{
   // This is only a read of the already activated local root. Do not make an
   // offline workstation wait for the 30-second remote request timeout.
   // Activation, pairing and root changes still require a live server reply.
   const target=await this.target({signal:AbortSignal.timeout(650)});this.checkAccount(account);
   if(!current())return retry();
   if(target.paired){
    let matches=Boolean(saved&&target.isThisDevice&&await this.fs.readFile(path.join(saved.path,markerName),'utf8').then(text=>JSON.parse(text).id===target.folderId).catch(()=>false));
    if(saved&&target.isThisDevice){
     try{const restored=await recoverPairedMarker(this,saved,target,()=>{this.checkAccount(account);return current()&&!this.selection&&!this.writers?.size;},account);matches=matches||restored;}catch{}
    }
    this.checkAccount(account);if(!current())return retry();
    if(saved)this.store.set(this.key(account),{...saved,configurationBlocked:!matches});
    if(!matches)return {root:saved?this.descriptor(saved):null,permission:'denied',message:target.message};
    return status();
   }
   if(target.configured){
    const matches=saved&&saved.configurationRevision===target.revision&&saved.configuredPath===target.path&&target.active&&target.isThisDevice;
    if(!current())return retry();
    if(saved&&Boolean(saved.configurationBlocked)===Boolean(matches))this.store.set(this.key(account),{...saved,configurationBlocked:!matches});
    if(!matches)return {root:null,permission:'denied',configuredPath:target.path,message:'مسیر سایت تعیین شده است؛ فعال‌سازی ذخیره‌سازی را بزنید.'};
   }
  }catch(e){this.checkAccount(account);if(e.code!=='storage_offline')throw e;
   // No server activation/rotation while offline; only restore a previously
   // verified local identity on the same physical root, if it is provable.
   if(saved&&!saved.configurationBlocked){
    try{await recoverPairedMarker(this,saved,null,()=>{this.checkAccount(account);return current()&&!this.selection&&!this.writers?.size;},account,true);}catch{}
    if(!current())return retry();
   }
  }
  return status();
 };
 storage.activateConfigured=async function(force=false,revision){if(this.selection)throw fail('storage_busy','عملیات تعیین مسیر در حال انجام است.');this.selection=this.activateConfiguredOnce(force,revision).finally(()=>{this.selection=null});return this.selection};
 storage.activateConfiguredOnce=async function(force=false,revision){const account=this.account();if(this.writers.size)throw fail('download_busy','ابتدا منتظر پایان ذخیرهٔ سفارش جاری بمانید.');const target=await this.target();if(!target.configured)throw fail('storage_not_configured','ابتدا مسیر ذخیره‌سازی را در سایت مشخص کنید.');if(!target.isSelectedDevice)throw fail('not_selected_storage_device','این کامپیوتر سیستم اصلی انتخاب‌شده در سایت نیست؛ فعال‌سازی مجاز نیست.',403);if(!revision||revision!==target.revision)throw fail('storage_target_changed','مسیر سایت تغییر کرده است؛ آن را بازخوانی و دوباره فعال کنید.',409);const folder=configuredPath(target.path);let canonical;
 try{let current=folder.slice(0,3);for(const part of folder.slice(3).split('\\')){current=path.win32.join(current,part);if((await this.fs.lstat(current)).isSymbolicLink())throw fail('unsafe_link','پوشهٔ سایت شامل میان‌بر یا پیوند است؛ یک پوشهٔ واقعی مشخص کنید.')}canonical=await this.fs.realpath(folder);if(path.win32.normalize(canonical).toLowerCase()!==folder.toLowerCase()||!(await this.fs.stat(canonical)).isDirectory())throw fail('storage_folder_changed','پوشهٔ سایت معتبر نیست.');const probe=path.join(canonical,'.photobridge-check-'+crypto.randomUUID());let handle;try{handle=await this.fs.open(probe,'wx');await handle.writeFile('PhotoBridge');await handle.sync()}finally{await handle?.close();await this.fs.unlink(probe).catch(()=>{})}}catch(e){if(e.code==='unsafe_link')throw e;throw fail('folder_not_writable','پوشهٔ تعیین‌شده در سایت موجود نیست، هارد متصل نیست یا دسترسی نوشتن ندارد. آدرس سایت و دسترسی ویندوز را بررسی کنید.')}
 this.checkAccount(account);if(this.writers.size)throw fail('download_busy','ذخیرهٔ سفارش شروع شده است؛ پس از پایان دوباره فعال کنید.');let response;try{response=await this.request('/api/lab/storage-target/activate',{method:'POST',body:JSON.stringify({revision:target.revision,label:'PhotoBridge Lab · '+require('node:os').hostname().slice(0,70)})})}catch{throw fail('storage_offline','فعال‌سازی توسط سرور تأیید نشد؛ مسیر قبلی تغییر نکرد.',503)}const value=await response.json();this.checkAccount(account);if(!response.ok||response.status===202||!value.active||!value.isThisDevice||value.revision!==target.revision)throw Object.assign(fail(value.error||'activation_unconfirmed',value.display||'فعال‌سازی توسط سرور تأیید نشد.',response.status),{data:value});const confirmed=await this.target();this.checkAccount(account);if(!confirmed.active||!confirmed.isThisDevice||confirmed.revision!==target.revision||confirmed.path!==target.path)throw fail('activation_unconfirmed','سرور مسیر و سیستم را تأیید نکرد؛ دوباره فعال کنید.',409);this.store.set(this.key(account),{id:crypto.randomUUID(),path:canonical,configuredPath:target.path,configurationRevision:target.revision,selectedAt:new Date().toISOString(),configurationBlocked:false});return confirmed;
 };
 return storage;
}
module.exports={configuredPath,installConfiguredStorage};

