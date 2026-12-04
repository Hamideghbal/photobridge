// R2192: final Store installer admin, signed manual release only.
import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const server='dist/api/server.js',admin='dist/web/photobridge-admin-desktop-release-v62.js';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2192 anchor: '+a.slice(0,100));return s.replace(a,()=>b)};
export function patchServer(s){
 if(s.includes('/* R2192 signed Store manual release */'))return s;
 s="import {cleanStoreUpdate,validateStoreUpdate} from './store-native-update.js';\n/* R2192 signed Store manual release */\n"+s;
 const a=s.indexOf('function cleanStoreDesktopRelease('),b=s.indexOf('async function storeDesktopReleaseSetting()',a);
 if(a<0||b<=a)throw Error('R2192 Store cleaner bounds');
 let part=s.slice(a,b);
 part=once(part,'        version,','        verifiedManifest:cleanStoreUpdate(x.verifiedManifest,{version,name,bytes:Math.max(0,Number(x.bytes||0)||0)}),\n        version,');
 s=s.slice(0,a)+part+s.slice(b);
 const start=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/admin/store-desktop-release/upload')"),end=s.indexOf("if (req.method === 'GET' && url.pathname === '/api/admin/lab-desktop-release')",start);
 if(start<0||end<=start)throw Error('R2192 Store upload bounds');
 part=s.slice(start,end);
 const anchor="        if (!rawName.toLowerCase().endsWith('.exe')) return sendJson(res, 415, { error: 'installer_type_not_allowed' });";
 part=once(part,anchor,anchor+"\n        if (/^PhotoBridge-Store(?:-R\\d+)?-Setup-(\\d{1,5}\\.\\d{1,5}\\.\\d{1,5})-x64\\.exe$/i.exec(rawName)?.[1] !== version) return sendJson(res,400,{error:'store_installer_version_mismatch'});");
 part=once(part,'        const old = await storeDesktopReleaseSetting().catch(() => null);',"        let verifiedManifest;\n        try { verifiedManifest=await validateStoreUpdate(b.updateManifest,{version:item.version,name:item.name,bytes:actual,objectKey:item.key},key=>s3Download.send(new GetObjectCommand({Bucket:S3_BUCKET,Key:key}))); }\n        catch { return sendJson(res,400,{error:'invalid_store_update_manifest_or_installer'}); }\n        const old = await storeDesktopReleaseSetting().catch(() => null);");
 part=once(part,'{ version: item.version, name: item.name, objectKey: item.key,','{ verifiedManifest, version: item.version, name: item.name, objectKey: item.key,');
 return s.slice(0,start)+part+s.slice(end);
}
function write(file,s){const b=Buffer.from(s);fs.writeFileSync(file,b);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(b));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(b))}
export function run(){
 const read=f=>fs.readFileSync(f,'utf8');
 write(server,patchServer(read(server)));
 write(admin,read(admin));
 const index='dist/web/index.html',html=read(index);
 if(!html.includes('photobridge-admin-desktop-release-v62.js'))throw Error('R2192 admin loader missing');
 write(index,html.replace(/photobridge-admin-desktop-release-v62\.js(?:\?[^"'<> \r\n]*)?/g,'photobridge-admin-desktop-release-v62.js?v=r2192'));
 for(const f of [server,admin,'dist/api/store-native-update.js','dist/api/store-update-trust.cjs'])execFileSync(process.execPath,['--check',f],{stdio:'inherit'});
 console.log('[R2192] Store-specific signed EXE + JSON upload; manual download only');
}
