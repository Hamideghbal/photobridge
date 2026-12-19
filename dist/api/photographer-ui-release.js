// Public, immutable-by-digest UI bytes; the revision pointer itself must never be cached.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const metadata=new Map([
 ['/pb-native-shell/revision.txt','text/plain; charset=utf-8'],
 ['/pb-native-shell/manifest.json','application/json; charset=utf-8']
]);
const docs=new Set(['/pb-native-shell/photographer-entry.html','/pb-native-shell/rental-entry.html','/pb-native-shell/crm-entry.html']);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.gif':'image/gif'};
const validSource=p=>typeof p==='string'&&/^\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+$/.test(p)&&!p.split('/').some(s=>s==='.'||s==='..')&&(docs.has(p)||(!/^\/(?:api|admin|uploads|offline-data|pb-native-shell)(?:\/|$)/i.test(p)&&path.extname(p)!=='.html'&&!!types[path.extname(p).toLowerCase()]));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
export function makePhotographerUiRelease(webDir){
 const root=path.resolve(webDir);
 let release;
 function load(){
  if(release)return release;
  const manifestBytes=fs.readFileSync(path.join(root,'pb-native-shell','manifest.json'));
  const revisionBytes=fs.readFileSync(path.join(root,'pb-native-shell','revision.txt'));
  const manifest=JSON.parse(manifestBytes);
  if(manifest.format!==1||manifest.revision!==revisionBytes.toString().trim()||!Array.isArray(manifest.files))throw Error('invalid_ui_release');
  const files=new Map();
  for(const entry of manifest.files){
   if(!validSource(entry.source)||! /^[a-f0-9]{64}$/.test(entry.sha256)||!Number.isSafeInteger(entry.size)||entry.size<=0)throw Error('invalid_ui_source');
   files.set(entry.source,entry);
  }
  release={manifestBytes,revisionBytes,revision:manifest.revision,files};
  return release;
 }
 return function handle(req,res,url){
  if(!['GET','HEAD'].includes(req.method))return false;
  const p=url.pathname,hash=url.searchParams.get('pbShell'),meta=metadata.get(p);
  if(!meta&&!docs.has(p)&&!(hash&&/^[a-f0-9]{64}$/.test(hash)&&validSource(p)))return false;
  const headers={'cache-control':'no-store, no-cache, no-transform, max-age=0, must-revalidate','pragma':'no-cache','expires':'0','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow, noarchive'};
  const send=(status,bytes,type)=>{res.writeHead(status,{...headers,'content-type':type,'content-length':bytes.length});res.end(req.method==='HEAD'?undefined:bytes);return true};
  try{
   const r=load();headers['x-photobridge-deploy-revision']=r.revision;
   if(meta)return send(200,p.endsWith('.txt')?r.revisionBytes:r.manifestBytes,meta);
   const f=r.files.get(p);
   if(!f)return send(404,Buffer.from('ui_asset_not_found'),'text/plain');
   if(hash&&hash!==f.sha256)return send(409,Buffer.from('ui_release_changed'),'text/plain');
   const full=path.resolve(root,p.slice(1));if(!full.startsWith(root+path.sep))throw Error('invalid_path');
   const bytes=fs.readFileSync(full);
   if(bytes.length!==f.size||digest(bytes)!==f.sha256)throw Error('ui_asset_integrity');
   return send(200,bytes,types[path.extname(p).toLowerCase()]);
  }catch(error){console.warn('[photographer-ui-release]',p,error?.message);return send(503,Buffer.from('ui_release_unavailable'),'text/plain')}
 };
}
