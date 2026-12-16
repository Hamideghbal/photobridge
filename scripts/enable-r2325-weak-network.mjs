import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
// Scope to the generated photographer SPA. Preserve authenticated state on
// transport errors, while still applying actual 401/403 or JSON null logout.
export function patchBundle(source){
 if(source.includes('/* R2325 native transient session */'))return source;
 const auth='const M=()=>Me("/api/auth/me").then(C).catch(()=>C(null))';
 if(source.split(auth).length!==2)throw Error('R2325 auth refresh anchor');
 return source.replace(auth,()=> 'const M=()=>Me("/api/auth/me").then(C).catch(err=>{/* R2325 native transient session */let native=false;try{native=/^\\/photographer(?:\\/|$)/.test(location.pathname)&&!!(window.photoBridgeQueue||window.top.photoBridgeQueue)}catch{}if(native&&(!err?.status||err.status>=500||[408,425,429].includes(err.status))){C(previous=>previous===void 0?null:previous);return}C(null)})');
}
if(process.argv[1]?.endsWith('enable-r2325-weak-network.mjs')){
 const file='dist/web/assets/index-UIRefine-v655-r84.js';
 const source=patchBundle(fs.readFileSync(file,'utf8'));
 fs.writeFileSync(file,source);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(source));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(source));
 console.log('[R2325] native transient session refresh preserves current account');
}
