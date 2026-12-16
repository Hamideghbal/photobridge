import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
// Scope to the generated photographer SPA. Preserve authenticated state on
// transport errors, while still applying actual 401/403 or JSON null logout.
export function patchBundle(source){
 if(source.includes('/* R2325 native transient session */'))return source;
 const auth='const M=()=>Me("/api/auth/me").then(C).catch(()=>C(null))';
 if(source.split(auth).length!==2)throw Error('R2325 auth refresh anchor');
 let out=source.replace(auth,()=> 'const M=()=>Me("/api/auth/me").then(C).catch(err=>{/* R2325 native transient session */let native=false;try{native=/^\\/photographer(?:\\/|$)/.test(location.pathname)&&!!(window.photoBridgeQueue||window.top.photoBridgeQueue)}catch{}if(native&&(!err?.status||err.status>=500||[408,425,429].includes(err.status))){C(previous=>previous===void 0?null:previous);return}C(null)})');
 // The R2248 desktop mount otherwise calls De without catching errors.
 // Keep the existing loader and retry in place when no cached home exists.
 const home=';if(pb2248Mobile)pb2248LoadHome();else{De();pt()}},[])';
 if(out.split(home).length===2){
  out=out.replace(home,()=>';if(pb2248Mobile)pb2248LoadHome();else{let native=false;try{native=!!(window.photoBridgeQueue||window.top.photoBridgeQueue)}catch{}if(!native){De();pt()}else{/* R2325 native home retry */let active=true,timer,wait=2000;const load=()=>{if(!active)return;void De().then(()=>{if(active)void pt()},err=>{if(active&&(!err?.status||err.status>=500||[408,425,429].includes(err.status))){timer=setTimeout(load,wait);wait=Math.min(wait*2,20000)}})};load();return()=>{active=false;clearTimeout(timer)}}}},[])');
 }
 return out;

}
if(process.argv[1]?.endsWith('enable-r2325-weak-network.mjs')){
 const file='dist/web/assets/index-UIRefine-v655-r84.js';
 const source=patchBundle(fs.readFileSync(file,'utf8'));
 fs.writeFileSync(file,source);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(source));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(source));
 console.log('[R2325] native transient session refresh preserves current account');
}
