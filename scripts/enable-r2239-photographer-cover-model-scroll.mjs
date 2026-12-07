// R2239 final photographer album patch, after legacy UI transforms.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {brotliCompressSync,constants,gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const helper=fs.readFileSync('scripts/r2239-photographer-cover-selection.js.txt','utf8');
const asset='assets/index-UIRefine-v655-r84.js';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2239 anchor: '+a.slice(0,90));return s.replace(a,b)};
const range=(s,a,b,fn)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('R2239 range: '+a);return s.slice(0,i)+fn(s.slice(i,j))+s.slice(j)};
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const path=root+'/'+asset;
 let ui=fs.readFileSync(path,'utf8');
 ui=range(ui,'function Kv(','function ',kv=>{
  kv=once(kv,'const oe=','const pb2239Selection=x.useMemo(()=>PB2239CoverSelection(l?.covers||[],m,y,E,T),[l,m,y,E,T]);x.useEffect(()=>{if(w&&!pb2239Selection.At)F(!1)},[w,pb2239Selection.At]);const oe=');
  kv=range(kv,'Wt=(Q?l.covers','kn=String(',()=> 'Wt=pb2239Selection,Gt=Wt.Gt,on=Wt.on,Nn=Wt.Nn,ea=Wt.ea,Ot=Wt.Ot,At=Wt.At,Et=Wt.Et,Tn=Wt.Tn,Je=Wt.Je,dn=Wt.dn,');
  kv=range(kv,'const Ka=$e=>{','Wa=$e=>{',()=> 'const pb2239Apply=next=>{I(next.Nn),C(String(next.At?.id||"")),k(next.Je),B(String(next.dn?.id||""))},Ka=$e=>pb2239Apply(PB2239CoverSelection(l.covers,m,$e,"","")),Aa=$e=>{const color=Tn.find(row=>ci(row)===$e);if(color&&At){I(Nn),C(String(At.id)),k($e),B(String(color.id))}},Ma=$e=>pb2239Apply(PB2239CoverSelection(l.covers,m,Nn,$e,Je)),');
  kv=once(kv,'مدلی برای این رنگ وجود ندارد','مدل قیمت‌گذاری‌شده‌ای برای این جنس و سایز وجود ندارد');
  kv=once(kv,'onChange:id=>{Ma(String(id)),F(!0)}','onChange:id=>Ma(String(id))');
  kv=once(kv,'e.jsx("div",{className:"pb1818CoverPreviewImage",children:','e.jsx("button",{type:"button",className:"pb1818CoverPreviewImage",disabled:!At,"aria-label":"نمایش بزرگ جلد انتخاب‌شده",onClick:()=>F(!0),children:');
  kv=once(kv,'src:It,alt:"جلد "','src:It,decoding:"async",alt:"جلد "');
  kv=once(kv,'src:$e.thumbUrl||$e.previewUrl','src:$e.thumbUrl||$e.previewUrl,loading:"lazy",decoding:"async"');
  return kv;
 });
 ui+='\n'+helper+'\n';
 fs.writeFileSync(path,ui);
 execFileSync(process.execPath,['--check',path]);
 const html=root+'/index.html';
 let entry=fs.readFileSync(html,'utf8').replace(/(index-UIRefine-v655-r84\.js\?[^"']*)/g,url=>url+'&albumModel=r2239');
 fs.writeFileSync(html,entry);
 for(const file of [path,html]){
  const bytes=fs.readFileSync(file);
  if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
  if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));
 }
}
const native='dist/web/lab-desktop-ui',mp=native+'/manifest.json',manifest=JSON.parse(fs.readFileSync(mp,'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const name of [asset,'index.html']){
 const row=manifest.files.find(f=>f.name===name);
 if(!row)throw Error('R2239 missing native asset '+name);
 row.sha256=hash(fs.readFileSync(native+'/'+name));
}
manifest.build=hash(JSON.stringify(manifest.files));manifest.generatedAt=new Date().toISOString();
fs.writeFileSync(mp,JSON.stringify(manifest));
console.log('[R2239] all priced cover models, model-specific colors, intentional zoom, lazy album previews; native synced');
