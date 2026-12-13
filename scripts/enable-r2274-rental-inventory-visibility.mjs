import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2274 anchor missing or duplicated: '+a.slice(0,120));return s.replace(a,()=>b)};
export function patchServer(s){
 if(s.includes('/* PB2274 visible inventory merge */'))return s;
 const start=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/rental/items')"),end=s.indexOf('const rentalItemRoute =',start);
 if(start<0||end<=start)throw Error('R2274 rental item creation boundary');
 let p=s.slice(start,end);
 p=once(p,"        const c=await pool.connect();", "        if(sku&&/^SOFIA-DEMO-/i.test(sku))return sendJson(res,400,{error:'rental_item_reserved_sku'});\n        const c=await pool.connect();");
 p=once(p,"WHERE shop_id=$1 AND deleted_at IS NULL AND (", "WHERE shop_id=$1 AND deleted_at IS NULL AND (sku IS NULL OR sku NOT ILIKE 'SOFIA-DEMO-%') AND (");
 p=once(p,"ORDER BY created_at ASC LIMIT 1 FOR UPDATE","ORDER BY (lower(btrim(coalesce(category,'')))=lower(btrim($3))) DESC,created_at ASC LIMIT 1 FOR UPDATE");
 p=once(p,"let itemId,merged=false,newStockTotal=addQty;","/* PB2274 visible inventory merge */\n            let itemId,merged=false,newStockTotal=addQty,savedCategory=category,savedBrand=brand;");
 p=once(p,"const current=dup.rows[0];itemId=String(current.id);merged=true;newStockTotal=Math.max(0,Number(current.stock_total||0))+addQty;", "const current=dup.rows[0];\n                if(String(current.category||'').trim().toLowerCase()!==category.trim().toLowerCase()){\n                    await c.query('ROLLBACK');\n                    return sendJson(res,409,{error:'rental_item_existing_category',itemId:String(current.id),category:current.category,brand:current.brand||''});\n                }\n                itemId=String(current.id);merged=true;newStockTotal=Math.max(0,Number(current.stock_total||0))+addQty;savedCategory=current.category;savedBrand=current.brand||brand;");
 p=once(p,"{ ok:true,id:itemId,itemId,merged,addedQty:addQty,newStockTotal,newAssets,newAssetCodes:", "{ ok:true,id:itemId,itemId,merged,category:savedCategory,brand:savedBrand,addedQty:addQty,newStockTotal,newAssets,newAssetCodes:");
 return s.slice(0,start)+p+s.slice(end);
}
export const runtime = [
 "/* PB2274 normalized brand and saved item visibility */",
 "function pb2274BrandKey(value){return String(value??'').normalize('NFKC').trim().replace(/\\s+/g,' ').toLowerCase()}",
 "function pb2274SavedItem(saved){const id=String(saved?.itemId||saved?.id||'');return id?(data?.items||[]).find(row=>String(row.id)===id)||null:null}",
 "function pb2274SelectSavedRental(saved){const row=pb2274SavedItem(saved);if(!row)return false;",
 " if(pb837ActiveDesktopTab()!=='items')return true;",
 " const search=typeof document!=='undefined'?document.getElementById('pb2276RentalSearch'):null;if(search)search.value='';itemsCategory=String(row.category||'other');itemsBrand=pb2274BrandKey(pb918EquipmentBrand(row))||'all';",
 " applyCategoryFilter('items',itemsCategory);return true}",
 "async function pb2274RefreshSavedRental(saved){",
 " try{await pb854RefreshOverview('items');const row=pb2274SavedItem(saved);",
 "  if(!row||saved?.newStockTotal!=null&&Number(row.stock_total)!==Number(saved.newStockTotal))return false;",
 "  if(saved?.newAssetCodes?.length){",
 "   if(saved.submittedModel&&pb2274BrandKey(row.model||row.title)!==pb2274BrandKey(saved.submittedModel))return false;",
 "   const codes=new Set((data.assets||[]).filter(a=>String(a.item_id||a.itemId)===String(row.id)).map(a=>String(a.system_code)));",
 "   if(!saved.newAssetCodes.every(code=>codes.has(String(code))))return false;",
 "  }",
 "  return pb2274SelectSavedRental(saved);",
 " }catch(e){console.warn('[PB2274] saved item overview not verified',e);return false}",
 "}"
].join('\n');

