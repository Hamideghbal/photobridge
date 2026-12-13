import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2276 anchor: '+a.slice(0,100));return s.replace(a,()=>b)};
export function patchServer(s,route){
 if(s.includes("url.pathname==='/api/rental/inventory-inspect'"))return s;
 const anchor='    const rentalAssetRoute=url.pathname.match(';
 return once(s,anchor,route+'\n'+anchor);
}
export function patchPortal(s,runtime){
 if(s.includes('/* PB2276 inventory search:'))return s;
 s=once(s,'function applyEquipmentFilters(scope){',runtime+'\nfunction applyEquipmentFilters(scope){');
 const start=s.indexOf('function applyEquipmentFilters(scope){'),end=s.indexOf('function applyCategoryFilter(',start);let p=s.slice(start,end);
 p=once(p,"if(!container)return;container.querySelectorAll('[data-category]').forEach(el=>{","if(!container)return;const query=scope==='items'?pb2276SearchValue():'',matches=query?pb2276InventoryMatches(query,data?.items,data?.assets):null;let count=0;container.querySelectorAll('[data-category]').forEach(el=>{");
 p=once(p,'if(el.hidden===(categoryOk&&brandOk))el.hidden=!(categoryOk&&brandOk)','const visible=matches?matches.has(String(el.dataset.pb2276ItemId||el.dataset.pb2205Card||\"\")):(categoryOk&&brandOk);if(visible)count++;if(el.hidden===visible)el.hidden=!visible');
 p=once(p,"const categoryFilters=scope==='items'","if(scope==='items')pb2276PaintResult(count,query);const categoryFilters=scope==='items'");
 s=s.slice(0,start)+p+s.slice(end);
 const a=s.indexOf('function renderItems(){'),b=s.indexOf('\nfunction ',a+1);let renderer=s.slice(a,b);
 renderer=once(renderer,'data-category="','data-pb2276-item-id="'+ '$'+'{esc(x.id)}" data-category="');
 s=s.slice(0,a)+renderer+s.slice(b);
 s=once(s,"itemsCategory=String(row.category||'other');itemsBrand=", "pb2276ClearSearch();itemsCategory=String(row.category||'other');itemsBrand=");
 const markup='<div class="pb2276InventorySearch" role="search" aria-label="جستجوی تجهیزات"><label for="pb2276EquipmentSearch">جستجوی تجهیزات</label><input id="pb2276EquipmentSearch" type="search" autocomplete="off" placeholder="نام، مدل، برند، سریال یا کد QR"><button id="pb2276ClearSearch" type="button">پاک کردن</button><button id="pb2276CheckServer" type="button">بررسی سرور</button><small id="pb2276SearchStatus" aria-live="polite"></small></div><div id="pb2276ServerResults" hidden aria-live="polite"></div>';
 s=once(s,'<div id="itemsList"></div>',markup+'<div id="itemsList"></div>');
 const css='<style id="pb2276InventorySearchStyle">.pb2276InventorySearch{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 10px;margin:0 0 10px;background:#f4f7fc;border:1px solid #dce5f1;border-radius:10px;font:inherit}.pb2276InventorySearch label{font-weight:700}.pb2276InventorySearch input{flex:1;min-width:120px;padding:8px;border:1px solid #ccd7e5;border-radius:7px;background:#fff;font:inherit}.pb2276InventorySearch button,#pb2276ServerResults button{font:inherit;border:1px solid #cad7e8;border-radius:7px;background:#fff;color:#24539b;padding:8px;cursor:pointer}.pb2276InventorySearch small{flex-basis:100%;color:#526579}.pb2276InventorySearch small:empty{display:none}#pb2276ServerResults:not([hidden]){padding:10px;border:1px solid #dce5f1;border-radius:10px;margin:0 0 10px}.pb2276InspectRow{padding:8px 0;border-bottom:1px solid #dce5f1}.pb2276InspectRow p{margin:4px 0;overflow-wrap:anywhere}#pb2276ServerResults[hidden]{display:none!important}</style>';
 const endBody=s.lastIndexOf('</body>');if(endBody<0)throw Error('R2276 body');
 return s.slice(0,endBody)+css+'<script id="pb2276InventorySearchBoot">pb2276BindSearch();</script>'+s.slice(endBody);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const server='dist/api/server.js',portal='dist/api/equipment-rental-portal.html';
 const api=patchServer(fs.readFileSync(server,'utf8'),fs.readFileSync('scripts/r2276-inventory-inspect-route.js.txt','utf8'));
 const html=patchPortal(fs.readFileSync(portal,'utf8'),fs.readFileSync('scripts/r2276-inventory-search-runtime.js.txt','utf8'));
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].includes('PB2276 inventory search:')||m[1].includes('pb2276BindSearch();'))new Function(m[1]);
 write(server,api);write(portal,html);execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2276] cross-category equipment search and scoped inventory inspection');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
