// R2205: finalize the hot-update portal after all older writers.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2205 anchor missing or repeated: '+a.slice(0,100));return s.replace(a,()=>b)};
const runtime="// An expiring token is not part of the identity of a stored product image.\nwindow.pbStoreSignedAssetIdentity=function(url){\n const match=String(url).match(/^\\/api\\/(album-asset(?:-preview)?)\\/([A-Za-z0-9_-]+)\\.[A-Za-z0-9_-]+$/);\n if(!match)return null;\n try{\n  const {k,n,c}=JSON.parse(atob(match[2].replace(/-/g,'+').replace(/_/g,'/')));\n  return typeof k==='string'?JSON.stringify([match[1],k,n,c]):null;\n }catch{return null}\n};\nconst pb2205NormalizeAssetMarkup=markup=>markup.replace(/\\/api\\/album-asset(?:-preview)?\\/[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+/g,\n url=>window.pbStoreSignedAssetIdentity(url)||url);\n// R2205: camera Store cards keep their loaded image nodes across snapshot renders.\nconst pb2205CardPaint=new WeakMap();\nfunction pb2205StableCards(host,html){\n if(!host)return;\n const native=window.__PB_DESKTOP_APP__===true||document.body.classList.contains('pb1830CameraDesktop');\n if(!native||!data?.shop||data.staffMode||['frame','chassis','frame_chassis'].includes(String(data.shop.business_category||''))){host.innerHTML=html;return}\n const template=document.createElement('template');template.innerHTML=html;\n const fresh=template.content.firstElementChild,grid=host.firstElementChild;\n if(!fresh?.classList.contains('saleItemsGrid')||!grid?.classList.contains('saleItemsGrid')){\n  if(grid&&fresh&&grid.outerHTML===fresh.outerHTML)return;\n  host.replaceChildren(template.content);\n  const added=host.firstElementChild;\n  for(const card of added?.querySelectorAll('[data-pb2205-card]')||[])pb2205CardPaint.set(card,{html:pb2205NormalizeAssetMarkup(card.outerHTML),photo:pb2205NormalizeAssetMarkup(card.querySelector('.pb827CardPhotoWrap')?.outerHTML||'')});\n  return;\n }\n const current=new Map([...grid.children].filter(x=>x.dataset.pb2205Card).map(x=>[x.dataset.pb2205Card,x]));\n let cursor=grid.firstElementChild;\n for(const incoming of [...fresh.children]){\n  const key=incoming.dataset.pb2205Card;\n  const previous=current.get(key),stamp=pb2205NormalizeAssetMarkup(incoming.outerHTML),photo=pb2205NormalizeAssetMarkup(incoming.querySelector('.pb827CardPhotoWrap')?.outerHTML||''),old=previous&&pb2205CardPaint.get(previous);\n  let card=incoming;\n  if(previous&&old?.html===stamp){card=previous}\n  else{\n   if(previous&&old?.photo===photo&&photo){\n    const from=previous.querySelector('.pb827CardPhotoWrap'),to=incoming.querySelector('.pb827CardPhotoWrap');\n    if(from&&to)to.replaceWith(from);\n   }\n   pb2205CardPaint.set(card,{html:stamp,photo});\n  }\n  if(card!==cursor)grid.insertBefore(card,cursor);\n  cursor=card.nextElementSibling;\n  if(previous&&previous!==card){if(cursor===previous)cursor=previous.nextElementSibling;previous.remove()}\n  current.delete(key);\n }\n for(const stale of current.values())stale.remove();\n while(cursor){const next=cursor.nextElementSibling;cursor.remove();cursor=next}\n}\n";
export function patchPortal(s,revision){
 if(s.includes('const pb2205CardPaint='))return s;
 for(const [fn,id,filter,card] of [
  ['renderItems','itemsList','itemsCategory','<article class="saleCard rentalItemCard categoryFiltered"'],
  ['renderSales','saleItemsList','saleItemsCategory','<article class="saleCard categoryFiltered"']
 ]){
  const start=s.indexOf('function '+fn+'(){'),end=s.indexOf('\nfunction ',start+1);
  if(start<0||end<=start)throw Error('R2205 renderer not found: '+fn);
  let part=s.slice(start,end);
  part=once(part,"$('#"+id+"').innerHTML=rows.length?","pb2205StableCards($('#"+id+"'),rows.length?");
  const scope=fn==='renderItems'?'items':'sales';
  part=once(part,";applyCategoryFilter('"+scope+"',"+filter+");",");applyCategoryFilter('"+scope+"',"+filter+");");
  part=once(part,card,'<article data-pb2205-card="${esc(x.id)}"'+card.slice('<article'.length));
  s=s.slice(0,start)+part+s.slice(end);
 }
 s=once(s,'function renderItems(){',runtime+'\nfunction renderItems(){');
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2205 portal closing body missing');
 return s.slice(0,end)+'<script id="pb2205StoreRevision">window.__PB_STORE_UI_REVISION__='+JSON.stringify(revision)+';</script>'+s.slice(end);
}
function write(file,content){const bytes=Buffer.from(content);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));}
export function run(){
 const p='dist/api/equipment-rental-portal.html',revision=fs.readFileSync('DEPLOY_REVISION.txt','utf8').trim();
 const html=patchPortal(fs.readFileSync(p,'utf8'),revision);
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].includes('const pb2205CardPaint='))new Function(m[1]);
 write(p,html);
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2205] Stable keyed equipment cards and final Windows UI revision: '+revision);
}
