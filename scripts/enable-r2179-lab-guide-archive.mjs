import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{patchServer,patchGuide,patchThird,patchUi}=require('./r2179-lab-guide-archive.cjs');
const read=p=>fs.readFileSync(p,'utf8'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const server='dist/api/server.js',asset='assets/index-UIRefine-v655-r84.js',guide='photobridge-workflow-guides-v572.js',third='photobridge-r1372-third-header.js';
fs.writeFileSync(server,patchServer(read(server)));execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
const updatedGuide=patchGuide(read('dist/web/'+guide),read('scripts/r2179-lab-guide-runtime.js.txt'));new Function(updatedGuide);
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const changed=[],write=(name,value)=>{const path=root+'/'+name,bytes=Buffer.from(value);fs.writeFileSync(path,bytes);changed.push(name);for(const [ext,encode] of [['.br',b=>zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}})],['.gz',zlib.gzipSync]])if(fs.existsSync(path+ext)){fs.writeFileSync(path+ext,encode(bytes));changed.push(name+ext)}};
 write(asset,patchUi(read(root+'/'+asset)));execFileSync(process.execPath,['--check',root+'/'+asset],{stdio:'inherit'});
 write(guide,updatedGuide);write(third,patchThird(read(root+'/'+third)));execFileSync(process.execPath,['--check',root+'/'+third],{stdio:'inherit'});
 let html=read(root+'/index.html');
 if(!html.includes('id="pb2179LabGuideArchive"'))html=html.replace('</head>','<style id="pb2179LabGuideArchive">'+read('scripts/r2179-lab-guide-archive.css')+'</style></head>');
 for(const name of ['index-UIRefine-v655-r84.js',guide,third]){
  const re=new RegExp(name.replaceAll('.','[.]')+'(?:\\?[^"\\x27<>\\s]*)?','g');
  if(name===guide&&!re.test(html)){html=html.replace('</head>','<script defer src="/'+guide+'?labGuides=r2179"></script></head>');continue}
  re.lastIndex=0;
  html=html.replace(re,url=>url.includes('labGuides=r2179')?url:url+(url.includes('?')?'&':'?')+'labGuides=r2179');
 }
 html=html.replace(/photobridge-workflow-guides-v572[.]js\?[^"' <>\s]*/g,url=>url.includes('availableGuides=r2377')?url:url+'&availableGuides=r2377');
 html=html.replace(/photobridge-workflow-guides-v572[.]js[?][^"' <>\s]*/g,url=>url.includes('labTabs=r2390')?url:url+'&labTabs=r2390');
 write('index.html',html);
 if(root.endsWith('/lab-desktop-ui')){
  const path=root+'/manifest.json',m=JSON.parse(read(path));
  for(const name of changed){const row=m.files.find(r=>r.name===name);if(row)row.sha256=sha(fs.readFileSync(root+'/'+name));else if(!/\.(br|gz)$/.test(name))m.files.push({name,url:'/lab-desktop-ui/'+name,sha256:sha(fs.readFileSync(root+'/'+name))})}
  m.files.sort((a,b)=>a.name.localeCompare(b.name,'en'));m.build=sha(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();fs.writeFileSync(path,JSON.stringify(m));
 }
}
console.log('[R2179] compact archive fields and three Lab admin-connected video guide slots');
