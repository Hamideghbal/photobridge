import fs from 'node:fs';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2118 anchor '+a.slice(0,130));return s.replace(a,()=>b)}
export function roleForPath(path){return /^\/(?:photographer|equipment-rental\/book)(?:\/|$)/.test(path)?'photographer':/^\/rental(?:\/|$)/.test(path)?'rental':/^\/lab(?:\/|$)/.test(path)?'lab':null}
export function selectedAccount(accounts,portal){return accounts.find(a=>a.portal===portal&&!a.uncertain)||null}
export function installStoreLogout(w){
 if(w!==w.top||!/^\/rental(?:\/|$)/.test(w.location.pathname)||new URLSearchParams(w.location.search).has('pbAdminShop'))return;
 const native=w.fetch.bind(w);
 w.pb2118StoreLogoutRequest=async signal=>{
   let sub=null,reg=null,timer;
   try{
    await Promise.race([(async()=>{reg=await w.navigator.serviceWorker?.getRegistration?.('/');sub=await reg?.pushManager?.getSubscription?.()})(),new Promise(resolve=>{timer=setTimeout(resolve,400)})]);
   }catch{}finally{clearTimeout(timer)}
   const endpoint=sub?.endpoint||'';
   const response=await native('/api/auth/logout',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json','x-photobridge-portal':'rental','x-photobridge-mobile-logout':'1'},body:JSON.stringify({endpoint}),signal});
   const result=await response.json().catch(()=>null);
   if(!response.ok||result?.ok!==true)throw Error('logout_not_confirmed');
   try{reg?.active?.postMessage?.({type:'PB_PUSH_LOGOUT'});void w.navigator.clearAppBadge?.();w.localStorage.removeItem('photobridge:push:last-sync:v783');w.localStorage.removeItem('photobridge:push:enabled')}catch{}
   // Local subscription cleanup is best effort, never gates server logout.
   try{void sub?.unsubscribe?.().catch(()=>{})}catch{}
   return result;
 };
}
export function patchPicker(s){
 if(s.includes('PB2118 single selection transition'))return s;
 s=once(s," const TICKET='pb2092-account-handoff';",` /* PB2118 single selection transition: navigation state only; every portal retains server authentication. */
 ${roleForPath.toString()}
 ${selectedAccount.toString()}
 const LEASE='pb2118-selected-role';
 const setLease=portal=>{if(!portal)return;try{sessionStorage.setItem(LEASE,JSON.stringify({portal,until:Date.now()+120000}))}catch{}};
 let continuation=false;
 try{
   const saved=JSON.parse(sessionStorage.getItem(LEASE)||'null');
   continuation=!query.has('pb2092Launch')&&saved?.portal===currentPortal()&&saved.until>=Date.now()&&saved.until<=Date.now()+120000;
   if(query.has('pb2092Launch')||!continuation)sessionStorage.removeItem(LEASE);
 }catch{}
 const TICKET='pb2092-account-handoff';`);
 s=once(s,"if(query.has('logged_out')){try{localStorage.removeItem(KEY);sessionStorage.removeItem('pb2092-account-handoff')}catch{};","if(query.has('logged_out')){try{localStorage.removeItem(KEY);sessionStorage.removeItem('pb2092-account-handoff');sessionStorage.removeItem('pb2118-selected-role')}catch{};");
 s=once(s,'authorized=handoff||directPhotographer,','authorized=handoff||directPhotographer||continuation,');
 s=once(s,'if(!handoff&&!directPhotographer){pending();','if(continuation)setLease(currentPortal());\\n if(!handoff&&!directPhotographer&&!continuation){pending();'.replace('\\n','\n'));
 s=once(s,"sessionStorage.setItem(TICKET,JSON.stringify({path:normalize(path.split('?')[0]),until:Date.now()+60000,login}));return true","sessionStorage.setItem(TICKET,JSON.stringify({path:normalize(path.split('?')[0]),until:Date.now()+60000,login}));setLease(roleForPath(path.split('?')[0]));return true");
 s=once(s,"   remember(portal);\n   authorized=true;","   remember(portal);setLease(portal);\n   authorized=true;");
 s=once(s,"let verified=await validSession(portal);if(portal==='rental'&&verified?.uncertain)verified=await validSession(portal,8000);","const verified=selectedAccount(accounts,portal);");
 s=once(s,"let valid=await validSession(selected);/* PB2111 selected account probe */\n       if((selected==='photographer'||selected==='rental')&&valid?.uncertain)valid=await validSession(selected,8000);","const valid=selectedAccount(accounts,selected);/* PB2111 selected account probe: reuse already verified list; portal authenticates independently. */");
 s=once(s,"delete window.__PB1836EntryRequest;\n           query.delete('logged_out');","delete window.__PB1836EntryRequest;setLease('photographer');\n           query.delete('logged_out');");
 s=once(s,"try{sessionStorage.removeItem(TICKET);localStorage.removeItem(KEY)}catch{}","try{sessionStorage.removeItem(TICKET);sessionStorage.removeItem(LEASE);localStorage.removeItem(KEY)}catch{}");
 return s;
}
export function patchRental(s){
 if(s.includes('id="pb2118StoreLogoutTransport"'))return s;
 const a=s.match(/<head(?:\s[^>]*)?>/i);if(!a)throw Error('R2118 head');
 s=s.slice(0,a.index+a[0].length)+'<script id="pb2118StoreLogoutTransport">('+installStoreLogout.toString()+')(window);</script>'+s.slice(a.index+a[0].length);
 s=once(s,"const result=await api('/api/auth/logout',{method:'POST',headers:{'x-photobridge-portal':'rental','x-photobridge-mobile-logout':'1'},signal:controller.signal});","const result=await window.pb2118StoreLogoutRequest(controller.signal);");
 s=once(s,"sessionStorage.removeItem('pb_rental_staff_test');sessionStorage.removeItem('pb2092-account-handoff');","sessionStorage.removeItem('pb_rental_staff_test');sessionStorage.removeItem('pb2092-account-handoff');sessionStorage.removeItem('pb2118-selected-role');");
 s=once(s,"window.__pbRentalAccount=rentalIdentity;","window.__pbRentalAccount=rentalIdentity;\n  if(mobileLogin&&rentalIdentity?.rentalShop?.id)try{sessionStorage.setItem('pb2118-selected-role',JSON.stringify({portal:'rental',until:Date.now()+120000}))}catch{}");
 return s;
}
export function patchServer(s){
 if(s.includes('PB2118 optional device notification cleanup'))return s;
 const a="        if (t) await pool.query('DELETE FROM sessions WHERE token_hash=$1', [tokenHash(t)]);";
 // Only within R2110 branch.
 const i=s.indexOf('// PB2110 scoped mobile rental logout'),j=s.indexOf('return sendJson(res, 200, { ok: true });',i);
 if(i<0||j<=i)throw Error('R2118 server boundary');
 const part=once(s.slice(i,j),a,`        if (t) {
            // PB2118 optional device notification cleanup; no full role/membership read.
            const body = await bodyJson(req).catch(()=>({}));
            const endpoint = String(body?.endpoint || '').trim().slice(0,4096);
            if (/^https:\\/\\//i.test(endpoint))
                await pool.query('DELETE FROM web_push_subscriptions WHERE endpoint=$1 AND recipient_user_id IN (SELECT user_id FROM sessions WHERE token_hash=$2)', [endpoint,tokenHash(t)]).catch(()=>{});
            await pool.query('DELETE FROM sessions WHERE token_hash=$1', [tokenHash(t)]);
        }`);
 return s.slice(0,i)+part+s.slice(j);
}
function write(p,s){const b=Buffer.from(s);fs.writeFileSync(p,b);for(const [ext,enc,dec] of [['.br',zlib.brotliCompressSync,zlib.brotliDecompressSync],['.gz',zlib.gzipSync,zlib.gunzipSync]])if(fs.existsSync(p+ext)){fs.writeFileSync(p+ext,enc(b));if(!dec(fs.readFileSync(p+ext)).equals(b))throw Error('R2118 stale '+p+ext)}}
export function run(){
 for(const p of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html']){
  let s=fs.readFileSync(p,'utf8');const re=/(<script id="pb1493MobileSessionResume">)([\s\S]*?)(<\/script>)/g;
  if([...s.matchAll(re)].length!==1)throw Error('R2118 picker count '+p);
  s=s.replace(re,(_,a,b,c)=>{const n=patchPicker(b);new Function(n);return a+n+c});
  if(p.endsWith('portal.html')){s=patchRental(s);const i=s.indexOf('async function rentalLogout(){'),j=s.indexOf("$('#logout').addEventListener",i);new Function(s.slice(i,j));new Function(s.match(/<script id="pb2118StoreLogoutTransport">([\s\S]*?)<\/script>/)[1])}
  write(p,s);
 }
 const server='dist/api/server.js';write(server,patchServer(fs.readFileSync(server,'utf8')));execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 console.log('[R2118] single verified-list selection, same-role navigation continuation and isolated native Store logout transport');
}
if(process.argv[1]?.endsWith('enable-r2118-mobile-session-transition.mjs'))run();
