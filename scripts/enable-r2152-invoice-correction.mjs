import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{patch2152}=require('./r2152-invoice-correction.cjs');
const asset='assets/index-UIRefine-v655-r84.js',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const read=n=>fs.readFileSync(root+'/'+n,'utf8');
 const changed=[];
 const write=(n,s)=>{const b=Buffer.from(s);fs.writeFileSync(root+'/'+n,b);changed.push(n);for(const [ext,encode] of [['.br',b=>zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}})],['.gz',zlib.gzipSync]])if(fs.existsSync(root+'/'+n+ext)){fs.writeFileSync(root+'/'+n+ext,encode(b));changed.push(n+ext)}};
 write(asset,patch2152(read(asset)));
 write('index.html',read('index.html').replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('&invoiceCorrection=r2152')?url:url+'&invoiceCorrection=r2152'));
 execFileSync(process.execPath,['--check',root+'/'+asset],{stdio:'inherit'});
 if(root.endsWith('lab-desktop-ui')){
  const m=JSON.parse(read('manifest.json'));
  for(const name of changed){const row=m.files.find(r=>r.name===name);if(row)row.sha256=hash(fs.readFileSync(root+'/'+name));else if(!/\.(br|gz)$/.test(name))throw Error('[R2152] manifest '+name);}
  m.build=hash(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();fs.writeFileSync(root+'/manifest.json',JSON.stringify(m));
 }
}
console.log('[R2152] confirmed correction progress, immediate row and native/web cache integrity');
