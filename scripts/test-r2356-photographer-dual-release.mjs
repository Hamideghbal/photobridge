import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {Readable} from 'node:stream';
import {payload,cleanLegacyUpdate,validateLegacyUpdate,sealLegacyObject} from '../dist/api/photographer-legacy-update.js';
import {legacyServerParts,legacyAdmin} from './r2356-photographer-dual-release.mjs';
const bytes=Buffer.from('test binary'),{privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
function signed(arch){
 const m={protocol:1,channel:'photographer-legacy',version:'1.0.28',arch,size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
 m.signature=crypto.sign(null,Buffer.from(payload(m)),privateKey).toString('base64');
 return m;
}
const release=arch=>({version:'1.0.28',name:'PhotoBridge-Photographer-Legacy-Setup-1.0.28-'+arch+'.exe',bytes:bytes.length,objectKey:'fixture'});
test('each architecture has its own signed pair; other bitness, modern channel and changed hash cannot be published',async()=>{
 for(const arch of ['ia32','x64']){
  const m=signed(arch),other=arch==='ia32'?'x64':'ia32';
  assert.deepEqual(cleanLegacyUpdate(m,release(arch),arch,publicKey),m);
  assert(!cleanLegacyUpdate(m,release(other),other,publicKey));
  assert(!cleanLegacyUpdate({...m,arch:other},release(other),other,publicKey));
  assert(!cleanLegacyUpdate({...m,channel:'photographer'},release(arch),arch,publicKey));
  assert(!cleanLegacyUpdate(m,{...release(arch),name:release(other).name},arch,publicKey));
  assert.deepEqual(await validateLegacyUpdate(m,release(arch),arch,async()=>({Body:Readable.from([bytes])}),publicKey),m);
  await assert.rejects(validateLegacyUpdate(m,release(arch),arch,async()=>({Body:Readable.from([Buffer.alloc(bytes.length)])}),publicKey),/hash_mismatch/);
 }
});
test('public file is a verified, isolated server-only copy, not the presigned upload key',async()=>{
 const arch='ia32',m=signed(arch),calls=[];
 const args={manifest:m,release:release(arch),arch,finalKey:'published/unique',copy:async(a,b)=>{calls.push(['copy',a,b])},get:async k=>{calls.push(['get',k]);return {Body:Readable.from([bytes])}},key:publicKey};
 assert.deepEqual(await sealLegacyObject(args),m);
 assert.deepEqual(calls,[['copy','fixture','published/unique'],['get','published/unique']]);
 await assert.rejects(sealLegacyObject({...args,finalKey:'fixture'}),/invalid_update_manifest/);
});
test('architecture detection distinguishes OS from 32-bit process, does not guess when unknown',async()=>{
 const src=fs.readFileSync('scripts/r2314-launch.js','utf8');
 const fn=vm.runInNewContext('('+src.slice(src.indexOf('async function detectWindowsArch('),src.indexOf(' function pickInstaller(')).trim()+')',{setTimeout:()=>0});
 const pick=vm.runInNewContext('('+src.slice(src.indexOf('function pickInstaller('),src.indexOf(' async function getInstallers(')).trim()+')');
 const testUa=async(ua,arch,legacy=false,values=null)=>{
  const nav={userAgent:ua,...(values?{userAgentData:{platform:'Windows',getHighEntropyValues:async()=>values}}:{})};
  const result=await fn(nav);assert.equal(result.arch,arch);assert.equal(result.legacy,legacy);
 };
 await testUa('Windows NT 6.1; WOW64','x64',true);
 await testUa('Windows NT 6.1; Win32','ia32',true);
 await testUa('Windows NT 10.0; Win64; x64','ia32',false,{architecture:'x86',bitness:'32',wow64:false});
 await testUa('Windows NT 10.0','x64',false,{architecture:'x86',bitness:'32',wow64:true});
 await testUa('Windows NT 10.0',null);
 await testUa('Android',null);
 const variants={ia32:'32',x64:'64-old',modern:'64-new'};
 assert.equal(pick({arch:'ia32'},variants),'32');assert.equal(pick({arch:'x64',legacy:true},variants),'64-old');assert.equal(pick({arch:'x64',legacy:false},variants),'64-old');assert.equal(pick({arch:null},variants),null);
 assert.equal(pick({arch:'ia32'},{modern:'64-new'}),null);assert.equal(pick({arch:'x64',legacy:false},{modern:'64-new'}),null);
});
test('final generated server/administrator has two independent slots and preserves auth and legacy manifest validation',()=>{
 const s=fs.readFileSync('dist/api/server.js','utf8'),admin=fs.readFileSync('dist/web/photobridge-admin-desktop-release-v62.js','utf8');
 for(const arch of ['ia32','x64']){
  const cap=arch==='ia32'?'Ia32':'X64';
  assert(s.includes("photographer_legacy_"+arch+"_release"));
  assert(s.includes('photoLegacy'+cap+'Pending'));
  assert(s.includes("validatePhotographerLegacy"+cap+"Update"));
  assert(s.includes("arch:'"+arch+"',finalKey:publishedKey"));
  assert(s.includes('/api/public/photographer-legacy-'+arch+'/download'));
  for(const suffix of ['', '/upload', '/upload/complete']){
   const p="'/api/admin/photographer-legacy-"+arch+"-release"+suffix+"'";
   const index=s.indexOf(p);assert(index>=0,p);assert.match(s.slice(index,index+220),/requireRole\(a, 'platform_admin'\)/);
   assert(admin.includes(p));
  }
  assert(admin.includes("m.arch==='"+arch+"'"));
 }
 assert(s.includes("photographer_desktop_release"));
 assert(admin.includes("m.channel==='photographer'"));
});
