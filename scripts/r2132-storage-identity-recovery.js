// PB2132: marker recovery never changes the server pairing or guesses from a path name.
const PB2132Backup='.photobridge-folder-id.backup.json';
const pb2132Uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
const pb2132DownloadFolderMessages={
 paired_folder_unavailable:'مسیر مشترک ثبت است، اما این برنامه فعلاً به پوشه دسترسی ندارد. اتصال درایو و بخش «مسیر ذخیره روی هارد» را بررسی کنید.',
 paired_folder_check_failed:'بررسی پوشهٔ ثبت‌شده کامل نشد. اتصال درایو و اینترنت را بررسی کنید و دانلود را دوباره بزنید.',
 paired_folder_mismatch:'شناسهٔ پوشهٔ در دسترس با مسیر ثبت‌شده متفاوت است. اتصال همان درایو را بررسی کنید.',
 paired_folder_identity_unavailable:'مسیر ذخیره ثبت است، اما شناسهٔ پوشه پیدا نشد یا معتبر نیست. در بخش «مسیر ذخیره روی هارد»، وضعیت همان پوشه را بررسی کنید.'
};
function pb2132DownloadFolderError(code){
 return Object.assign(Error(code),{display:pb2132DownloadFolderMessages[code]});
}
async function pb2132RetryLocalRead(read){
 try{return await read();}
 catch(error){
  const transient=['EAGAIN','EBUSY','UnknownError','NotReadableError','InvalidStateError'];
  if(!transient.includes(error?.code)&&!transient.includes(error?.name))throw error;
  await new Promise(resolve=>setTimeout(resolve,300));
  return read();
 }
}
async function pb2132ReadBrowserRoot(){
 let failure;
 for(const name of [Iy+'_v2',Iy]){
  try{const root=await pb2132RetryLocalRead(()=>pb1143ReadRoot(name));if(root)return root;}
  catch(error){failure=error;}
 }
 if(failure)throw failure;
 return null;
}
async function pb2132StoredRoot(){
 return window.pbNativeFolder?pb2132RetryLocalRead(()=>window.pbNativeFolder.root()):pb2132ReadBrowserRoot();
}
function pb2132Missing(error,name){
 const message=String(error?.message||'');
 // Native lstat can fail on getFile(), even after a handle was returned.
 // Never interpret an explicit missing *different* path as our marker.
 if(/\blstat\b|\bstat\b|no such file or directory/i.test(message)&&/['"]/.test(message)&&!message.includes(name))return false;
 return error?.name==='NotFoundError'||error?.code==='ENOENT'||(/\bENOENT\b|no such file or directory/i.test(message)&&message.includes(name));
}
async function pb2132Read(root,name){
 let file;
 try{
  file=await pb2132RetryLocalRead(async()=>{
   const handle=await root.getFileHandle(name);
   return handle.getFile();
  });
 }catch(error){if(pb2132Missing(error,name))return {kind:'missing'};throw error;}
 if(file.size>512)return {kind:'invalid',size:file.size};
 let value;try{value=JSON.parse(await file.text())}catch(error){if(error instanceof SyntaxError)return {kind:'invalid',size:file.size};throw error;}
 return value?.version===1&&pb2132Uuid(value.id)?{kind:'valid',id:value.id}:{kind:'invalid',size:file.size};
}
async function pb2132Write(root,name,id,allowInvalid=false){
 const old=await pb2132Read(root,name);
 if(old.kind==='valid'){if(old.id!==id)throw Error('شناسهٔ متفاوت پیدا شد؛ هیچ شناسه‌ای تغییر نکرد.');return;}
 if(old.kind==='invalid'&&!allowInvalid)throw Error('شناسهٔ خراب است؛ تأیید مدیر لازم است.');
 const handle=await root.getFileHandle(name,{create:true});
 // Browser creates an empty file here; the installed Windows bridge instead
 // reserves a descriptor and only creates the physical file on writer.close().
 // Recheck via the missing-aware reader; do NOT call getFile() unconditionally.
 const check=await pb2132Read(root,name);
 if(check.kind==='valid'){if(check.id!==id)throw Error('شناسهٔ پوشه هم‌زمان تغییر کرد.');return;}
 if(check.kind==='invalid'&&!allowInvalid&&check.size!==0)throw Error('شناسهٔ پوشه هم‌زمان تغییر کرد.');
 if(old.kind==='invalid'&&check.kind==='invalid'&&old.size!==check.size)throw Error('شناسهٔ پوشه هم‌زمان تغییر کرد.');
 const writer=await handle.createWritable();
 try{await writer.write(JSON.stringify({version:1,id}));await writer.close();}
 catch(error){await writer.abort().catch(()=>{});throw error;}
 const verified=await pb2132Read(root,name);
 if(verified.kind!=='valid'||verified.id!==id)throw Error('بازیابی شناسه تأیید نشد.');
}
async function pb2132LiveTarget(){
 // The request helper already includes the device, session and portal headers.
 const target=await Me('/api/lab/storage-target',{cache:'no-store'});
 if(!target||target.queued||target.operationId)throw Error('تطبیق مسیر با سرور ممکن نیست؛ مسیر قبلی حفظ شد.');
 return target;
}
function pb2132SamePair(a,b){return a?.paired&&b?.paired&&a.isThisDevice&&b.isThisDevice&&pb2132Uuid(a.folderId)&&a.folderId===b.folderId&&a.revision&&a.revision===b.revision;}
// R2133: shared-folder backups are legacy read-only migration sources.
 // Only the installed native process may create a private AppData backup.
 // Old Windows clients can still explicitly restore via the live server.
 async function pb2132BackupVerified(root,target){ /* no shared backup writes */ }
let pb2132RecoveryFlight=null;
async function pb2132Check(root,target){
 if(!target?.paired||!target.isThisDevice||!pb2132Uuid(target.folderId))return {kind:'unregistered'};
 const main=await pb2132Read(root,PB1395Marker);
 if(main.kind==='valid'&&main.id!==target.folderId)return {kind:'different'};
 if(main.kind==='valid'){
  // A backup failure must not turn an already verified root into a red warning.
  try{await pb2132BackupVerified(root,target)}catch{}
  return {kind:'valid'};
 }
 if(main.kind==='invalid')return {kind:'invalid'};
 const backup=await pb2132Read(root,PB2132Backup);
 if(backup.kind!=='valid'||backup.id!==target.folderId)return {kind:backup.kind==='valid'?'different':'missing'};
 if(pb2132RecoveryFlight){await pb2132RecoveryFlight;const next=await pb2132Read(root,PB1395Marker);return {kind:next.kind==='valid'&&next.id===target.folderId?'valid':'missing'};}
 pb2132RecoveryFlight=(async()=>{
  if(!pb2132SamePair(target,await pb2132LiveTarget()))throw Error('تنظیمات مسیر در سرور تغییر کرده است.');
  if(await root.queryPermission({mode:'readwrite'})!=='granted')throw Error('دسترسی نوشتن پوشه تأیید نشد.');
  if(await pb2132Read(root,PB2132Backup).then(v=>v.kind==='valid'&&v.id===target.folderId)!==true)throw Error('نسخهٔ پشتیبان شناسه تغییر کرد.');
  await pb2132Write(root,PB1395Marker,target.folderId);
 })().finally(()=>{pb2132RecoveryFlight=null});
 await pb2132RecoveryFlight;
 return {kind:'restored'};
}
async function pb2132SelectIdentity(root,target){
 const marker=await pb2132Read(root,PB1395Marker);
 if(marker.kind==='valid'){
  if(target.paired&&marker.id!==target.folderId&&!window.confirm('این پوشه شناسهٔ متفاوتی دارد. آیا عمداً می‌خواهید مسیر مشترک لابراتوار تغییر کند؟ اتصال محیط‌های قبلی نیازمند تطبیق مجدد خواهد بود.'))throw new DOMException('انتخاب لغو شد.','AbortError');
  return {id:marker.id};
 }
 if(!target.paired){
  if(marker.kind==='invalid')throw Error('شناسه پوشه معتبر نیست؛ پوشه دیگری انتخاب کنید.');
  return {id:await pb1395FolderId(root,true)};
 }
 const backup=await pb2132Read(root,PB2132Backup);
 if(backup.kind==='valid'&&backup.id!==target.folderId)throw Error('شناسهٔ پشتیبان با مسیر ثبت‌شده متفاوت است؛ بازیابی انجام نشد.');
 if(!pb2132Uuid(target.folderId)||!target.isThisDevice||!target.revision)throw Error('این دستگاه برای بازیابی شناسه قبلی تأیید نشده است؛ از محیط ثبت‌شده یا پوشه دارای شناسه معتبر استفاده کنید.');
 if(backup.kind!=='valid'||marker.kind==='invalid'){
  if(!window.confirm('شناسهٔ پوشه حذف شده یا خراب است. فقط اگر مطمئن هستید همین پوشهٔ قبلی لابراتوار را انتخاب کرده‌اید، بازیابی شناسهٔ قبلی را تأیید کنید. عکس‌ها و اتصال سایر دستگاه‌ها تغییر نمی‌کنند.')){
   // A genuinely new empty directory remains selectable, but never as an implicit fallback.
   if(marker.kind==='missing'&&backup.kind==='missing'&&window.confirm('آیا عمداً پوشهٔ جدید و متفاوتی برای لابراتوار تعیین می‌کنید؟ اتصال محیط‌های قبلی نیازمند تطبیق مجدد خواهد بود.')){
    if(!pb2132SamePair(target,await pb2132LiveTarget()))throw Error('مسیر سرور تغییر کرده است؛ دوباره بررسی کنید.');
    return {id:await pb1395FolderId(root,true)};
   }
   throw new DOMException('بازیابی لغو شد.','AbortError');
  }
 }
 if(!pb2132SamePair(target,await pb2132LiveTarget()))throw Error('مسیر سرور تغییر کرده است؛ دوباره بررسی کنید.');
 await pb2132Write(root,PB1395Marker,target.folderId,marker.kind==='invalid');
 return {id:target.folderId,expectedPairRevision:target.revision,expectedPairFolderId:target.folderId};
}
async function pb2132ReadPanel(){
 const saved=await pb2132StoredRoot().then(root=>({root}),error=>({error}));
 let current=saved.root;
 Uc();
 let target;
 try{target=await pb2132LiveTarget()}catch(error){return {root:current,state:{paired:true,isThisDevice:false,message:'ارتباط با سرور برای تطبیق مسیر تأیید نشد؛ تنظیمات قبلی حفظ شده‌اند.',identityState:'unverified'}}}
 if(!target.paired)return {root:current,state:target};
 const result={...target};
 if(!target.isThisDevice){result.message='این محیط برای مسیر مشترک ثبت نشده است؛ همان پوشه را انتخاب کنید.';return {root:current,state:result};}
 if(saved.error){result.isThisDevice=false;result.message=pb2132DownloadFolderMessages.paired_folder_check_failed;return {root:current,state:result};}
 if(!current){result.isThisDevice=false;result.message='پوشه فعلاً در دسترس نیست یا شناسه تأیید نشده است؛ مسیر قبلی حفظ شده است. پس از اتصال دوباره بررسی کنید یا همان پوشه را انتخاب کنید.';return {root:current,state:result};}
 try{
  if(await current.queryPermission({mode:'readwrite'})!=='granted'){result.isThisDevice=false;result.message='دسترسی خواندن و نوشتن پوشه تأیید نشد؛ مسیر قبلی حفظ شده است.';}
  else{
   const check=await pb2132Check(current,target);
   if(check.kind==='restored')result.message='شناسه قبلی بازیابی شد؛ مسیر ذخیره‌سازی فعال است.';
   else if(check.kind==='valid')result.message='مسیر ذخیره‌سازی فعال است؛ شناسه پوشه تأیید شد.';
   else {result.isThisDevice=false;result.message=check.kind==='different'?'شناسه پوشه با مسیر ثبت‌شده متفاوت است؛ هیچ شناسه‌ای تغییر نکرد.':check.kind==='invalid'?'شناسه پوشه خراب است؛ برای بازیابی، همان پوشه را انتخاب و تأیید کنید.':'شناسه پوشه پیدا نشد؛ برای بازیابی شناسه قبلی، همان پوشه را انتخاب و تأیید کنید.';}
  }
 }catch{result.isThisDevice=false;result.message='خواندن یا بررسی شناسه پوشه موقتاً ناموفق بود؛ مسیر قبلی حفظ شده است.';}
 if(!result.isThisDevice){
  const previous=await pb2132PreviousBrowserRoot(current,target);
  if(previous){current=previous;result.isThisDevice=true;result.message='مسیر ذخیره‌سازی فعال است؛ شناسه پوشه تأیید شد.';}
 }
 return {root:current,state:result};
}

async function pb2132VerifyDownloadRoot(root,target,requestPermission){
 if(!root)throw pb2132DownloadFolderError('paired_folder_unavailable');
 const allowed=requestPermission?await Vs(root):await root.queryPermission({mode:'readwrite'})==='granted';
 if(!allowed)throw Error('folder_permission_denied');
 const result=await pb2132Check(root,target).catch(()=>{throw pb2132DownloadFolderError('paired_folder_check_failed');});
 if(result.kind==='valid'||result.kind==='restored')return root;
 throw pb2132DownloadFolderError(result.kind==='different'?'paired_folder_mismatch':'paired_folder_identity_unavailable');
}

async function pb2132RequireDownloadRoot(target){
 const root=await pb2132StoredRoot().catch(()=>{throw pb2132DownloadFolderError('paired_folder_check_failed');});
 try{return await pb2132VerifyDownloadRoot(root,target,true);}
 catch(error){
  const previous=await pb2132PreviousBrowserRoot(root,target);
  if(previous&&await pb2132LiveTarget().then(live=>pb2132SamePair(target,live),()=>false))return previous;
  throw error;
 }
}

async function pb2132PreviousBrowserRoot(current,target){
 if(window.pbNativeFolder||!current)return null;
 // An earlier picker could leave a stale newer record. A previously granted
 // browser handle is reusable only if its marker verifies the same server pair.
 try{
  const previous=await pb2132RetryLocalRead(()=>pb1143ReadRoot(Iy));
  if(previous&&!await current.isSameEntry(previous))return await pb2132VerifyDownloadRoot(previous,target,false);
 }catch{}
 return null;
}

async function pb2132GuardIdentity(root,target){
 try{
  const result=await pb2132Check(root,target);
  return result.kind==='valid'||result.kind==='restored'?root:null;
 }catch{return null;}
}
