// Reuse the already signed Photographer uploader, with independently stored
// architecture slots and an architecture-bound manifest. The modern updater
// and its existing URLs/setting are not modified.
export function legacyNames(arch){
 if(!['ia32','x64'].includes(arch))throw Error('invalid_architecture');
 return {arch,cap:arch==='ia32'?'Ia32':'X64',bits:arch==='ia32'?'۳۲':'۶۴'};
}
export function legacyVariant(source,arch){
 const {cap}=legacyNames(arch);
 return source.replaceAll('Photographer','PhotographerLegacy'+cap)
  .replaceAll('photographerDesktop','photographerLegacy'+cap+'Desktop')
  .replaceAll('photographer-desktop','photographer-legacy-'+arch)
  .replaceAll('photographer_desktop','photographer_legacy_'+arch)
  .replaceAll('PHOTOGRAPHER_DESKTOP','PHOTOGRAPHER_LEGACY_'+cap.toUpperCase())
  .replaceAll('photoPending','photoLegacy'+cap+'Pending')
  .replaceAll('PhotoBridge-PhotographerLegacy'+cap,'PhotoBridge-Photographer-Legacy')
  .replaceAll('-x64','-'+arch)
  .replace(/^[ \t]*if \(old\?\.objectKey[^\n]*deleteStoredKeyBestEffort[^\n]*\n/gm,'');
}
export function legacyServerParts(routes,helpers){
 const imports="import {cleanLegacyUpdate,validateLegacyUpdate,sendLegacyUpdateFile,sealLegacyObject} from './photographer-legacy-update.js';\nimport {CopyObjectCommand as LegacyCopyObjectCommand} from '@aws-sdk/client-s3';\n";
 let declarations=imports,extraRoutes='';
 for(const arch of ['ia32','x64']){
  const {cap}=legacyNames(arch),prefix='PhotographerLegacy'+cap,setting='PHOTOGRAPHER_LEGACY_'+cap.toUpperCase()+'_RELEASE_SETTING_KEY';
  const base='/api/public/photographer-legacy-'+arch;
  declarations+=`const ${setting}='photographer_legacy_${arch}_release',photoLegacy${cap}Pending=new Map();
const clean${prefix}Update=(m,r)=>cleanLegacyUpdate(m,r,'${arch}');
const validate${prefix}Update=(m,r,get)=>validateLegacyUpdate(m,r,'${arch}',get);
`+legacyVariant(helpers,arch);
  extraRoutes+=`
   if(req.method==='GET' && ['${base}','${base}/download'].includes(url.pathname)){
     const release=await photographerLegacy${cap}DesktopReleaseSetting();
     if(!release?.verifiedManifest||!release.objectKey)return sendJson(res,404,{error:'release_not_found'});
     res.setHeader('Cache-Control','no-store');
     if(!url.pathname.endsWith('/download'))return sendJson(res,200,release.verifiedManifest);
     if(await sendLegacyUpdateFile(res,release,'${arch}',key=>s3Download.send(new GetObjectCommand({Bucket:S3_BUCKET,Key:key}))))return;
     return sendJson(res,404,{error:'release_not_found'});
   }
`+legacyVariant(routes,arch)
  // Never publish the presigned staging key: clients could still replace it
  // before the PUT URL expires. Validate a unique server-only copy instead.
  .replace('let verifiedManifest;', 'let verifiedManifest,publishedKey;')
  .replace(`try { verifiedManifest=await validate${prefix}Update(b.updateManifest,{version:item.version,name:item.name,bytes:actual,objectKey:item.key},key=>s3Download.send(new GetObjectCommand({Bucket:S3_BUCKET,Key:key}))); }`, `try {
    publishedKey=storageKey('platform/photographer-legacy-${arch}/published/'+crypto.randomUUID()+'-'+item.name);
    verifiedManifest=await sealLegacyObject({manifest:b.updateManifest,release:{version:item.version,name:item.name,bytes:actual,objectKey:item.key},arch:'${arch}',finalKey:publishedKey,copy:(from,to)=>s3.send(new LegacyCopyObjectCommand({Bucket:S3_BUCKET,Key:to,CopySource:encodeURIComponent(S3_BUCKET)+'/'+from.split('/').map(encodeURIComponent).join('/')})),get:key=>s3Download.send(new GetObjectCommand({Bucket:S3_BUCKET,Key:key}))});
  }`)
  .replace('objectKey: item.key, contentType: item.contentType, bytes: actual,', 'objectKey: publishedKey, contentType: item.contentType, bytes: actual,');
  if(!extraRoutes.includes("arch:'"+arch+"',finalKey:publishedKey")||!extraRoutes.includes('objectKey: publishedKey'))throw Error('Legacy publication isolation anchor missing: '+arch);
 }
 return {declarations,extraRoutes};
}
export function legacyAdmin(source,arch){
 const {cap,bits}=legacyNames(arch);
 return legacyVariant(source,arch)
  .replaceAll('pbR2301','pbR2356'+cap)
  .replaceAll("'photographer'","'photographer-legacy'")
  .replaceAll("m.channel==='photographer-legacy'","m.channel==='photographer-legacy'&&m.arch==='"+arch+"'")
  .replaceAll("m.channel!=='photographer-legacy'","(m.channel!=='photographer-legacy'||m.arch!=='"+arch+"')")
  .replaceAll('برنامه ویندوز عکاسان','برنامه Legacy عکاسان — '+bits+' بیت')
  .replaceAll('برنامه ویندوز عکاس','برنامه Legacy عکاس — '+bits+' بیت')
  .replaceAll('مدیریت Installer','Legacy '+bits+' بیت')
  .replaceAll('فایل امضای عکاس','فایل امضای Legacy '+bits+' بیت');
}
