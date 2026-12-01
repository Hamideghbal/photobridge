import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{patchFinance,patchStorage}=require('./r2151-finance-storage-lock.cjs');
const asset='assets/index-UIRefine-v655-r84.js',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const write=(n,s)=>{const b=Buffer.from(s);fs.writeFileSync(root+'/'+n,b);for(const [ext,encode] of [['.br',zlib.brotliCompressSync],['.gz',zlib.gzipSync]])if(fs.existsSync(root+'/'+n+ext))fs.writeFileSync(root+'/'+n+ext,encode(b));};
 const read=n=>fs.readFileSync(root+'/'+n,'utf8');
 write(asset,patchStorage(patchFinance(read(asset))));
 write('index.html',read('index.html').replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('&confirmedFinance=r2151')?url:url+'&confirmedFinance=r2151&storageLock=r2151'));
 execFileSync(process.execPath,['--check',root+'/'+asset],{stdio:'inherit'});
 if(root.endsWith('lab-desktop-ui')){
  const m=JSON.parse(read('manifest.json'));
  for(const name of [asset,'index.html'])for(const ext of ['','.br','.gz']){const row=m.files.find(r=>r.name===name+ext);if(row)row.sha256=hash(fs.readFileSync(root+'/'+name+ext));else if(!ext)throw Error('[R2151] manifest '+name);}
  m.build=hash(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();write('manifest.json',JSON.stringify(m));
 }
}
console.log('[R2151] confirmed financial records and paired storage lock');
