import fs from 'node:fs';
import crypto from 'node:crypto';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
export const css=String.raw`
/* R2328: the walk-in tariff owns both scroll axes; keep column headings pinned. */
html body #root .labRoleWorkspace .walkinPricingCard .priceScroller.walkinPriceScroller.pb1797TariffScroll{
 display:block!important;box-sizing:border-box!important;width:100%!important;max-width:100%!important;
 min-width:0!important;min-height:0!important;height:auto!important;
 max-height:var(--pb2175-table-height,max(150px,calc(100vh - 260px)))!important;
 max-height:var(--pb2175-table-height,max(150px,calc(100dvh - 260px)))!important;
 overflow-x:auto!important;overflow-y:auto!important;
 scrollbar-width:thin!important;scrollbar-color:#98a9be #edf2f7!important;
 touch-action:pan-x pan-y!important;overscroll-behavior-x:contain;overscroll-behavior-y:auto;
 padding-bottom:12px!important;
}
html body #root .labRoleWorkspace .walkinPricingCard .priceScroller.walkinPriceScroller.pb1797TariffScroll::-webkit-scrollbar{display:block!important;width:9px!important;height:9px!important}
html body #root .labRoleWorkspace .walkinPricingCard .priceScroller.walkinPriceScroller.pb1797TariffScroll::-webkit-scrollbar-thumb{background:#98a9be!important;border-radius:8px!important;border:2px solid #edf2f7!important}
html body #root .labRoleWorkspace .walkinPricingCard .priceScroller.walkinPriceScroller.pb1797TariffScroll::-webkit-scrollbar-track{background:#edf2f7!important}
html body #root .labRoleWorkspace .walkinPricingCard .pb1797TariffTable thead th{position:sticky!important;top:0!important;z-index:5!important;background:#f7f9fd!important}
html body #root .labRoleWorkspace main>.labRolePageScrollArea:has(.walkinPricingCard){min-height:0!important;overflow-y:auto!important}
`;
export function patchHtml(s){
 if(s.includes('id="pb2328WalkinTariffScroll"'))return s;
 if(!/<\/head\s*>/i.test(s))throw Error('R2328 missing head');
 return s.replace(/<\/head\s*>/i,'<style id="pb2328WalkinTariffScroll">'+css+'</style></head>');
}
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
function write(file,bytes){
 fs.writeFileSync(file,bytes);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes));
}
export function run(){
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const file=root+'/index.html';
  write(file,Buffer.from(patchHtml(fs.readFileSync(file,'utf8'))));
  if(root.endsWith('/lab-desktop-ui')){
   const mf=root+'/manifest.json',manifest=JSON.parse(fs.readFileSync(mf,'utf8'));
   const entry=manifest.files.find(x=>x.name==='index.html');
   if(!entry)throw Error('R2328 native index manifest entry missing');
   for(const name of ['index.html','index.html.gz','index.html.br']){
    const row=manifest.files.find(x=>x.name===name);
    if(row)row.sha256=hash(fs.readFileSync(root+'/'+name));
   }
   manifest.files.sort((a,b)=>a.name.localeCompare(b.name,'en'));
   manifest.build=hash(JSON.stringify(manifest.files));manifest.generatedAt=new Date().toISOString();
   fs.writeFileSync(mf,JSON.stringify(manifest));
  }
 }
 console.log('[R2328] walk-in price table vertical and horizontal scrolling restored in web and Lab native snapshot');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
