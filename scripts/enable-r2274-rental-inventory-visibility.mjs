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
 " itemsCategory=String(row.category||'other');itemsBrand=pb2274BrandKey(pb918EquipmentBrand(row))||'all';",
 " applyCategoryFilter('items',itemsCategory);return true}",
 "async function pb2274RefreshSavedRental(saved){",
 " try{await pb854RefreshOverview('items');const row=pb2274SavedItem(saved);",
 "  if(!row||saved?.newStockTotal!=null&&Number(row.stock_total)!==Number(saved.newStockTotal))return false;",
 "  return pb2274SelectSavedRental(saved);",
 " }catch(e){console.warn('[PB2274] saved item overview not verified',e);return false}",
 "}"
].join('\n');
export function patchPortal(s){
 if(s.includes('/* PB2274 normalized brand and saved item visibility */'))return s;
 s=once(s,'function pb918EquipmentBrand(row){',runtime+'\nfunction pb918EquipmentBrand(row){');
 s=once(s,"const counts={};source.forEach(x=>{const b=pb918EquipmentBrand(x);if(b)counts[b]=(counts[b]||0)+1});const brands=Object.keys(counts).sort((a,b)=>a.localeCompare(b,'fa',{sensitivity:'base'}));",
 "const counts=Object.create(null),labels=Object.create(null);source.forEach(x=>{const label=pb918EquipmentBrand(x),b=pb2274BrandKey(label);if(b){counts[b]=(counts[b]||0)+1;if(!labels[b])labels[b]=b==='sony'?'Sony':label}});const brands=Object.keys(counts).sort((a,b)=>labels[a].localeCompare(labels[b],'fa',{sensitivity:'base'}));active=active==='all'?'all':pb2274BrandKey(active);");
 const fstart=s.indexOf('function renderBrandFilters('),fend=s.indexOf('function applyEquipmentFilters',fstart);
 if(fstart<0||fend<=fstart)throw Error('R2274 brand filters');
 const f=s.slice(fstart,fend);
 s=s.slice(0,fstart)+once(once(f,'esc(b)}</span>','esc(labels[b])}</span>'),'data-brand-filter="${esc(b)}"','data-brand-filter="${esc(labels[b])}"')+s.slice(fend);
 s=once(s,"String(el.dataset.brand||'')===brand","pb2274BrandKey(el.dataset.brand)===pb2274BrandKey(brand)");
 s=once(s,"b.dataset.brandFilter===brand","pb2274BrandKey(b.dataset.brandFilter)===pb2274BrandKey(brand)");
 s=once(s,"async function pb854RefreshOverview(tab){const next=await api('/api/rental/overview');","async function pb854RefreshOverview(tab){const next=await api('/api/rental/overview',{cache:'no-store'});");
 const start=s.indexOf("$('#itemForm').addEventListener('submit',async e=>"),end=s.indexOf("$('#saleItemForm').addEventListener('submit',async e=>",start);
 if(start<0||end<=start)throw Error('R2274 rental save boundary');
 let p=s.slice(start,end);
 p=once(p,"await pb854RefreshOverview('items');if(!wasEdit&&Array.isArray(saved?.newAssetCodes)&&saved.newAssetCodes.length)window.pbR99ShowNewAssetCodes?.(saved,body.model)",
 "const verified=wasEdit?await pb2274RefreshSavedRental({...saved,itemId:saved?.itemId||saved?.id||originalItemId}):await pb2274RefreshSavedRental(saved);if(!wasEdit&&Array.isArray(saved?.newAssetCodes)&&saved.newAssetCodes.length)window.pbR99ShowNewAssetCodes?.({...saved,inventoryListWarning:!verified},body.model);else if(!verified)storeNotice('ذخیره انجام شد، اما فهرست هنوز تأیید نشده است. دوباره ثبت نکنید؛ فهرست را تازه‌سازی کنید.','تجهیز ذخیره شد')");
 p=once(p,"const wasEdit=Boolean(editingItemId),wasMerged=", "const originalItemId=editingItemId,wasEdit=Boolean(editingItemId),wasMerged=");
 p=once(p,"catch(x){const text=x.error==='asset_quantity_decrease_requires_unit_delete'", "catch(x){if(x.error==='rental_item_existing_category'){message('#itemMsg','این مدل قبلاً در دسته «'+categoryLabel(x.category)+'» ثبت شده است. برای جلوگیری از موجودی اشتباه، واحد جدید ثبت نشد. ابتدا همان تجهیز را در دسته قبلی بررسی کنید.');return}const text=x.error==='rental_item_reserved_sku'?'این پیشوند کد داخلی مخصوص نمونه‌های آزمایشی است. کد دیگری انتخاب کنید.':x.error==='asset_quantity_decrease_requires_unit_delete'");
 s=s.slice(0,start)+p+s.slice(end);
 const modalStart=s.indexOf('window.pbR99ShowNewAssetCodes=function(out,title){'),modalEnd=s.indexOf('\n',modalStart);
 if(modalStart<0||modalEnd<=modalStart)throw Error('R2274 code popup');
 let modal=s.slice(modalStart,modalEnd);
 modal=once(modal,"document.body.appendChild(back);const close=()=>back.remove();","const info=document.createElement('p');info.style.cssText='padding:0 12px;color:#344054;text-align:right';info.textContent=[out.category?'دسته: '+categoryLabel(out.category):'',out.brand?'برند: '+out.brand:'',Number.isFinite(Number(out.newStockTotal))?'موجودی کل این مدل: '+Number(out.newStockTotal).toLocaleString('fa-IR')+' واحد':''].filter(Boolean).join(' · ');if(info.textContent)back.querySelector('.pbR99CodeList')?.before(info);if(out.inventoryListWarning){const warning=document.createElement('p');warning.style.cssText='padding:0 12px;color:#92400e';warning.textContent='ثبت انجام شد؛ فهرست هنوز تأیید نشده است. دوباره ثبت نکنید و فهرست را تازه‌سازی کنید.';back.querySelector('.pbR99CodeList')?.before(warning)}document.body.appendChild(back);const close=()=>back.remove();");
 s=s.slice(0,modalStart)+modal+s.slice(modalEnd);
 return s;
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
