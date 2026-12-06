// Final native snapshot patch: keep native-specific finance and order assets intact.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {brotliCompressSync,gzipSync} from 'node:zlib';
import {patchHeaders} from './enable-r2221-lab-marketer-workspace.mjs';
const web='dist/web', root=web+'/lab-desktop-ui';
const files=['lab-marketers-nav-r2221.js','lab-marketers-r2221.js','lab-marketers-workspace-r2221.css','lab-marketers-r2220.css','lab-marketers-control-r2220.css','lab-marketers-manager-r2224.html','photobridge-r1147-lab-admin-header.js','photobridge-r1372-third-header.js','photobridge-r1372-third-header.css','index.html'];
fs.writeFileSync(web+'/lab-marketers-manager-r2224.html',fs.readFileSync('dist/api/lab-marketers.html'));
for(const name of files.slice(0,6))fs.copyFileSync(web+'/'+name,root+'/'+name);
// Keep any existing native primary/third header customizations.
for(const name of files.slice(6,9))if(!fs.existsSync(root+'/'+name))fs.copyFileSync(web+'/'+name,root+'/'+name);
patchHeaders(root);
let html=fs.readFileSync(root+'/index.html','utf8');
for(const [filename,tag] of [
 ['photobridge-r1372-third-header.css','<link rel="stylesheet" href="/photobridge-r1372-third-header.css?v=r2224">'],
 ['photobridge-r1372-third-header.js','<script defer src="/photobridge-r1372-third-header.js?v=r2224&marketers=r2224"></script>'],
 ['lab-marketers-nav-r2221.js','<script defer src="/lab-marketers-nav-r2221.js?v=r2224"></script>']
]){
 if(!html.includes(filename))html=html.replace('</head>',tag+'</head>');
}
html=html.replace(/lab-marketers-nav-r2221\.js(?:\?[^"'\s>]*)?/g,'lab-marketers-nav-r2221.js?v=r2224');
if(!html.includes('photobridge-r1147-lab-admin-header.js'))throw Error('R2224 native primary header absent');
fs.writeFileSync(root+'/index.html',html);
const manifestFile=root+'/manifest.json',manifest=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
if(manifest.channel!=='lab'||manifest.protocol!==1||!Array.isArray(manifest.files))throw Error('R2224 invalid native manifest');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const update=name=>{
 const bytes=fs.readFileSync(root+'/'+name);
 let item=manifest.files.find(x=>x.name===name);
 if(!item){item={name,url:'/lab-desktop-ui/'+name};manifest.files.push(item)}
 item.sha256=hash(bytes);
};
for(const name of files){
 const bytes=fs.readFileSync(root+'/'+name);
 update(name);
 for(const [suffix,compress] of [['.br',brotliCompressSync],['.gz',gzipSync]])if(fs.existsSync(root+'/'+name+suffix)){
   fs.writeFileSync(root+'/'+name+suffix,compress(bytes));
   if(manifest.files.some(x=>x.name===name+suffix))update(name+suffix);
 }
}
manifest.files.sort((a,b)=>a.name.localeCompare(b.name,'en'));
manifest.build=hash(JSON.stringify(manifest.files));manifest.generatedAt=new Date().toISOString();
fs.writeFileSync(manifestFile,JSON.stringify(manifest));
console.log('[R2224] Native Lab marketer workspace + verified manifest',manifest.build.slice(0,12));