export function pb2276SearchKey(value){
 return String(value??'').normalize('NFKC').toLowerCase()
 .replace(/[۰-۹]/g,x=>String(x.charCodeAt(0)-1776)).replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632))
 .replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ').replace(/(\d)\s*میلی\s*متری?/g,'$1mm').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
export function pb2276SearchMatch(query,values){
 const q=pb2276SearchKey(query);if(!q)return true;
 const words=values.map(pb2276SearchKey),text=words.join(' '),compact=words.map(x=>x.replace(/\s+/g,'')).join(' ');
 return compact.includes(q.replace(/\s+/g,''))||q.split(' ').every(t=>text.includes(t)||compact.includes(t));
}
export function patchRentalSearch(s){
 if(s.includes('id="pb2276RentalSearch"'))return s;
 const runtime=pb2276SearchKey.toString()+'\n'+pb2276SearchMatch.toString()+'\n'+
 "function pb2276RentalSearchMatch(el,query,rows,assets){const row=rows.get(String(el.dataset.pb2205Card||''));if(!row)return false;return pb2276SearchMatch(query,[row.title,row.model,row.brand,pb918EquipmentBrand(row),row.sku,categoryLabel(row.category),...(assets.get(String(el.dataset.pb2205Card||''))||[])])}\n";
 s=once(s,'function applyEquipmentFilters(scope){',runtime+'function applyEquipmentFilters(scope){');
 const a=s.indexOf('function applyEquipmentFilters(scope){'),b=s.indexOf('function applyCategoryFilter(',a);
 if(a<0||b<=a)throw Error('R2276 filter boundary');
 let p=s.slice(a,b);
 p=once(p,"if(!container)return;container.querySelectorAll('[data-category]').forEach", "if(!container)return;const q=scope==='items'?String($('#pb2276RentalSearch')?.value||''):'';const rows=new Map(),assets=new Map();if(q.trim()){for(const r of data?.items||[])rows.set(String(r.id),r);for(const u of data?.assets||[]){const id=String(u.item_id||u.itemId||'');if(!assets.has(id))assets.set(id,[]);assets.get(id).push(u.system_code,u.serial_number)}}let visible=0;container.querySelectorAll('[data-category]').forEach");
 const stable="if(el.hidden===(categoryOk&&brandOk))el.hidden=!(categoryOk&&brandOk)";
 const simple="el.hidden=!(categoryOk&&brandOk)";
 p=once(p,p.includes(stable)?stable:simple,"const show=categoryOk&&brandOk&&(!q.trim()||pb2276RentalSearchMatch(el,q,rows,assets));if(show)visible++;if(el.hidden===show)el.hidden=!show");
 p=once(p,"const categoryFilters=scope==='items'?", "if(scope==='items'){const note=$('#pb2276RentalSearchStatus');if(note){const msg=q.trim()?(visible?fa(visible)+' تجهیز یافت شد':'در این دسته تجهیزی یافت نشد؛ برای بررسی دسته‌های دیگر، جست‌وجو در همه دسته‌ها را بزنید.') :'';if(note.textContent!==msg)note.textContent=msg;note.hidden=!q.trim()}}const categoryFilters=scope==='items'?");
 s=s.slice(0,a)+p+s.slice(b);
 const field='<div class="pb2276RentalSearchBar" dir="rtl"><input id="pb2276RentalSearch" type="search" autocomplete="off" aria-label="جست‌وجوی تجهیزات اجاره" placeholder="جست‌وجوی مدل، برند یا کد تجهیز…" oninput="applyEquipmentFilters(\'items\')"><span class="pb2278SearchActions"><button type="button" class="mini" onclick="itemsBrand=\'all\';applyCategoryFilter(\'items\',\'all\');document.getElementById(\'pb2276RentalSearch\').focus()">جست‌وجو در همه دسته‌ها</button><button type="button" class="mini" onclick="document.getElementById(\'pb2276RentalSearch\').value=\'\';applyEquipmentFilters(\'items\')">پاک کردن</button></span><span id="pb2276RentalSearchStatus" role="status" hidden></span></div>';
 // Use the existing print toolbar so the search never needs a second permanent row.
 const toolbar='<div id="pb2194AssetToolbar">';
 s=once(s,toolbar,toolbar+field);
 const css=`<style id="pb2276RentalSearchStyle">
 #pb2194AssetToolbar{gap:8px;flex-wrap:wrap;direction:rtl;justify-content:flex-start}
 .pb2276RentalSearchBar{display:contents}
 .pb2278SearchActions{order:1;display:flex;gap:6px;align-items:center}
 #pb2276RentalSearch{order:0;direction:rtl;text-align:right;flex:1 1 0;max-width:320px;min-width:0;height:36px;padding:6px 12px;border:1px solid #c9d5e5;border-radius:8px;font:inherit;background:#fff;color:#23344b}
 #pb2194AllAssetLabels{order:2;margin-inline-start:auto;white-space:nowrap}
 .pb2276RentalSearchBar [role=status]{order:3;flex-basis:100%;font-size:12px;color:#52637b}
 .pb2276RentalSearchBar [hidden]{display:none!important}
 @media(max-width:900px){
  #pb2194AssetToolbar{gap:6px;padding:4px 0}
  #pb2276RentalSearch{max-width:none;font-size:12px;padding-inline:8px}
  #pb2194AssetToolbar #pb2194AllAssetLabels{font-size:11px;padding-inline:8px}
  .pb2278SearchActions{order:3;flex-basis:100%}
  .pb2278SearchActions button.mini{flex:auto;white-space:normal;padding-inline:5px!important;font-size:11px!important}
  .pb2276RentalSearchBar:has(input:placeholder-shown):not(:focus-within) .pb2278SearchActions{display:none!important}
  .pb2276RentalSearchBar [role=status]{order:4}
 }
 </style>`;
 const body=s.lastIndexOf('</body>');if(body<0)throw Error('R2276 body missing');s=s.slice(0,body)+css+s.slice(body);
 return s;
}

