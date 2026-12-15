import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
export function patch2194(html,js,css){
 if(html.includes('id="pb2194AllAssetLabels"')){
  if(!html.includes('id="pb2194RollAssetLabels"'))throw Error('R2194 stale toolbar; regenerate from source');
  return html;
 }
 const anchor='<div id="itemsList"></div>';
 if(html.split(anchor).length!==2)throw Error('R2194 equipment list anchor missing');
 const end=html.lastIndexOf('</body>');if(end<0||/<\/script/i.test(js)||/<\/style/i.test(css))throw Error('R2194 unsafe portal insertion');
 const toolbar='<div id="pb2194AssetToolbar"><button id="pb2194AllAssetLabels" type="button">دانلود PDF برچسب A4</button><button id="pb2194RollAssetLabels" type="button">دانلود PDF رول ۱۰ سانتی‌متر</button></div>';
 return (html.slice(0,end)+'<style id="pb2194AssetLabelsStyle">'+css+'</style><script id="pb2194AssetLabelsRuntime">'+js+'</script>'+html.slice(end)).replace(anchor,()=>toolbar+anchor);
}
export function run(){
 const p='dist/api/equipment-rental-portal.html',js=fs.readFileSync('dist/web/photobridge-r2194-asset-labels.js','utf8'),css=fs.readFileSync('dist/web/photobridge-r2194-asset-labels.css','utf8');
 new Function(js);
 const bytes=Buffer.from(patch2194(fs.readFileSync(p,'utf8'),js,css));fs.writeFileSync(p,bytes);
 if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',gzipSync(bytes));
 if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2194] Image-only A4 and 100mm roll QR PDFs; Windows snapshot refreshed');
}
