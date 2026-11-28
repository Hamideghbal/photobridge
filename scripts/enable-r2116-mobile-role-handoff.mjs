import fs from 'node:fs';
import zlib from 'node:zlib';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2116 anchor: '+a.slice(0,100));return s.replace(a,()=>b)}
export function patchPicker(s){
 if(s.includes('PB2116 common role handoff'))return s;
 if(s.includes('saved.until<=Date.now()+15000'))s=once(s,'saved.until<=Date.now()+15000','saved.until<=Date.now()+60000');
 if(s.includes('until:Date.now()+15000,login'))s=once(s,'until:Date.now()+15000,login','until:Date.now()+60000,login');
 if(!s.includes('saved.until<=Date.now()+60000')||!s.includes('until:Date.now()+60000,login'))throw Error('R2116 incompatible handoff');
 return once(s,"if(portal==='photographer'&&!accounts.some(a=>a.portal===portal)){needsResume=false;wasHidden=false;blurred=false;if(move('/photographer/login',true)){moving=true;return}}",`/* PB2116 common role handoff */
           if(!accounts.some(a=>a.portal===portal)){
             needsResume=false;wasHidden=false;blurred=false;
             if(move(portal==='photographer'?'/photographer/login':routes[portal],true)){moving=true;return}
           }`);
}
export function patchTabs(s){
 if(s.includes('PB2116 stable mobile feature flags'))return s;
 return once(s," document.documentElement.dataset.pb1976PhotographerCustomers=settings.tabs.customers===false?'off':'on';\n document.documentElement.dataset.pb1976PhotographerCalendar=settings.tabs.calendar===false?'off':'on';",` /* PB2116 stable mobile feature flags */
 const root=document.documentElement,customers=settings.tabs.customers===false?'off':'on',calendar=settings.tabs.calendar===false?'off':'on';
 if(root.dataset.pb1976PhotographerCustomers!==customers)root.dataset.pb1976PhotographerCustomers=customers;
 if(root.dataset.pb1976PhotographerCalendar!==calendar)root.dataset.pb1976PhotographerCalendar=calendar;`);
}
export function patchVisibility(s){
 if(s.includes('PB2116 admin mobile fast path'))return s;
 const before="return `(NOT ${testAccountSql(kind,alias)}\n OR EXISTS(SELECT 1 FROM users viewer JOIN users admin ON ${phone('viewer.mobile')}=${phone('admin.mobile')} WHERE viewer.id=${viewer} AND admin.platform_role='platform_admin' AND admin.active=true AND length(${phone('admin.mobile')})=10)\n OR EXISTS";
 const after="/* PB2116 admin mobile fast path: preserve the exact visibility predicate, skipping the per-institution branch for a verified admin-number viewer. */\n return `(CASE WHEN EXISTS(SELECT 1 FROM users viewer JOIN users admin ON ${phone('viewer.mobile')}=${phone('admin.mobile')} WHERE viewer.id=${viewer} AND admin.platform_role='platform_admin' AND admin.active=true AND length(${phone('admin.mobile')})=10) THEN true ELSE (NOT ${testAccountSql(kind,alias)}\n OR EXISTS";
 s=once(s,before,after);
 return once(s,"redeemed.user_id=viewer.id))))`;","redeemed.user_id=viewer.id)))) END)`;");
}
export function patchSettings(s){
 if(s.includes('PB2116 parallel navigation reads'))return s;
 s=once(s,"  const q=await pool.query('SELECT value FROM platform_settings WHERE key=$1 LIMIT 1',[PHOTOGRAPHER_TABS_KEY]);\n  const settings=normalizePhotographerTabs(q.rows[0]?.value);\n  const portal=String(req.headers?.['x-photobridge-portal']||'');",`  /* PB2116 parallel navigation reads */
  const portal=String(req.headers?.['x-photobridge-portal']||'');
  const [q,connected]=await Promise.all([
   pool.query('SELECT value FROM platform_settings WHERE key=$1 LIMIT 1',[PHOTOGRAPHER_TABS_KEY]),
   !admin&&portal==='photographer'&&a?.userId?pool.query("SELECT 1 FROM lab_memberships m JOIN labs l ON l.id=m.lab_id WHERE m.user_id=$1 AND m.role='customer' AND m.active=true AND l.service_only=false LIMIT 1",[a.userId]):Promise.resolve(null)
  ]);
  const settings=normalizePhotographerTabs(q.rows[0]?.value);`);
 return once(s,`   const connected=await pool.query("SELECT 1 FROM lab_memberships m JOIN labs l ON l.id=m.lab_id WHERE m.user_id=$1 AND m.role='customer' AND m.active=true AND l.service_only=false LIMIT 1",[a.userId]);
   result.connectedLab=connected.rowCount>0;`,"   result.connectedLab=connected.rowCount>0;");
}

function write(p,s){const b=Buffer.from(s);fs.writeFileSync(p,b);for(const [ext,enc,dec] of [['.br',zlib.brotliCompressSync,zlib.brotliDecompressSync],['.gz',zlib.gzipSync,zlib.gunzipSync]])if(fs.existsSync(p+ext)){fs.writeFileSync(p+ext,enc(b));if(!dec(fs.readFileSync(p+ext)).equals(b))throw Error('R2116 stale '+p+ext)}}
export function run(){
 for(const p of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html']){
  let s=fs.readFileSync(p,'utf8');const re=/(<script id="pb1493MobileSessionResume">)([\s\S]*?)(<\/script>)/g;
  if([...s.matchAll(re)].length!==1)throw Error('R2116 picker count '+p);
  s=s.replace(re,(_,a,b,c)=>{const n=patchPicker(b);new Function(n);return a+n+c});
  s=s.replace(/photobridge-r1099-photographer-tabs\.js(?:\?[^"'<> \r\n]+)?/g,u=>u.includes('navStable=r2116')?u:u+(u.includes('?')?'&':'?')+'navStable=r2116');
  write(p,s);
 }
 for(const [p,patch] of [['dist/web/photobridge-r1099-photographer-tabs.js',patchTabs],['dist/api/test-account-visibility.js',patchVisibility],['dist/api/photographer-tab-settings.js',patchSettings]]){
  const s=patch(fs.readFileSync(p,'utf8'));new Function(s.replace(/\bexport (?:async )?function\b/g,m=>m.replace('export ', '')).replace(/\bexport const\b/g,'const'));write(p,s);
 }
 console.log('[R2116] common cross-role ticket lifetime, explicit new-role sign-in, stable feature flags and admin visibility fast path');
}
if(process.argv[1]?.endsWith('enable-r2116-mobile-role-handoff.mjs'))run();
