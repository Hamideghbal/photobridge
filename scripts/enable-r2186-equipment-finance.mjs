import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const server='dist/api/server.js',portal='dist/api/equipment-rental-portal.html';
export function patch2186Server(s,helper){
 if(s.includes('async function pb2186ReceiptsRoute('))return s;
 const anchor='    if (await pb2180ManualRoute(req,res,url,a)) return;';
 if(s.split(anchor).length!==2)throw Error('R2186 receipt route anchor missing');
 const scope='async function equipmentRentalAccountingOverview(shopId) {';
 if(s.split(scope).length!==2)throw Error('R2186 overview anchor missing');
 return s.replace(scope,()=>helper+'\n'+scope).replace(anchor,()=> '    if (await pb2186ReceiptsRoute(req,res,url,a)) return;\n'+anchor);
}
export function patch2186Portal(s){
 if(s.includes('photobridge-r2186-equipment-finance.js?v=r2186'))return s;
 const anchor='async function loadFullLedger(force=false){';
 if(s.split(anchor).length!==2)throw Error('R2186 ledger anchor missing');
 s=s.replace(anchor,()=>anchor+'\n    if(window.pb2186?.active())return window.pb2186.loadLedger(force);');
 const pickerAnchor='  function mountFinancePickers(){';
 if(s.split(pickerAnchor).length!==2)throw Error('R2190 finance picker anchor missing');
 s=s.replace(pickerAnchor,()=> '  window.pb2186EnhanceFinanceSelect=enhanceSelect;\n'+pickerAnchor);
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2186 portal body missing');
 const css=fs.readFileSync('dist/web/photobridge-r2186-equipment-finance.css','utf8'),js=fs.readFileSync('dist/web/photobridge-r2186-equipment-finance.js','utf8');
 const legacy=fs.readFileSync('dist/web/photobridge-r1442-store-finance.js','utf8');
 const legacyCss=fs.readFileSync('dist/web/photobridge-r1442-store-finance.css','utf8');
 if(/<\/script/i.test(js+legacy)||/<\/style/i.test(css+legacyCss))throw Error('R2187 unsafe inline asset');
 const inline='<style id="pb2189EquipmentFinanceBaseStyle">'+legacyCss+'</style><script id="pb2189EquipmentFinanceBootstrap">'+legacy+'</script><style id="pb2187EquipmentFinanceStyle">'+css+'</style><script id="pb2187EquipmentFinanceRuntime">'+js+'</script>';
 return s.slice(0,end).replaceAll('photobridge-r1442-store-finance.js?v=r1442','photobridge-r1442-store-finance.js?v=r1442&r2187')+'<link rel="stylesheet" href="/photobridge-r2186-equipment-finance.css?v=r2186&r2190"><script defer src="/photobridge-r2186-equipment-finance.js?v=r2186&r2187&r2190"></script>'+inline+s.slice(end);
}
function write(file,content){
 const bytes=Buffer.from(content);fs.writeFileSync(file,bytes);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
}
export function run(){
 const read=file=>fs.readFileSync(file,'utf8');
 write(server,patch2186Server(read(server),read('scripts/r2186-equipment-receipts-server.js.txt')));
 write(portal,patch2186Portal(read(portal)));
 for(const f of [server,'dist/web/photobridge-r2186-equipment-finance.js'])execFileSync(process.execPath,['--check',f],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2186] Equipment finance receipt and statement layout, isolated API and refreshed Windows manifest');
}
