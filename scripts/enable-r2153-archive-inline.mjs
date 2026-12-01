import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{patchServer,patchUi}=require('./r2153-archive-inline.cjs');
const read=p=>fs.readFileSync(p,'utf8'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const server='dist/api/server.js',asset='assets/index-UIRefine-v655-r84.js',helper=read('scripts/r2091-archive-reprint-ui.js.txt');
fs.writeFileSync(server,patchServer(read(server)));execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
const css='<style id="pb2153ArchiveInlineStyle">.pb2153InlineArchive{display:flex;flex-direction:column;gap:6px;margin-top:8px;min-width:0;direction:rtl}.pb2153InlineArchive header{display:none}.pb2153InlineArchive .pb2091PhotoGrid{flex:none;overflow:visible;grid-template-columns:repeat(auto-fill,minmax(min(160px,100%),1fr));gap:6px}.pb2153InlineArchive .pb2091PhotoCard{padding:4px}.pb2153InlineArchive .pb2091Thumb{height:90px;min-height:90px}.pb2153InlineArchive .pb2091Fields[hidden]{display:none!important}.pb2153InlineArchive .pb2091Fields label{font-size:10px}.pb2153InlineArchive footer{display:flex;justify-content:flex-end;gap:7px;flex-wrap:wrap;padding:6px 0}.pb2153InlineArchive footer button{min-height:34px}.pb2153InlineArchive [inert]{pointer-events:none;opacity:.65}.pb2153InlineArchive .pb2091PhotoTop b{font-size:10px}@media(max-width:600px){.pb2153InlineArchive .pb2091PhotoGrid{grid-template-columns:repeat(auto-fill,minmax(min(138px,100%),1fr))}.pb2153InlineArchive .pb2091Thumb{height:80px;min-height:80px}.pb2153InlineArchive .pb2091Fields{grid-template-columns:repeat(2,minmax(0,1fr))}.pb2153InlineArchive footer button{flex:1}}</style>';
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const changed=[],write=(name,value)=>{const path=root+'/'+name,bytes=Buffer.from(value);fs.writeFileSync(path,bytes);changed.push(name);for(const [ext,encode] of [['.br',b=>zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}})],['.gz',zlib.gzipSync]])if(fs.existsSync(path+ext)){fs.writeFileSync(path+ext,encode(bytes));changed.push(name+ext)}};
 write(asset,patchUi(read(root+'/'+asset),helper));execFileSync(process.execPath,['--check',root+'/'+asset],{stdio:'inherit'});
 let html=read(root+'/index.html');if(!html.includes('id="pb2153ArchiveInlineStyle"'))html=html.replace('</head>',css+'</head>');
 html=html.replace(/index-UIRefine-v655-r84\.js\?[^"'\s>]*/g,url=>url.includes('&archiveInline=r2153')?url:url+'&archiveInline=r2153');
 if(!html.includes('archiveInline=r2153'))throw Error('[R2153] missing cache key');
 write('index.html',html);
 if(root.endsWith('/lab-desktop-ui')){
  const path=root+'/manifest.json',m=JSON.parse(read(path));
  for(const name of changed){const row=m.files.find(r=>r.name===name);if(row)row.sha256=sha(fs.readFileSync(root+'/'+name));else if(!/\.(br|gz)$/.test(name))throw Error('[R2153] manifest '+name);}
  m.build=sha(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();fs.writeFileSync(path,JSON.stringify(m));
 }
}
console.log('[R2153] complete lab archive and inline selected-photo reprint, both clients');
