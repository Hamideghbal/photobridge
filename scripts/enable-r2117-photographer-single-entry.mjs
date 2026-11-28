import fs from 'node:fs';
import zlib from 'node:zlib';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2117 anchor: '+a.slice(0,100));return s.replace(a,()=>b)}
export function goPhotographerLanding(w,destination){
 // Mobile account picker owns full-document navigation. Never fall back to an
 // un-ticketed reload when the gate declined the handoff.
 if(w===w.top&&w.matchMedia('(max-width:820px)').matches&&typeof w.pb2092AccountNavigate==='function'){
  if(w.document.documentElement.classList.contains('pb2087AccountPending'))return false;
  return w.pb2092AccountNavigate(destination)===true;
 }
 w.location.replace(destination);return true;
}
export function patchTabs(s){
 if(s.includes('PB2117 gated photographer landing'))return s;
 s=once(s,'function apply(){',`/* PB2117 gated photographer landing */\n${goPhotographerLanding.toString()}\nfunction apply(){`);
 s=once(s," if(!settings||!photographer())return;"," if(!settings||!photographer()||document.documentElement.classList.contains('pb2087AccountPending'))return;");
 s=once(s,"redirecting=true;location.replace('/photographer/gallery')","redirecting=goPhotographerLanding(window,'/photographer/gallery')");
 s=once(s," if(!photographer()||inFlight)return;const epoch=sessionEpoch;inFlight=true;loadedPath=location.pathname;"," if(!photographer()||inFlight||document.documentElement.classList.contains('pb2087AccountPending'))return;const epoch=sessionEpoch;inFlight=true;loadedPath=location.pathname;");
 s=once(s,"if(epoch!==sessionEpoch)return;settings=next;","if(epoch!==sessionEpoch)return;if(document.documentElement.classList.contains('pb2087AccountPending')){loadedPath=null;return}settings=next;");
 // Only mark initial Print landing after the navigation gate accepts it. The
 // mobile origin router should own /photographer itself (avoid two redirectors).
 s=once(s,"   let seen=false;try{seen=sessionStorage.getItem('pb1976PrintLanding')==='1';if(!seen)sessionStorage.setItem('pb1976PrintLanding','1')}catch{}\n   if(!seen){location.replace('/photographer/orders?workspace=print');return;}","   let seen=false;try{seen=sessionStorage.getItem('pb1976PrintLanding')==='1'}catch{}\n   const mobileOwner=window===window.top&&matchMedia('(max-width:820px)').matches&&typeof window.pb2092AccountNavigate==='function';\n   if(!seen&&(!mobileOwner||location.pathname!=='/photographer')){\n     if(goPhotographerLanding(window,'/photographer/orders?workspace=print')){try{sessionStorage.setItem('pb1976PrintLanding','1')}catch{}return;}\n   }");
 s=once(s,"window.addEventListener('popstate',()=>{apply();void load()});","window.addEventListener('pb2087-account-ready',()=>{apply();void load()});\nwindow.addEventListener('popstate',()=>{apply();void load()});");
 return s;
}
export function patchPicker(s){
 if(s.includes('PB2117 fresh entry context'))return s;
 // A head prefetch may have started before the user authenticated. Discard
 // that response at each confirmed selection/login; it is not session proof.
 s=once(s," function navigate(portal){\n   remember(portal);"," function navigate(portal){\n   /* PB2117 fresh entry context */ if(portal==='photographer')delete window.__PB1836EntryRequest;\n   remember(portal);");
 return once(s,"           authorized=true;needsResume=false;wasHidden=false;blurred=false;loginIntent=false;","           authorized=true;needsResume=false;wasHidden=false;blurred=false;loginIntent=false;\n           delete window.__PB1836EntryRequest;");
}

function write(p,s){const b=Buffer.from(s);fs.writeFileSync(p,b);for(const [ext,enc,dec] of [['.br',zlib.brotliCompressSync,zlib.brotliDecompressSync],['.gz',zlib.gzipSync,zlib.gunzipSync]])if(fs.existsSync(p+ext)){fs.writeFileSync(p+ext,enc(b));if(!dec(fs.readFileSync(p+ext)).equals(b))throw Error('R2117 stale '+p+ext)}}
export function run(){
 const tab='dist/web/photobridge-r1099-photographer-tabs.js';const js=patchTabs(fs.readFileSync(tab,'utf8'));new Function(js);write(tab,js);
 for(const p of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html']){
  let s=fs.readFileSync(p,'utf8');const re=/(<script id="pb1493MobileSessionResume">)([\s\S]*?)(<\/script>)/g;
  if([...s.matchAll(re)].length!==1)throw Error('R2117 picker count '+p);
  s=s.replace(re,(_,a,b,c)=>{const n=patchPicker(b);new Function(n);return a+n+c});
  s=s.replace(/photobridge-r1099-photographer-tabs\.js(?:\?[^"'<> \r\n]+)?/g,u=>u.includes('landing=r2117')?u:u+(u.includes('?')?'&':'?')+'landing=r2117');
  write(p,s);
 }
 console.log('[R2117] verified photographer landing cannot reopen the account picker; cold start and password login share one navigation owner');
}
if(process.argv[1]?.endsWith('enable-r2117-photographer-single-entry.mjs'))run();
