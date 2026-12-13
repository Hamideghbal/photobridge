import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2275 anchor missing or repeated: '+a.slice(0,100));return s.replace(a,()=>b)};
export function patchServer(s,route){
 if(s.includes('const rentalHistoryRoute='))return s;
 const anchor='    const rentalAssetRoute=url.pathname.match(';
 return once(s,anchor,route+'\n'+anchor);
}
export function patchPortal(s,ui,css){
 if(s.includes('id="pb2275EquipmentHistory"'))return s;
 const model="b.onclick=()=>window.pbR85AssetLabels(m[1]);edit.parentElement?.prepend(b)";
 s=once(s,model,model+";const h=document.createElement('button');h.type='button';h.className='mini';h.dataset.pb2275History='1';h.textContent='تاریخچه';h.onclick=()=>window.pb2275EquipmentHistory(m[1]);edit.parentElement?.prepend(h)");
 const unit='<button class="pbR85Btn soft" data-copy>کپی کد</button>';
 s=once(s,unit,unit+'<button type="button" class="pbR85Btn soft" data-unit-history>تاریخچه</button>');
 const handler="c.querySelector('[data-copy]').onclick=()=>navigator.clipboard?.writeText(String(a.system_code||''));";
 s=once(s,handler,handler+"c.querySelector('[data-unit-history]').onclick=()=>window.pb2275EquipmentHistory(itemId,a.id);");
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2275 portal body missing');
 new Function(ui);
 return s.slice(0,end)+'<style id="pb2275EquipmentHistoryStyle">'+css+'</style><script id="pb2275EquipmentHistory">'+ui+'</script>'+s.slice(end);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const server='dist/api/server.js',portal='dist/api/equipment-rental-portal.html';
 const api=patchServer(fs.readFileSync(server,'utf8'),fs.readFileSync('scripts/r2275-equipment-history-route.js.txt','utf8'));
 const html=patchPortal(fs.readFileSync(portal,'utf8'),fs.readFileSync('scripts/r2275-equipment-history-ui.js','utf8'),fs.readFileSync('scripts/r2275-equipment-history.css','utf8'));
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].includes('pb2275EquipmentHistory'))new Function(m[1]);
 write(server,api);write(portal,html);execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2275] read-only shop-scoped physical equipment custody history');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
