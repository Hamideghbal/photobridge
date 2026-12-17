import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2327 anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
export function imageList(value){
 if(typeof value==='string'){try{value=JSON.parse(value)}catch{return []}}
 if(!Array.isArray(value))return [];
 const safeLocal=u=>/^\/equipment-demo\/[a-z0-9._/-]+$/i.test(u)&&!u.split('/').includes('..');
 return value.slice(0,8).map(x=>{
  const u=String(typeof x==='string'?x:x?.url||'').trim();
  if(/^https?:\/\//i.test(u))return typeof x==='string'?u:{...x,url:u};
  if(safeLocal(u))return {objectKey:'public:'+u};
  if(u.startsWith('public:')&&safeLocal(u.slice(7)))return {objectKey:u};
  if(!x||typeof x!=='object')return null;
  const key=String(x.objectKey||x.imageObjectKey||x.image_object_key||'');
  if(key)return {...x,objectKey:key,name:x.name||x.imageName||x.image_name,contentType:x.contentType||x.imageContentType||x.image_content_type,thumbnailObjectKey:x.thumbnailObjectKey||x.thumbObjectKey||x.thumbnail_object_key};
  return null;
 }).filter(Boolean);
}
export function catalogKey(category,brand,model){
 const norm=v=>String(v||'').normalize('NFKC').toLowerCase().trim().replace(/[α]/g,'alpha').replace(/[\u200c\u200f]/g,' ').replace(/\s+/g,' ');
 const b=norm(brand),c=norm(category);
 if(!b||!c)return '';
 let m=norm(model).replace(/^(?:دوربین|لنز)\s+/,'').replace(/\s+(?:همکار|بدنه|body)$/,'').trim();
 if(m.startsWith(b+' '))m=m.slice(b.length+1);
 if(c==='camera'&&b==='sony')m=m.replace(/^alpha\s*/,'').replace(/^a(?=\d)/,'');
 if(c==='camera'&&b==='canon')m=m.replace(/^eos\s*/,'');
 m=m.replace(/[^a-z0-9]/g,'');
 return m?c+'|'+b+'|'+m:'';
}
export function chooseCatalog(row,products){
 if(row.catalog_product_id)return null;
 const matches=new Map();
 for(const p of products){
  if(String(p.category_code)!==String(row.category))continue;
  const brand=String(p.brand_name||'').trim(),rbrand=String(row.brand||'').trim();
  if(!brand||!(rbrand.toLowerCase()===brand.toLowerCase()||rbrand.toLowerCase().startsWith(brand.toLowerCase()+' ')))continue;
  const model=row.model||((rbrand.length>brand.length)?rbrand:row.title);
  const a=catalogKey(row.category,brand,model),b=catalogKey(p.category_code,brand,p.model||p.title);
  if(a&&a===b)matches.set(String(p.id),p);
 }
 return matches.size===1?[...matches.values()][0]:null;
}
export function patchServer(s){
 if(s.includes('/* R2327 customer rental image parity */'))return s;
 const a=s.indexOf("if (req.method === 'GET' && url.pathname === '/api/customer/equipment-rental/items')");
 const b=s.indexOf("if (req.method === 'GET' && url.pathname === '/api/customer/equipment-rental/sale-items')",a);
 if(a<0||b<a)throw Error('R2327 customer rental route');
 let part=s.slice(a,b);
 const code='/* R2327 customer rental image parity */\nconst imageList=('+imageList.toString()+');\nconst catalogKey=('+catalogKey.toString()+');\nconst chooseCatalog=('+chooseCatalog.toString()+');\n'+[
 'const normalized=q.rows.map(row=>({...row,gallery_images:imageList(row.gallery_images),catalog_image_urls:imageList(row.catalog_image_urls)}));',
 'let items=normalized.map(equipmentItemPublic);',
 'if(items.some(row=>!row.image_url&&!row.catalog_product_id)){',
 ' const categories=[...new Set(items.filter(row=>!row.image_url&&!row.catalog_product_id).map(row=>String(row.category)))];',
 " const candidates=await pool.query('SELECT p.id,p.title,p.model,p.image_urls,c.code category_code,b.name brand_name FROM equipment_global_products p JOIN equipment_global_categories c ON c.id=p.category_id JOIN equipment_global_brands b ON b.id=p.brand_id WHERE p.active=true AND p.deleted_at IS NULL AND c.active=true AND c.deleted_at IS NULL AND b.active=true AND b.deleted_at IS NULL AND c.code=ANY($1::text[])',[categories]).catch(()=>({rows:[]}));",
 ' items=items.map((row,i)=>{if(row.image_url||row.catalog_product_id)return row;const p=chooseCatalog(row,candidates.rows),gallery=imageList(p?.image_urls);return gallery.length?equipmentItemPublic({...normalized[i],catalog_image_urls:gallery}):row;});',
 '}'
 ].join('\n');
 part=once(part,'const items = q.rows.map(equipmentItemPublic);',code);
 return s.slice(0,a)+part+s.slice(b);
}
export const style=[
 '@media(max-width:820px){',
 'html body.rentalPhotographerMode:not(.frameCustomerStore) #storePanel .storeHomeActionV671.rental{min-height:110px!important;gap:8px!important}',
 'html body.rentalPhotographerMode:not(.frameCustomerStore) #storePanel .storeHomeActionV671.rental b{font-size:17px!important;font-weight:900!important;line-height:1.55!important}',
 'html body.rentalPhotographerMode:not(.frameCustomerStore) #storePanel .storeHomeActionV671.rental .storeHomeActionIconV671{width:44px!important;height:44px!important;flex-basis:44px!important}',
 'html body.rentalPhotographerMode:not(.frameCustomerStore) #storePanel .storeHomeActionV671.rental svg{width:28px!important;height:28px!important}',
 'html body.rentalPhotographerMode:not(.frameCustomerStore) #storePanel .storeHomeActionV671.rental svg [stroke-width]{stroke-width:2.3!important}',
 'html body.rentalPhotographerMode:not(.frameCustomerStore):not(.pbR96ChoosingStore) #storeSectionNavV673>button[data-store-panel="equipmentPanel"]{font-size:16px!important;font-weight:900!important}',
 'html body.rentalPhotographerMode:not(.frameCustomerStore):not(.pbR96ChoosingStore) #equipmentPanel .rentalFilterDockV809{position:sticky!important;top:0!important;z-index:45!important;background:#fff!important;padding:0 1px 5px!important;margin:0 -1px 7px!important;isolation:isolate}',
 'html body.rentalPhotographerMode:not(.frameCustomerStore):not(.pbR96ChoosingStore) #equipmentPanel #rentalFilterBarR68.pbR68FilterBar{margin-top:0!important;background:#fff!important}',
 'html body.rentalPhotographerMode:not(.frameCustomerStore):not(.pbR96ChoosingStore).pb2327RentalAligned #storePhotographerWorkspace>.shell{top:var(--pb2327RentalTop)!important;padding-top:0!important}',
 '}',
 '#items .pb2327ImageUnavailable{opacity:.65;object-fit:contain}'
].join('\n');
export function mobileRuntime(){
 const mobile=matchMedia('(max-width:820px)'),body=document.body,nav=document.getElementById('storeSectionNavV673'),shell=document.querySelector('#storePhotographerWorkspace>.shell'),panel=document.getElementById('equipmentPanel');
 if(!nav||!shell||!panel)return;
 let scheduled=false;
 const sync=()=>{
  scheduled=false;
  const active=mobile.matches&&!body.classList.contains('frameCustomerStore')&&!body.classList.contains('pbR96ChoosingStore')&&panel.classList.contains('mobileActive')&&panel.classList.contains('pbR63OfficeOpen')&&getComputedStyle(shell).position==='fixed'&&nav.getClientRects().length;
  if(active){
   const bottom=nav.getBoundingClientRect().bottom;
   if(bottom>0&&bottom<innerHeight){const top=Math.round(bottom)+'px';if(shell.style.getPropertyValue('--pb2327RentalTop')!==top)shell.style.setProperty('--pb2327RentalTop',top);if(!body.classList.contains('pb2327RentalAligned'))body.classList.add('pb2327RentalAligned');return}
  }
  if(body.classList.contains('pb2327RentalAligned'))body.classList.remove('pb2327RentalAligned');
 };
 const queue=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(sync)}};
 const mo=new MutationObserver(queue);mo.observe(body,{attributes:true,attributeFilter:['class']});mo.observe(panel,{attributes:true,attributeFilter:['class']});
 if(window.ResizeObserver){const ro=new ResizeObserver(queue);ro.observe(nav);const h=document.getElementById('photographerStoreRoleHeader');if(h)ro.observe(h)}
 window.addEventListener('resize',queue,{passive:true});queue();
 const attempts=new WeakMap();
 function recover(img){
  if(!img.isConnected)return;
  const id=img.closest('#items .item')?.querySelector('.pick')?.value,row=items.find(i=>String(i.id)===String(id));if(!row)return;
  let tried=attempts.get(img);if(!tried){tried=new Set();attempts.set(img,tried)}
  tried.add(img.getAttribute('src')||'');
  const next=pb2327PhotoCandidates(row).find(u=>!tried.has(u));
  if(next){tried.add(next);img.src=next;return}
  img.alt='عکس در دسترس نیست';img.classList.add('pb2327ImageUnavailable');
 }
 document.addEventListener('error',e=>{if(mobile.matches&&e.target instanceof HTMLImageElement&&e.target.matches('#items .itemPhoto'))recover(e.target)},true);
 document.addEventListener('click',e=>{if(mobile.matches&&e.target.closest?.('#pbR63RentalCalendar .pbR63OfficeBtn,#pbR68FilterSheet'))requestAnimationFrame(()=>{
  [...document.querySelectorAll('#items .item:not([hidden]) img.itemPhoto')].filter(img=>img.getClientRects().length).slice(0,6).forEach(img=>{img.loading='eager';img.fetchPriority='auto';if(img.complete&&!img.naturalWidth&&!img.classList.contains('pb2327ImageUnavailable'))recover(img)});
 })},true);
}
export function pb2327List(v){if(typeof v==='string'){try{v=JSON.parse(v)}catch{v=[]}}return Array.isArray(v)?v:[]}
export function pb2327Url(v){const s=String(typeof v==='string'?v:v?.url||'').trim();return /^(https?:\/\/|\/(?!\/))/i.test(s)?s:''}
export function pb2327Unique(v){return [...new Set(v.map(pb2327Url).filter(Boolean))]}
export function pb834ShopUrls(i){const full=pb2327Unique([...pb2327List(i?.image_urls),i?.image_url]);return (full.length?full:pb2327Unique([...pb2327List(i?.thumbnail_urls),i?.thumbnail_url])).slice(0,8)}
export function pb2327PhotoCandidates(i){const full=pb834ShopUrls(i),thumbs=pb2327List(i?.thumbnail_urls);return pb2327Unique([i?.thumbnail_url,thumbs[0],i?.image_url,full[0],...thumbs,...full])}
export function patchBook(s){
 if(s.includes('id="pb2327MobileRentalStyle"'))return s;
 const a=s.indexOf('function pb834ShopUrls(i){'),b=s.indexOf('function pb853ShopThumbForFull',a);
 if(a<0||b<a)throw Error('R2327 gallery source');
 const helper=[pb2327List,pb2327Url,pb2327Unique,pb834ShopUrls,pb2327PhotoCandidates].map(f=>f.toString()).join('\n')+'\n';
 s=s.slice(0,a)+helper+s.slice(b);
 const primary=s.match(/function pb853ShopPrimaryThumb\(i\)\{[^}]+\}/)?.[0];
 if(!primary)throw Error('R2327 primary image');
 s=once(s,primary,"function pb853ShopPrimaryThumb(i){return pb2327PhotoCandidates(i)[0]||''}");
 if(!s.includes('pb853ShopPrimaryThumb(i)?'))throw Error('R2327 resolved rental image anchor');
 const end=s.lastIndexOf('</body>');
 if(end<0)throw Error('R2327 outer body');
 return s.slice(0,end)+'<style id="pb2327MobileRentalStyle">'+style+'</style><script id="pb2327MobileRentalRuntime">('+mobileRuntime.toString()+')();</script>'+s.slice(end);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const server='dist/api/server.js',book='dist/api/equipment-rental-book.html';
 const s=patchServer(fs.readFileSync(server,'utf8')),b=patchBook(fs.readFileSync(book,'utf8'));
 for(const m of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 write(server,s);write(book,b);
 console.log('[R2327] mobile rental icon, header-aligned filters and scoped catalog/photo recovery');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
