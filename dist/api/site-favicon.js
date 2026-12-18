import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

// Serve a stable, tenant-specific, crawler-readable PNG based on the logo already
// selected in the public site editor. Never fetch arbitrary URLs or filesystem paths.
const paths=new Set(['/favicon.png','/favicon.ico','/apple-touch-icon.png']);
const defaultEquipmentLogo='/equipment-site/logo.svg';
const uploaded=/^data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})$/;
const size=192;
const cache=new Map();
export const isSiteFaviconPath=p=>paths.has(p);
function logoSource(c){
 const logo=c?.images?.logo;
 return typeof logo==='string'&&logo.length<600000&&(uploaded.test(logo)||logo===defaultEquipmentLogo)?logo:null;
}
export function siteFaviconUrl(c,site){return logoSource(c)?site+'/favicon.png':null;}
export function siteFaviconLinks(c){
 return logoSource(c)?'<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png"><link rel="apple-touch-icon" sizes="192x192" href="/apple-touch-icon.png">':'';
}
async function convert(source,webRoot){
 const bytes=source===defaultEquipmentLogo?await fs.readFile(path.join(webRoot,'equipment-site','logo.svg')):Buffer.from(uploaded.exec(source)[1],'base64');
 if(bytes.length>450000)throw Error('favicon too large');
 const key=crypto.createHash('sha256').update('pb-favicon-r2342:192:png:').update(bytes).digest('hex');
 let promise=cache.get(key);
 if(!promise){
  promise=(async()=>{const {default:sharp}=await import('sharp');return sharp(bytes,{limitInputPixels:20000000,animated:false,failOn:'error'}).rotate().resize(size,size,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();})();
  cache.set(key,promise);
  if(cache.size>64)cache.delete(cache.keys().next().value);
  promise.catch(()=>{if(cache.get(key)===promise)cache.delete(key);});
 }
 return {bytes:await promise,etag:'"'+key+'"'};
}
export async function sendSiteFavicon(req,res,c,webRoot){
 const source=logoSource(c);
 if(!source){res.writeHead(404,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(req.method==='HEAD'?undefined:'No site logo configured');return true;}
 let icon;
 try{icon=await convert(source,webRoot);}catch{res.writeHead(404,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(req.method==='HEAD'?undefined:'Site logo unavailable');return true;}
 const headers={'content-type':'image/png','cache-control':'public, max-age=3600, must-revalidate','etag':icon.etag,'x-content-type-options':'nosniff'};
 const supplied=String(req.headers?.['if-none-match']||'').split(',').map(x=>x.trim().replace(/^W\//,''));
 if(supplied.includes(icon.etag)||supplied.includes('*')){res.writeHead(304,headers);res.end();return true;}
 res.writeHead(200,{...headers,'content-length':String(icon.bytes.length)});res.end(req.method==='HEAD'?undefined:icon.bytes);return true;
}
