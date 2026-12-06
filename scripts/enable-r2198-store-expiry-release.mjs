import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2198 anchor '+a.slice(0,100));return s.replace(a,()=>b)};
export function patchServer(s,route){
 if(s.includes('/* R2198 Store expiry */'))return s;
 s="import {expiryDate,startStoreNotices} from './store-subscription-notices.js';\n/* R2198 Store expiry */\n"+s;
 s=once(s,"    if (req.method === 'POST' && url.pathname === '/api/admin/equipment-rental/shops') {",route+"    if (req.method === 'POST' && url.pathname === '/api/admin/equipment-rental/shops') {");
 s=once(s,'startLabSubscriptionNotices({pool,sendSms,normalizeMobile,publicUrl:PUBLIC_APP_URL});','startLabSubscriptionNotices({pool,sendSms,normalizeMobile,publicUrl:PUBLIC_APP_URL});startStoreNotices({pool,sendSms,normalizeMobile,publicUrl:PUBLIC_APP_URL});');
 const a=s.indexOf("if(req.method==='GET'&&url.pathname==='/api/rental/desktop-release')"),b=s.indexOf("if(req.method==='GET'&&url.pathname==='/api/rental/desktop-ui-manifest')",a);
 if(a<0||b<=a)throw Error('R2198 release route missing');
 let part=s.slice(a,b);
 part=once(part,'const managed=await storeDesktopReleaseSetting().catch(()=>null);','res.setHeader("Cache-Control","private, no-store");const managed=await storeDesktopReleaseSetting();');
 part=once(part,'if(managed?.objectKey&&storageConfigured){try{','if(managed?.objectKey){if(!storageConfigured)return sendJson(res,503,{error:"release_storage_unavailable"});try{');
 // FIX5 Win10/11: read-only signed manifest metadata for the existing manual release; never enable automatic installation.
 part=once(part,"source:'admin-upload',name:managed.name||null","source:'admin-upload',manualOnly:true,releaseTrack:'shared-manual',verifiedManifest:managed.verifiedManifest||null,name:managed.name||null");
 part=once(part,'}catch{}}const file=','}catch{return sendJson(res,503,{error:"release_download_unavailable"});}}const file=');
 // R2199: retain the checksum-verified first-party ZIP strictly as the no-managed-release fallback.
 part=once(part,"const file='PhotoBridge-Store-R60-Setup-1.0.0-x64.exe'","const file='PhotoBridge-Store-R1089-Setup-1.0.3-x64.zip'");
 part=once(part,"version:localAvailable?'1.0.0':externalVersion","version:localAvailable?'1.0.3':externalVersion");
 s=s.slice(0,a)+part+s.slice(b);
 return s;
}
export function patchAdmin(s,ui){
 if(s.includes('async function pb2198RenewUntil('))return s;
 for(const [name,args,call] of [['pb1824RenewCameraShop','s','s'],['pb1969RenewFrameShop','s,button','s,button']]){
  const a=s.indexOf('async function '+name+'('),b=s.indexOf('\nasync function ',a+1);
  if(a<0||b<=a)throw Error('R2198 renewal bounds '+name);
  s=s.slice(0,a)+'async function '+name+'('+args+'){return pb2198RenewUntil('+call+');}\n'+s.slice(b);
 }
 return once(s,'async function managerAccess(s){',ui+'\nasync function managerAccess(s){');
}
export function patchPortal(s,banner){
 if(s.includes('id="pb2198StoreExpiryRuntime"'))return s;
 s=s.replace(/photobridge-store-desktop-install-r60\.js(?:\?[^"'<>\s]*)?/g,'photobridge-store-desktop-install-r60.js?v=r2198');
 if(!s.includes('photobridge-store-desktop-install-r60.js?v=r2198'))throw Error('R2198 installer script missing');
 const end=s.lastIndexOf('</body>');if(end<0||/<\/script/i.test(banner))throw Error('R2198 portal boundary');
 return s.slice(0,end)+'<script id="pb2198StoreExpiryRuntime">'+banner+'</script>'+s.slice(end);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));}
export function run(){
 const read=f=>fs.readFileSync(f,'utf8'),server='dist/api/server.js',admin='dist/web/photobridge-v904r19-admin-stores.js',portal='dist/api/equipment-rental-portal.html',index='dist/web/index.html',installer='dist/web/photobridge-store-desktop-install-r60.js',uploader='dist/web/photobridge-admin-desktop-release-v62.js';
 write(server,patchServer(read(server),read('scripts/r2198-store-expiry-route.txt')));
 write(admin,patchAdmin(read(admin),read('scripts/r2198-store-expiry-ui.txt')));
 write(portal,patchPortal(read(portal),read('scripts/r2198-store-expiry-banner.js.txt')));
 write(installer,read('scripts/r2198-store-installer.js.txt'));
 let up=read(uploader);
 up=once(up,"const VERSION='R2192';","const VERSION='R2198';");
 up=once(up,"await api('/api/admin/store-desktop-release/upload/complete',{method:'POST',body:JSON.stringify({uploadId:start.uploadId,updateManifest})});","const completed=await api('/api/admin/store-desktop-release/upload/complete',{method:'POST',body:JSON.stringify({uploadId:start.uploadId,updateManifest})});\n          const verified=(await api('/api/admin/store-desktop-release')).release;\n          if(completed.release?.version!==version||verified?.version!==version||verified?.verifiedManifest?.sha256!==updateManifest.sha256||verified?.bytes!==file.size)throw Error('release_readback_failed');");
 up=once(up,"'آپلود برنامه انجام نشد. دوباره تلاش کن.'","e?.message==='release_readback_failed'?'فایل بارگذاری شد اما نسخه فعال و هش آن در بازخوانی سرور تأیید نشد.':'آپلود برنامه انجام نشد. دوباره تلاش کن.'");
 write(uploader,up);
 write(index,read(index).replace(/photobridge-admin-desktop-release-v62\.js(?:\?[^"'<>\s]*)?/g,'photobridge-admin-desktop-release-v62.js?v=r2198').replace(/photobridge-v904r19-admin-stores\.js(?:\?[^"'<>\s]*)?/g,'photobridge-v904r19-admin-stores.js?v=r2198'));
 for(const f of [server,admin,installer,uploader,'dist/api/store-subscription-notices.js'])execFileSync(process.execPath,['--check',f],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2198] exact Tehran expiry, manager notices, verified installer selection and readback');
}
