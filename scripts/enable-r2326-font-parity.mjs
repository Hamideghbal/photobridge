import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const asset='/assets/photobridge-handover-vazirmatn.woff2';
export function patchFontPage(html){
 const preload='<link id="pb2326ProjectFontPreload" rel="preload" href="'+asset+'" as="font" type="font/woff2" crossorigin>';
 if(!html.includes('id="pb2326ProjectFontPreload"')){
  const head=html.indexOf('<head'),end=html.indexOf('>',head);
  if(head<0||end<head)throw Error('R2326 missing document head');
  html=html.slice(0,end+1)+preload+html.slice(end+1);
 }
 return html.replace(/((?:\/assets\/index-UIRefine-v586|\/photobridge-r1766-crm-unified)\.css)(\?[^"'<> \t\r\n]+)?/g,(all,name,query)=>{
  if(query?.includes('fontRev=r2326'))return all;
  return name+(query?query+'&':'?')+'fontRev=r2326';
 });
}
function write(file,s){
 const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes));
}
export function run(){
 const css='dist/web/assets/index-UIRefine-v586.css',source=fs.readFileSync(css,'utf8');
 if(!source.includes('/* PB1533 bundled UI font */')||!source.includes('font-weight:100 900'))throw Error('R2326 shared site font missing');
 for(const p of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/web/customer-crm.html'])write(p,patchFontPage(fs.readFileSync(p,'utf8')));
 const crm='dist/web/photobridge-r1766-crm-unified.css',crmCss=fs.readFileSync(crm,'utf8');
 if(!/@font-face\{font-family:"PB CRM Vazirmatn";[^}]*font-weight:100 900/.test(crmCss))throw Error('R2326 CRM variable font missing');
 write(crm,crmCss);
 console.log('[R2326] common bundled site font preloaded by photographer and Store/CRM documents; native weights match');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
