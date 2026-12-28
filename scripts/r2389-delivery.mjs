import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync,brotliCompressSync,brotliDecompressSync,constants} from 'node:zlib';
import assert from 'node:assert/strict';
const web='dist/web/',native=web+'lab-desktop-ui/',bundle='assets/index-UIRefine-v655-r84.js',backup='assets/pb2382-local.js';
const read=p=>fs.readFileSync(p),hash=b=>createHash('sha256').update(b).digest('hex');
const fingerprint=bundle.replace('.js','.lab-'+hash(read(web+bundle)).slice(0,16)+'.js');
assert.ok(read('dist/api/server.js').toString().includes(fingerprint));
assert.deepEqual(read(web+fingerprint),read(web+bundle));
fs.copyFileSync(native+bundle,native+backup);
const manifest=native+'manifest.json',m=JSON.parse(read(manifest));
function refresh(file){
 const bytes=read(file);
 for(const [suffix,zip,unzip] of [['.gz',gzipSync,gunzipSync],['.br',b=>brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}),brotliDecompressSync]]){
   if(!fs.existsSync(file+suffix))continue;
   fs.writeFileSync(file+suffix,zip(bytes));
   assert.deepEqual(unzip(read(file+suffix)),bytes,file+suffix);
 }
}
for(const root of [web,native]){
 const files=[bundle,'assets/index-UIRefine-v586.css','index.html',root===web?fingerprint:backup];
 for(const file of files){
   refresh(root+file);
   if(file.endsWith('.js')){
     const js=read(root+file).toString();
     for(const token of ['pb2388Frame','pb2388Print(','pb2389Editor','pb2389Directory(t)','تأیید حذف','pbLabFit:true','f(1);S(.5);I(.5)'])assert.ok(js.includes(token),file+' '+token);
     const fn=js.slice(js.indexOf('function pb2167TariffColumns('),js.indexOf('function pb2167IsExtraTariff('));
     assert.ok(fn&&!fn.includes("'design'"));
   }
   if(root!==native)continue;
   for(const suffix of ['','.br','.gz']){
     const entry=m.files.find(row=>row.name===file+suffix);
     if(!entry){assert.ok(suffix);continue}
     const b=read(root+entry.name);entry.sha256=hash(b);
     if('size' in entry)entry.size=b.length;
   }
 }
}
m.build=hash(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();
fs.writeFileSync(manifest,JSON.stringify(m));refresh(manifest);
assert.deepEqual(read(native+backup),read(native+bundle));
console.log('R2389 verified Lab browser fingerprint, compressed files, Windows fallback and manifest');