export function patchPortal(s){
 if(s.includes('/* PB2274 normalized brand and saved item visibility */'))return patchRentalSearch(s);
 s=once(s,'function pb918EquipmentBrand(row){',runtime+'\nfunction pb918EquipmentBrand(row){');
 s=once(s,"const counts={};source.forEach(x=>{const b=pb918EquipmentBrand(x);if(b)counts[b]=(counts[b]||0)+1});const brands=Object.keys(counts).sort((a,b)=>a.localeCompare(b,'fa',{sensitivity:'base'}));",
 "const counts=Object.create(null),labels=Object.create(null);source.forEach(x=>{const label=pb918EquipmentBrand(x),b=pb2274BrandKey(label);if(b){counts[b]=(counts[b]||0)+1;if(!labels[b])labels[b]=label}});const brands=Object.keys(counts).sort((a,b)=>labels[a].localeCompare(labels[b],'fa',{sensitivity:'base'}));active=active==='all'?'all':pb2274BrandKey(active);");
 const fstart=s.indexOf('function renderBrandFilters('),fend=s.indexOf('function applyEquipmentFilters',fstart);
 if(fstart<0||fend<=fstart)throw Error('R2274 brand filters');
 const f=s.slice(fstart,fend);
 s=s.slice(0,fstart)+once(f,'esc(b)}</span>','esc(labels[b])}</span>')+s.slice(fend);
 s=once(s,"String(el.dataset.brand||'')===brand","pb2274BrandKey(el.dataset.brand)===pb2274BrandKey(brand)");
 s=once(s,"async function pb854RefreshOverview(tab){const next=await api('/api/rental/overview');","async function pb854RefreshOverview(tab){const next=await api('/api/rental/overview',{cache:'no-store'});");
 const start=s.indexOf("$('#itemForm').addEventListener('submit',async e=>"),end=s.indexOf("$('#saleItemForm').addEventListener('submit',async e=>",start);
 if(start<0||end<=start)throw Error('R2274 rental save boundary');
 let p=s.slice(start,end);
 p=once(p,"await pb854RefreshOverview('items');if(!wasEdit&&Array.isArray(saved?.newAssetCodes)&&saved.newAssetCodes.length)window.pbR99ShowNewAssetCodes?.(saved,body.model)",
 "const verified=wasEdit?await pb2274RefreshSavedRental({...saved,itemId:saved?.itemId||saved?.id||originalItemId}):await pb2274RefreshSavedRental({...saved,submittedModel:body.model});if(!wasEdit&&Array.isArray(saved?.newAssetCodes)&&saved.newAssetCodes.length)window.pbR99ShowNewAssetCodes?.({...saved,inventoryListWarning:!verified},body.model);else if(!verified)storeNotice('ذخیره انجام شد، اما فهرست هنوز تأیید نشده است. دوباره ثبت نکنید؛ فهرست را تازه‌سازی کنید.','تجهیز ذخیره شد')");
 p=once(p,"const wasEdit=Boolean(editingItemId),wasMerged=", "const originalItemId=editingItemId,wasEdit=Boolean(editingItemId),wasMerged=");
 p=once(p,"catch(x){const text=x.error==='asset_quantity_decrease_requires_unit_delete'", "catch(x){if(x.error==='rental_item_existing_category'){message('#itemMsg','این مدل قبلاً در دسته «'+categoryLabel(x.category)+'» ثبت شده است. برای جلوگیری از موجودی اشتباه، واحد جدید ثبت نشد. ابتدا همان تجهیز را در دسته قبلی بررسی کنید.');return}const text=x.error==='rental_item_reserved_sku'?'این پیشوند کد داخلی مخصوص نمونه‌های آزمایشی است. کد دیگری انتخاب کنید.':x.error==='asset_quantity_decrease_requires_unit_delete'");
 s=s.slice(0,start)+p+s.slice(end);
 const modalStart=s.indexOf('window.pbR99ShowNewAssetCodes=function(out,title){'),modalEnd=s.indexOf('\n',modalStart);
 if(modalStart<0||modalEnd<=modalStart)throw Error('R2274 code popup');
 let modal=s.slice(modalStart,modalEnd);
 modal=once(modal,"document.body.appendChild(back);const close=()=>back.remove();","const info=document.createElement('p');info.style.cssText='padding:0 12px;color:#344054;text-align:right';info.textContent=[out.category?'دسته: '+categoryLabel(out.category):'',out.brand?'برند: '+out.brand:'',Number.isFinite(Number(out.newStockTotal))?'موجودی کل این مدل: '+Number(out.newStockTotal).toLocaleString('fa-IR')+' واحد':''].filter(Boolean).join(' · ');if(info.textContent)back.querySelector('.pbR99CodeList')?.before(info);if(out.inventoryListWarning){const warning=document.createElement('p');warning.style.cssText='padding:0 12px;color:#92400e';warning.textContent='ثبت انجام شد اما تطابق مدل و کد با فهرست تأیید نشد. دوباره ثبت نکنید. کد را در «پیگیری ثبت‌های قبلی» بررسی کنید.';back.querySelector('.pbR99CodeList')?.before(warning);back.querySelector('[data-print]').disabled=true}else{back.querySelector('.pbR99CodesActions [data-close]').textContent='نمایش در فهرست';if(out.merged)back.querySelector('.pbR99CodesHead p').append(' این واحد به کارت قبلی همین مدل اضافه شد.')}document.body.appendChild(back);const close=()=>{back.remove();if(!out.inventoryListWarning)window.pb2278RevealRental?.(out.itemId||out.id)};");
 s=s.slice(0,modalStart)+modal+s.slice(modalEnd);
 return patchRentalSearch(s);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const server='dist/api/server.js',portal='dist/api/equipment-rental-portal.html';
 const api=patchServer(fs.readFileSync(server,'utf8')),html=patchPortal(fs.readFileSync(portal,'utf8'));
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].includes('PB2274 normalized brand')||m[1].includes('inventoryListWarning'))new Function(m[1]);
 write(server,api);write(portal,html);
 execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2274] visible rental stock merge, normalized brand filters and confirmed item refresh');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
