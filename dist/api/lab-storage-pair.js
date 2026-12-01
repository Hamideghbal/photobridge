import crypto from 'node:crypto';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const pairFor = row => row?.ui_preferences?.storageFolderPair;
export function storageDeviceAllowed(row, id) {
 const pair = pairFor(row);
 return Boolean(id && (pair ? pair.devices?.[id]?.folderId === pair.folderId : row?.primary_download_device_id === id));
}
export function pairedTarget(row, id) {
 const pair=pairFor(row); if(!pair)return null;
 const active=storageDeviceAllowed(row,id);
 const owner=pair.lockOwner||null, native=active&&pair.devices?.[id]?.kind==='native'&&/^pblab-[a-zA-Z0-9-]{20,110}$/.test(id||'');
 return {paired:true,configured:true,folderId:pair.folderId,revision:pair.revision,path:pair.name,
  active,isThisDevice:active,isSelectedDevice:active,registered:true,label:pair.name,locked:Boolean(owner),canManageLock:Boolean(native&&(!owner||owner===id)),
  message:active?'مسیر ذخیره‌سازی فعال است.':'مسیر ذخیره‌سازی در محیط دیگر تغییر کرده؛ مسیرها را یکسان کنید.',devices:[]};
}
export async function selectStoragePair({pool,labId,deviceId,user,body}) {
 if(user?.labRole!=='lab_admin')throw Object.assign(Error('lab_admin_required'),{status:403,display:'این تنظیمات فقط برای مدیر لابراتوار است.'});
 if(!/^[a-zA-Z0-9_-]{20,120}$/.test(deviceId||'')||!uuid.test(body.pairFolderId||''))throw Object.assign(Error('invalid_folder_identity'),{status:400,display:'شناسه پوشه معتبر نیست؛ دوباره پوشه را انتخاب کنید.'});
 const c=await pool.connect();try{
  await c.query('BEGIN');const row=(await c.query('SELECT ui_preferences,primary_download_device_id,primary_download_device_label FROM labs WHERE id=$1 FOR UPDATE',[labId])).rows[0];
  if(!row)throw Object.assign(Error('lab_not_found'),{status:404,display:'لابراتوار پیدا نشد.'});
  const old=pairFor(row),same=old?.folderId===body.pairFolderId;
  const conflict=(code,display)=>Object.assign(Error(code),{status:409,display});
  if(Object.hasOwn(body,'storageLocked')){
   if(typeof body.storageLocked!=='boolean'||!same||old.revision!==body.expectedPairRevision||old.folderId!==body.expectedPairFolderId)throw conflict('storage_pair_changed','تنظیمات مسیر تغییر کرده است؛ بازخوانی کنید.');
   if(!/^pblab-[a-zA-Z0-9-]{20,110}$/.test(deviceId)||old.devices?.[deviceId]?.kind!=='native'||!storageDeviceAllowed(row,deviceId)||(old.lockOwner&&old.lockOwner!==deviceId))throw Object.assign(Error('storage_lock_owner_required'),{status:403,display:'قفل فقط از برنامه ویندوز ثبت‌شده قابل تغییر است.'});
   const pair={...old,lockOwner:body.storageLocked?deviceId:null};
   await c.query("UPDATE labs SET ui_preferences=COALESCE(ui_preferences,'{}'::jsonb)||$2::jsonb,updated_at=now() WHERE id=$1",[labId,JSON.stringify({storageFolderPair:pair})]);
   await c.query('COMMIT');return pairedTarget({ui_preferences:{storageFolderPair:pair}},deviceId);
  }
  if(old?.lockOwner&&!same)throw conflict('storage_path_locked','مسیر در برنامه ویندوز قفل شده است؛ ابتدا قفل را در همان برنامه باز کنید.');
  if(body.expectedPairRevision!==undefined||body.expectedPairFolderId!==undefined){
   if(!same||old.revision!==body.expectedPairRevision||old.folderId!==body.expectedPairFolderId||!storageDeviceAllowed(row,deviceId))throw Object.assign(Error('storage_pair_changed'),{status:409,display:'مسیر مشترک یا دستگاه ثبت‌شده تغییر کرده است؛ بازیابی انجام نشد.'});
   await c.query('COMMIT');return pairedTarget(row,deviceId);
  }
  const devices=same?{...old.devices}:{};
  if(!devices[deviceId]&&Object.keys(devices).length>=16)throw Object.assign(Error('folder_device_limit'),{status:409,display:'تعداد اتصال‌های این پوشه بیش از حد است.'});
  devices[deviceId]={folderId:body.pairFolderId,kind:same&&old.devices?.[deviceId]?.kind==='native'?'native':body.kind==='native'&&/^pblab-[a-zA-Z0-9-]{20,110}$/.test(deviceId)?'native':'browser'};
  const pair={folderId:body.pairFolderId,name:same&&old.lockOwner?old.name:String(body.name||'پوشه ذخیره‌سازی').replace(/[\x00-\x1f]/g,'').slice(0,240),revision:same?old.revision:crypto.randomUUID(),devices,...(same&&old.lockOwner?{lockOwner:old.lockOwner}:{})};
  await c.query("UPDATE labs SET ui_preferences=COALESCE(ui_preferences,'{}'::jsonb)||$2::jsonb,primary_download_device_id=$3,primary_download_device_label=$4,primary_download_device_registered_at=now(),updated_at=now() WHERE id=$1",[labId,JSON.stringify({storageFolderPair:pair}),pair.lockOwner?row.primary_download_device_id:deviceId,pair.lockOwner?(row.primary_download_device_label||pair.name):pair.name]);
  await c.query('COMMIT');return pairedTarget({ui_preferences:{storageFolderPair:pair}},deviceId);
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
}
