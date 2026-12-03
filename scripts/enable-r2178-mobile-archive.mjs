import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{patchServer,patchUi}=require('./r2178-mobile-archive.cjs');
const read=p=>fs.readFileSync(p,'utf8'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const server='dist/api/server.js',asset='assets/index-UIRefine-v655-r84.js';
fs.writeFileSync(server,patchServer(read(server),read('scripts/r2178-mobile-archive-server.js.txt')));execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const changed=[],write=(name,value)=>{const path=root+'/'+name,bytes=Buffer.from(value);fs.writeFileSync(path,bytes);changed.push(name);for(const [ext,encode] of [['.br',b=>zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}})],['.gz',zlib.gzipSync]])if(fs.existsSync(path+ext)){fs.writeFileSync(path+ext,encode(bytes));changed.push(name+ext)}};
 write(asset,patchUi(read(root+'/'+asset),read('scripts/r2178-mobile-archive-ui.js.txt')));execFileSync(process.execPath,['--check',root+'/'+asset],{stdio:'inherit'});
 let html=read(root+'/index.html');
 if(!html.includes('id="pb2178MobileArchive"'))html=html.replace('</head>','<style id="pb2178MobileArchive">'+read('scripts/r2178-mobile-archive.css')+'</style></head>');
 html=html.replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('&mobileArchive=r2178')?url:url+'&mobileArchive=r2178');
 if(!html.includes('mobileArchive=r2178'))throw Error('[R2178] missing cache key');
 write('index.html',html);
 if(root.endsWith('/lab-desktop-ui')){
  const path=root+'/manifest.json',m=JSON.parse(read(path));
  for(const name of changed){const row=m.files.find(r=>r.name===name);if(row)row.sha256=sha(fs.readFileSync(root+'/'+name));else if(!/\.(br|gz)$/.test(name))throw Error('[R2178] manifest '+name);}
  m.build=sha(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();fs.writeFileSync(path,JSON.stringify(m));
 }
}
console.log('[R2178] mobile tariff suppression, compact cards, durable primary-device recovery');
