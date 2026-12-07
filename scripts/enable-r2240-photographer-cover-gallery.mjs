// R2240: native top-layer cover gallery; preserve R2239 selection and order values.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {brotliCompressSync,constants,gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const helper=fs.readFileSync('scripts/r2240-photographer-cover-gallery.js.txt','utf8');
const asset='assets/index-UIRefine-v655-r84.js';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2240 anchor: '+a.slice(0,100));return s.replace(a,b)};
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const path=root+'/'+asset;let ui=fs.readFileSync(path,'utf8');
 const start=ui.indexOf('function Kv('),end=ui.indexOf('function ',start+12);
 if(start<0||end<=start)throw Error('R2240 album editor missing');
 let kv=ui.slice(start,end);
 kv=once(kv,'),gn=Array.isArray(', '),pb2240Photos=PB2240CoverPhotos(l,At,dn,It),gn=Array.isArray(');
 kv=once(kv,'children:It?e.jsx("img",{src:It,decoding:"async",alt:"جلد "','children:pb2240Photos.length?e.jsx("img",{src:pb2240Photos[0],decoding:"async",alt:"جلد "');
 kv=once(kv,'children:"پیش‌نمایش مدل انتخاب‌شده"','children:"پیش‌نمایش مدل انتخاب‌شده"+(pb2240Photos.length>1?" · "+pb2240Photos.length+" عکس":"")');
 kv=once(kv,'disabled:!At,"aria-label":"نمایش بزرگ جلد انتخاب‌شده"','disabled:!At||!pb2240Photos.length,"aria-label":"نمایش بزرگ جلد انتخاب‌شده"');
 const a=kv.indexOf('w&&At&&typeof document<"u"&&ra.createPortal(e.jsx("div",{className:"albumCoverZoomOverlay"'),b=kv.indexOf('document.body)',a);
 if(a<0||b<=a||b-a>4000)throw Error('R2240 zoom portal missing');
 kv=kv.slice(0,a)+'w&&At&&e.jsx(PB2240CoverGallery,{key:String(At.id)+"|"+Je,photos:pb2240Photos,title:String(Nn||"جلد")+" · "+String(At.modelName||"مدل جلد"),onClose:()=>F(!1)})'+kv.slice(b+'document.body)'.length);
 ui=ui.slice(0,start)+kv+ui.slice(end)+'\n'+helper+'\n';
 fs.writeFileSync(path,ui);execFileSync(process.execPath,['--check',path]);
 const html=root+'/index.html';fs.writeFileSync(html,fs.readFileSync(html,'utf8').replace(/albumModel=r2239/g,'albumModel=r2239&albumGallery=r2240'));
 for(const file of [path,html]){
  const bytes=fs.readFileSync(file);
  if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
  if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));
 }
}
const native='dist/web/lab-desktop-ui',mp=native+'/manifest.json',manifest=JSON.parse(fs.readFileSync(mp,'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const name of [asset,'index.html']){const row=manifest.files.find(f=>f.name===name);if(!row)throw Error('R2240 missing native asset '+name);row.sha256=hash(fs.readFileSync(native+'/'+name))}
manifest.build=hash(JSON.stringify(manifest.files));manifest.generatedAt=new Date().toISOString();fs.writeFileSync(mp,JSON.stringify(manifest));
console.log('[R2240] selected model and color galleries with native top-layer viewer; web/native synced');
