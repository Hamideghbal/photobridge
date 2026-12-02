import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{patchServer,patchUi,patchLegacyDayModal}=require('./r2155-archive-manual-invoices.cjs');
const read=p=>fs.readFileSync(p,'utf8'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const server='dist/api/server.js',asset='assets/index-UIRefine-v655-r84.js';
fs.writeFileSync(server,patchServer(read(server)));execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
const css='<style id="pb2155ArchiveInvoiceStyle">.labArchiveWorkspace .calendarGrid button small{white-space:normal;line-height:1.35;font-size:10px}.labArchiveWorkspace .archiveDayHead>span{white-space:normal;text-align:start}</style>';
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const changed=[],write=(name,value)=>{const path=root+'/'+name,bytes=Buffer.from(value);fs.writeFileSync(path,bytes);changed.push(name);for(const [ext,encode] of [['.br',b=>zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}})],['.gz',zlib.gzipSync]])if(fs.existsSync(path+ext)){fs.writeFileSync(path+ext,encode(bytes));changed.push(name+ext)}};
 write(asset,patchUi(read(root+'/'+asset)));execFileSync(process.execPath,['--check',root+'/'+asset],{stdio:'inherit'});
 const legacy='photobridge-r1967-lab-archive-mobile.js';write(legacy,patchLegacyDayModal(read(root+'/'+legacy)));execFileSync(process.execPath,['--check',root+'/'+legacy],{stdio:'inherit'});
 let html=read(root+'/index.html');if(!html.includes('id="pb2155ArchiveInvoiceStyle"'))html=html.replace('</head>',css+'</head>');
 html=html.replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('&archiveManual=r2155')?url:url+'&archiveManual=r2155');
 if(!html.includes('archiveManual=r2155'))throw Error('[R2155] missing cache key');
 html=html.replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('&archiveDay=r2156')?url:url+'&archiveDay=r2156');
 html=html.replace('/photobridge-r1967-lab-archive-mobile.js?v=r1968','/photobridge-r1967-lab-archive-mobile.js?v=r1968&archiveDay=r2156');
 if(!html.includes('archiveManual=r2155&archiveDay=r2156')||!html.includes('photobridge-r1967-lab-archive-mobile.js?v=r1968&archiveDay=r2156'))throw Error('[R2156] missing day UI cache keys');
 write('index.html',html);
 if(root.endsWith('/lab-desktop-ui')){
  const path=root+'/manifest.json',m=JSON.parse(read(path));
  for(const name of changed){const row=m.files.find(r=>r.name===name);if(row)row.sha256=sha(fs.readFileSync(root+'/'+name));else if(!/\.(br|gz)$/.test(name))throw Error('[R2155] manifest '+name);}
  m.build=sha(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();fs.writeFileSync(path,JSON.stringify(m));
 }
}
console.log('[R2155] manual invoices included in daily lab archive; R2156: invoice-only calendar with inline date selection');
