import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2277 missing or repeated: '+a.slice(0,120));return s.replace(a,()=>b)};
export const traceRoute="\n    // R2277: read-only audit trail for stock additions, including old misdirected merges.\n    if(req.method==='GET'&&url.pathname==='/api/rental/inventory-registration-trace'){\n        const shop=await equipmentRentalCurrentShop(a);\n        if(!shop)return sendJson(res,401,{error:'rental_auth_required'});\n        const raw=String(url.searchParams.get('q')||'').trim().slice(0,120);\n        const key=raw.toLowerCase().replace(/[۰-۹]/g,x=>String(x.charCodeAt(0)-1776)).replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/[^\\p{L}\\p{N}]+/gu,'');\n        if(key.length<2)return sendJson(res,400,{error:'inventory_trace_query_required'});\n        const out=await pool.query(\n          \"SELECT l.id::text event_id,l.data->>'title' registered_title,l.data->>'addedQty' added_qty,l.data->>'newStockTotal' stock_after,l.data->'assetCodes' asset_codes,i.id item_id,i.category,i.brand,i.model,i.title current_title,i.stock_total,i.deleted_at,(i.sku ILIKE 'SOFIA-DEMO-%') demo_hidden \"+\n          \"FROM audit_log l JOIN equipment_rental_items i ON i.id::text=l.entity_id AND i.shop_id=$1 \"+\n          \"WHERE l.entity_type='equipment_rental_item' AND l.action IN ('equipment_rental.item_create','equipment_rental.item_stock_add') AND l.data->>'shopId'=$1::text \"+\n          \"AND (strpos(regexp_replace(lower(translate(coalesce(l.data->>'title',''),'۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789')),'[^[:alnum:]]','','g'),$2)>0 \"+\n          \"OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(l.data->'assetCodes')='array' THEN l.data->'assetCodes' ELSE '[]'::jsonb END) code(value) WHERE strpos(code.value,$2)>0)) \"+\n          \"ORDER BY l.id DESC LIMIT 101\",[shop.id,key]);\n        res.setHeader('Cache-Control','private, no-store');\n        return sendJson(res,200,{rows:out.rows.slice(0,100),hasMore:out.rows.length>100});\n    }\n";
export const traceUI=fs.readFileSync(new URL('./r2277-registration-trace-ui.js',import.meta.url),'utf8');
export function patchServer(s){
 if(s.includes('/* PB2277 exact rental identity */'))return s;
 const start=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/rental/items')"),end=s.indexOf('const rentalItemRoute =',start);
 if(start<0||end<=start)throw Error('R2277 route boundary');
 let p=s.slice(start,end);
 // Identity is the selected category, brand and model, not a potentially stale central catalog pointer.
 p=once(p,"($2::uuid IS NOT NULL AND catalog_product_id=$2::uuid) OR\n                ","");
 p=once(p,"ORDER BY (lower(btrim(coalesce(category,'')))=lower(btrim($3))) DESC,created_at ASC LIMIT 1 FOR UPDATE","ORDER BY ($2::uuid IS NOT NULL AND catalog_product_id=$2::uuid) DESC NULLS LAST,created_at ASC LIMIT 1 FOR UPDATE");
 p=once(p,"/* PB2274 visible inventory merge */","/* PB2274 visible inventory merge */ /* PB2277 exact rental identity */");
 // Store the selected identity even if a stale source pointer exists. Never merge by pointer alone.
 p=once(p,"title, addedQty:addQty, newStockTotal, merged, assetCodes:","title, category, brand, model, addedQty:addQty, newStockTotal, merged, assetCodes:");
 return s.slice(0,start)+p+traceRoute+'\n    '+s.slice(end);
}
export function patchPortal(s){
 if(s.includes('id="pb2277RegistrationTrace"'))return s;
 // Verify the visible card, not just its existence in the overview response.
 s=once(s,"applyCategoryFilter('items',itemsCategory);return true}", "applyCategoryFilter('items',itemsCategory);if(typeof document==='undefined')return true;renderItems();const card=[...document.querySelectorAll('#itemsList [data-pb2205-card]')].find(el=>el.dataset.pb2205Card===String(row.id));return !!card&&!card.hidden}");
 const anchor='</span><span id="pb2276RentalSearchStatus"';
 s=once(s,anchor,'<button type="button" class="mini" onclick="window.pb2277RegistrationTrace()">پیگیری ثبت‌های قبلی</button>'+anchor);
 const list='<div id="itemsList"></div>';
 s=once(s,list,'<div id="pb2278RegistrationResult" role="status" hidden></div>'+list);
 s=once(s,"note.hidden=!q.trim()}}","note.hidden=!q.trim()}window.pb2278SearchHistory?.(q,visible)}");
 const history='<button type="button" class="pbR85Btn soft" data-unit-history>تاریخچه</button>';
 s=once(s,history,history+'<button type="button" class="pbR85Btn soft" data-unit-trace>پیگیری ثبت</button>');
 const handler="c.querySelector('[data-unit-history]').onclick=()=>window.pb2275EquipmentHistory(itemId,a.id);";
 s=once(s,handler,handler+"c.querySelector('[data-unit-trace]').onclick=()=>window.pb2277RegistrationTrace(a.system_code,back);");
 const css=`<style>
 #pb2278RegistrationResult:not([hidden]){display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:12px;margin:6px 0 14px;background:#fffaeb;color:#754500;border:1px solid #fedf89;border-radius:10px;font-size:13px;overflow-wrap:anywhere}
 #itemsList .pb2278Saved{outline:3px solid #315efb!important;outline-offset:-3px}
 </style>`;
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2277 missing body');
 new Function(traceUI);
 return s.slice(0,end)+css+'<script id="pb2277RegistrationTrace">'+traceUI+'</script>'+s.slice(end);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const server='dist/api/server.js',portal='dist/api/equipment-rental-portal.html';
 const api=patchServer(fs.readFileSync(server,'utf8')),html=patchPortal(fs.readFileSync(portal,'utf8'));
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].includes('PB2274 normalized brand')||m[1].includes('pb2277RegistrationTrace'))new Function(m[1]);
 write(server,api);write(portal,html);execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2277] exact rental identity merge and shop-scoped registration trace');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
