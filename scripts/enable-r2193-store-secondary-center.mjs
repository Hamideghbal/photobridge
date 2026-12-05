import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
export function patchStoreSecondaryHeader(html){
 const match=html.match(/<script id="pb917SharedNavigationRuntime">([\s\S]*?)<\/script>/);
 if(!match)throw Error('R2193 shared Store navigation missing');
 let runtime=match[1];
 if(runtime.includes('pb2193CenteredDesktop'))return html;
 function once(from,to){if(runtime.split(from).length!==2)throw Error('R2193 navigation anchor missing or repeated: '+from);runtime=runtime.replace(from,()=>to)}
 once('  visible(el,on);if(!el.classList.contains(\'pb917Row\'))',
 `  // Center the secondary navigation only in the equipment manager desktop view.
  const category=String((typeof data!=='undefined'?data?.shop?.business_category:'')||'').trim().toLowerCase();
  const pb2193CenteredDesktop=!mobile&&!product&&['','equipment_rental','equipment_sale','equipment_rental_sale'].includes(category)&&(el.id==='pb848BookingHeaderTabs'||el.dataset.pb848ContextTab==='photographers'||el.classList.contains('pb856FinanceTabs'));
  const pb2193OfficeDesktop=pb2193CenteredDesktop&&el.id==='pb848BookingHeaderTabs';
  visible(el,on);if(!el.classList.contains('pb917Row'))`);
 once("'justify-content':'flex-start',direction:'rtl',width:'100%'","'justify-content':pb2193CenteredDesktop?'safe center':'flex-start',direction:'rtl',width:'100%'");
 once("padding:officeMobile?'0 4px':'0 2px'","padding:pb2193OfficeDesktop?'0 180px':officeMobile?'0 4px':'0 2px'");
 new Function(runtime);
 return html.replace(match[0],()=>'<script id="pb917SharedNavigationRuntime">'+runtime+'</script>');
}

export function run(){
 const path='dist/api/equipment-rental-portal.html',bytes=Buffer.from(patchStoreSecondaryHeader(fs.readFileSync(path,'utf8')));
 fs.writeFileSync(path,bytes);
 if(fs.existsSync(path+'.gz'))fs.writeFileSync(path+'.gz',gzipSync(bytes));
 if(fs.existsSync(path+'.br'))fs.writeFileSync(path+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2193] Center equipment Office, Finance and Photographers secondary tabs; refresh Windows snapshot');
}
