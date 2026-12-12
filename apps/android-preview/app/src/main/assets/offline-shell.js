/* Android local application shell: read-only replay of a previously verified account. */
(()=>{
"use strict";
if(location.origin!=="https://photobridge.ir"||window!==window.top&&location.pathname==="/_pb_android_offline")return;
const KEY="pbAndroidShellV2",OLD="pbAndroidOfflineOrdersV1",MAX_AGE=7*86400000,MAX_BYTES=3200000;
const routes={
 "/api/auth/me":"*", "/api/customer/home":"photographer", "/api/customer/entry-context":"photographer",
 "/api/customer/labs":"photographer", "/api/customer/client-galleries":"photographer", "/api/customer/orders":"photographer", "/api/customer/archive":"photographer",
 "/api/customer/invoices":"photographer", "/api/customer/equipment-rental/bookings":"photographer",
 "/api/customer/equipment-rental/sale-orders":"photographer", "/api/lab/dashboard":"lab", "/api/lab/orders":"lab",
 "/api/lab/archive":"lab", "/api/lab/invoices":"lab", "/api/rental/overview":"rental"
};
const noPrivateSnapshots=window.pbAndroidBazaar===true;
if(noPrivateSnapshots){try{localStorage.removeItem(KEY);localStorage.removeItem(OLD)}catch{}}
const now=()=>Date.now(),read=()=>{if(noPrivateSnapshots)return {};try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return {}}};
const put=d=>{if(noPrivateSnapshots)return;try{const s=JSON.stringify(d);if(s.length<=MAX_BYTES)localStorage.setItem(KEY,s)}catch{}};
const portalForPath=p=>/^\/lab(?:\/|$)/.test(p)?"lab":/^\/rental(?:\/|$)/.test(p)?"rental":/^\/photographer(?:\/|$)|^\/equipment-rental\/book/.test(p)?"photographer":"";
function clear(portal){const d=read();if(portal)delete d[portal];else for(const k of Object.keys(d))delete d[k];put(d)}
function valid(portal,d){const u=d?.user;if(!u?.userId||u.mustChangePassword)return null;
 if(portal==="photographer"&&u.labRole!=="customer")return null;
 if(portal==="lab"&&(u.labRole!=="lab_admin"||!u.labId||!d.lab||d.lab.suspended||d.lab.active===false))return null;
 if(portal==="rental"&&(!u.rentalShopId||!d.rentalShop||d.rentalShop.suspended||d.rentalShop.active===false||!["shop_admin","shop_operator","shop_staff","handover_staff"].includes(u.rentalRole)))return null;
 return [portal,u.userId,u.labId||"",u.rentalShopId||"",u.rentalRole||""].join("|");
}
function scrub(v,depth=0){
 if(depth>16)return null;
 if(Array.isArray(v))return v.slice(0,400).map(x=>scrub(x,depth+1));
 if(v&&typeof v==="object"){const out={};for(const [k,x] of Object.entries(v)){
  if(/token|password|secret|credential|authorization|cookie|presign|signed.?url|payment_card|iban|bank_account|location_lat|location_lng|location_address|avatar_data|avatardata|image_data|imagedata|raw_response|invite/i.test(k)||/^(?:__proto__|constructor|prototype)$/i.test(k))continue;
  out[k]=scrub(x,depth+1);
 }return out}
 if(typeof v==="string"){if(/^data:|^blob:|^https?:/i.test(v))return "";return v.slice(0,4000)}return v;
}
function session(portal){const d=read()[portal];return d&&d.key&&d.me&&now()>=d.verified&&now()-d.verified<=MAX_AGE?d:null}
function cachedLab(s){const id=String(s?.me?.user?.labId||s?.me?.lab?.id||"");const home=s?.cache?.["/api/customer/home"]?.data;return id&&home&&String(home.contextLabId||home.lab?.id||"")===id?id:"";}
function recordSession(portal,raw){
 const key=valid(portal,raw);if(!key){clear(portal);return null}const d=read();
 const item=d[portal]?.key===key?d[portal]:{key,cache:{}};
 item.me=scrub(raw);item.verified=now();d[portal]=item;put(d);return key;
}
function record(portal,key,path,value,lab){
 const d=read(),s=d[portal];if(!s||s.key!==key)return;
 if(lab&&String(s.me?.user?.labId||"")!==lab)return;
 if(value?.contextLabId&&String(value.contextLabId)!==String(s.me?.user?.labId||""))return;
 if(value?.labId&&portal==="photographer"&&String(value.labId)!==String(s.me?.user?.labId||""))return;
 if(portal==="rental"&&value?.shop?.id&&String(value.shop.id)!==String(s.me?.user?.rentalShopId||""))return;
 let safe=scrub(value);
 if(path==="/api/lab/dashboard"){delete safe.customers;delete safe.invitations;delete safe.temporaryCustomers;safe.customers=[];safe.invitations=[];safe.temporaryCustomers=[];}
 if(path==="/api/rental/overview"){for(const k of ["photographers","collaborationRequests","shortages","returnShortages","catalog","items","saleItems"])if(k in safe)safe[k]=Array.isArray(safe[k])?[]:typeof safe[k]==="object"?{}:safe[k];}
 const encoded=JSON.stringify(safe);if(encoded.length>900000)return;
 s.cache[path]={at:now(),data:safe};d[portal]=s;put(d);
}
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","X-PhotoBridge-Offline":"1","Cache-Control":"no-store"}});
if(typeof module!=="undefined"&&module.exports){module.exports={routes,valid,scrub,portalForPath,cachedLab};return}
const fetchLive=window.fetch.bind(window);
const offline=()=>{try{if(window!==window.top)return window.top.pbAndroidOfflineShell===true}catch{}return window.pbAndroidOfflineShell===true};
const MODE="pbAndroidConnectionStateV3";
function modeBadge(){if(window!==window.top||!document.body)return;let b=document.getElementById("pbAndroidConnectionBadge");if(!offline()){b?.remove();return}if(b)return;b=document.createElement("div");b.id="pbAndroidConnectionBadge";b.setAttribute("role","status");b.textContent=noPrivateSnapshots?"آفلاین · برای اطلاعات حساب به اینترنت متصل شوید":"آفلاین · اطلاعات ذخیره‌شده";b.style.cssText="position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2147483645;background:#fff2c5;color:#694300;border:1px solid #efda99;border-radius:20px;padding:5px 12px;font:700 11px Tahoma,sans-serif;pointer-events:none;white-space:nowrap";document.body.append(b);}
let generation=0;
const refreshing=new Set(),lastRefresh=new Map();
function classify(input,init){
 const u=new URL(typeof input==="string"||input instanceof URL?String(input):input.url,location.href);
 const h=new Headers(init?.headers||input?.headers||{}),m=String(init?.method||input?.method||"GET").toUpperCase();
 const known=routes[u.pathname],portal=h.get("x-photobridge-portal")||(known&&known!=="*"?known:portalForPath(location.pathname));
 return {u,h,m,known,portal};
}
async function check(p,h){try{const headers=new Headers(h);headers.set("x-photobridge-portal",p);
 const r=await fetchLive("/api/auth/me",{headers,credentials:"include",cache:"no-store"});
 if(!r.ok)return {known:r.status===401||r.status===403,key:null};return {known:true,raw:await r.json()};
 }catch{return {known:false}}}
async function refreshSaved(portal,raw,headers,seq){
 const key=valid(portal,raw),saved=session(portal);
 if(!key||!saved||saved.key!==key||refreshing.has(portal)||now()-(lastRefresh.get(portal)||0)<60000)return;
 const essential=portal==="photographer"?["/api/customer/home","/api/customer/labs","/api/customer/orders","/api/customer/archive","/api/customer/client-galleries"]:portal==="lab"?["/api/lab/dashboard","/api/lab/orders","/api/lab/archive"]:portal==="rental"?["/api/rental/overview"]:[];
 const urls=[...new Set([...Object.keys(saved.cache).filter(p=>routes[p]===portal),...essential])];
 if(!urls.length)return;
 refreshing.add(portal);lastRefresh.set(portal,now());
 try{
  const hdr=new Headers(headers);hdr.set("x-photobridge-portal",portal);
  const items=await Promise.allSettled(urls.map(async path=>{
   const r=await fetchLive(path,{headers:hdr,credentials:"include",cache:"no-store"});
   if(r.status===401||r.status===403)throw Error("session_revoked");
   return r.ok?{path,data:await r.json()}:null;
  }));
  const after=await check(portal,hdr);
  if(seq!==generation||!after.known)return;
  const latest=valid(portal,after.raw);if(!latest){clear(portal);return}if(latest!==key)return;
  if(items.some(x=>x.status==="rejected"&&x.reason?.message==="session_revoked"))return;
  recordSession(portal,after.raw);
  for(const x of items)if(x.status==="fulfilled"&&x.value)record(portal,key,x.value.path,x.value.data,null);
 }finally{refreshing.delete(portal)}
}
window.fetch=async function(input,init){
 let c;try{c=classify(input,init)}catch{return offline()?response({error:"offline_read_only"},503):fetchLive(input,init)}
 const {u,h,m,known,portal}=c,privateAuth=h.has("authorization")||h.has("x-photobridge-impersonation");
 if(offline()){
  if(u.origin!==location.origin)return response({error:"offline_read_only"},503);
  if(m!=="GET"){
   const select=u.pathname.match(/^\/api\/customer\/labs\/([^/]+)\/select$/);
   if(m==="POST"&&select&&portal==="photographer"&&!privateAuth){
    const s=session(portal),id=cachedLab(s);
    if(id&&select[1]===id){
     try{sessionStorage.setItem("photobridge:r99:selected-lab",id);sessionStorage.setItem("pb1976PrintLanding","1")}catch{}
     return response({ok:true,localOnly:true,lab:s.cache["/api/customer/home"].data.lab});
    }
    return response({error:"offline_lab_not_saved",message:"اطلاعات این لابراتوار قبلاً ذخیره نشده است."},503);
   }
   if(u.pathname==="/api/auth/logout"){generation++;clear(portal);try{localStorage.removeItem(OLD)}catch{};setTimeout(()=>location.replace("/photographer/login?pb2092Launch=1&logged_out=1"),0)}
   return response({error:"offline_read_only",message:"برای انجام این عملیات اتصال اینترنت لازم است."},503);
  }
  if(privateAuth)return response({error:"offline_read_only"},503);
  const s=session(portal);
  if(u.pathname==="/api/auth/me")return response(s?.me||null);
  if(u.pathname==="/api/maintenance/status")return response({enabled:false});
  if(known&&known===portal&&s){
   const lab=u.searchParams.get("_lab");if(lab&&String(s.me?.user?.labId||"")!==lab)return response({error:"offline_lab_not_saved"},503);
   const item=s.cache[u.pathname];if(item)return response(item.data);
  }
  return response({error:"offline_not_saved",message:"این اطلاعات قبلاً دریافت نشده است."},503);
 }
 if(u.origin!==location.origin)return fetchLive(input,init);
 if(m!=="GET"&&/^\/api\/auth\/(?:[^/]*login|logout|complete-password-change|password-reset\/complete)$/.test(u.pathname)){generation++;if(u.pathname==="/api/auth/logout")clear(portal);}
 // A failed lab selection must not erase the last successfully cached workspace.
 if(m==="POST"&&/^\/api\/customer\/labs\/[^/]+\/select$/.test(u.pathname)){generation++;lastRefresh.delete("photographer");} 
 const seq=generation,eligible=m==="GET"&&known&&known!=="*"&&known===portal&&!privateAuth;
 // Start verification and the real data read together; cache checks never gate the live UI.
 const before=eligible?check(portal,h):null;
 let r;try{r=await fetchLive(input,init)}catch(err){if(offline()&&m==="GET"&&!privateAuth&&(known===portal||u.pathname==="/api/auth/me")){const local=session(portal);if(u.pathname==="/api/auth/me"&&local)return response(local.me);const item=local?.cache?.[u.pathname];if(item&&(!u.searchParams.get("_lab")||u.searchParams.get("_lab")===String(local.me?.user?.labId||"")))return response(item.data)}throw err;}
 if(m!=="GET"&&r.ok&&/^\/api\/auth\/[^/]*login$/.test(u.pathname)){generation++;clear(portal);const q=generation;void check(portal,h).then(x=>{if(q===generation&&x.known){recordSession(portal,x.raw);void refreshSaved(portal,x.raw,h,q).catch(()=>{})}}).catch(()=>{})}
 if(m==="GET"&&u.pathname==="/api/auth/me"&&["photographer","lab","rental"].includes(portal)&&!privateAuth&&!u.searchParams.has("pb2108Probe")&&!u.searchParams.has("pb2113Probe")){
  if(r.ok)r.clone().json().then(raw=>{if(seq===generation){recordSession(portal,raw);void refreshSaved(portal,raw,h,seq).catch(()=>{})}}).catch(()=>{});
  else if(r.status===401||r.status===403){generation++;clear(portal)}
 }
 if(eligible){
  if(r.status===401){generation++;clear(portal)}
  else if(r.ok){
   const copy=r.clone();(async()=>{const firstResult=await before;if(!firstResult?.known)return;const first=valid(portal,firstResult.raw);if(!first)return;
    const after=await check(portal,h),last=valid(portal,after.raw);
    if(seq!==generation||!after.known)return;
    if(!last){clear(portal);return}if(first!==last)return;
    const key=recordSession(portal,after.raw);record(portal,key,u.pathname,await copy.json(),u.searchParams.get("_lab"));
    void refreshSaved(portal,after.raw,h,seq).catch(()=>{});
   })().catch(()=>{});
  }
 }
 return r;
};
function boot(){
 if(window===window.top){try{localStorage.setItem(MODE,offline()?"offline":"online")}catch{}}else{try{window.pbAndroidOfflineShell=window.top.pbAndroidOfflineShell===true}catch{}}
 modeBadge();
 // One immediate, inline feedback on the actual lab card, before any async work.
 const css=document.createElement("style");css.textContent=".pbR99LabCard.pbAndroidEntering [data-select]{opacity:1!important;pointer-events:none;position:relative;font-size:0!important}.pbR99LabCard.pbAndroidEntering [data-select]::after{content:'در حال ورود…';font:700 13px Tahoma,sans-serif}.pbR99LabCard.pbAndroidEntering{outline:2px solid #315efb}";
 document.head.append(css);
 document.addEventListener("click",e=>{
  const card=e.target.closest?.(".pbR99LabCard");const button=card?.querySelector("[data-select]");
  if(!button||button.disabled)return;
  card.classList.add("pbAndroidEntering");button.setAttribute("aria-busy","true");window.pbAndroidLabLoader?.(true);setTimeout(()=>{card.classList.remove("pbAndroidEntering");button.removeAttribute("aria-busy");window.pbAndroidLabLoader?.(false)},12000);
  if(offline()){
   e.preventDefault();e.stopImmediatePropagation();
   const s=session("photographer"),id=cachedLab(s);
   if(!id||button.dataset.select!==id){card.classList.remove("pbAndroidEntering");window.pbAndroidLabLoader?.(false);alert("این لابراتوار هنوز برای مشاهده بدون اینترنت آماده نشده است. پس از برقراری اتصال، یک بار وارد آن شوید.");return}
   try{sessionStorage.setItem("photobridge:r99:selected-lab",id);sessionStorage.setItem("pb1976PrintLanding","1")}catch{}
   location.assign("/photographer/orders/flow?workspace=print&pbEntryDone=lab");
  }
 },true);
 if(!offline())return;
 // Restore the verified local lab selection before the chooser initializes.
 const saved=session("photographer"),lab=cachedLab(saved);
 if(lab)try{sessionStorage.setItem("photobridge:r99:selected-lab",lab);sessionStorage.setItem("pb1976PrintLanding","1")}catch{}
 // A previously verified photographer session can open its existing workspace directly.
 if(window===window.top&&saved&&location.pathname==="/photographer/login"&&!new URLSearchParams(location.search).has("logged_out")){
  const dest="/photographer/orders?workspace=print&pbEntryDone=1&pb2087AccountEntry=1";
  try{sessionStorage.setItem("pb2092-account-handoff",JSON.stringify({path:"/photographer/orders",until:Date.now()+14000,login:false}))}catch{};
  location.replace(dest);return;
 }
 // This remains the production login/workspace UI. Offer local re-entry
 // inside its login form if the normal account chooser needs manual selection.
 const offer=()=>{
  const portal=portalForPath(location.pathname),saved=session(portal);
  if(!saved||document.getElementById("pbAndroidLocalEntry"))return;
  const form=document.querySelector(".unifiedLoginPage form, #loginView #loginForm, .unifiedLoginPage");
  if(!form||!form.getClientRects().length)return;
  const b=document.createElement("button");b.type="button";b.id="pbAndroidLocalEntry";b.className="primary";
  b.textContent="ورود آفلاین به حساب قبلی";
  b.onclick=()=>{const dest=portal==="photographer"?"/photographer/orders?workspace=print&pbEntryDone=1":portal==="lab"?"/lab/orders":"/rental/bookings";location.assign(dest)};
  form.append(b);
 };
 offer();new MutationObserver(offer).observe(document.body,{childList:true,subtree:true});
 // The original application already renders its connection indicator; do not add another banner.

 // Prevent form submissions in a local read-only document.
 document.addEventListener("submit",e=>{if(!offline())return;e.preventDefault();e.stopImmediatePropagation();alert("برای ورود اولیه به حساب جدید یا ثبت تغییرات، اتصال اینترنت لازم است. اطلاعات حساب قبلی در صورت ذخیره بودن قابل مشاهده است.")},true);
}
// XHR writes must never escape a local-only document, even if a network
// interface returns before the native shell has finished revalidating it.
if(typeof XMLHttpRequest!=="undefined"){
 const originalOpen=XMLHttpRequest.prototype.open,originalSend=XMLHttpRequest.prototype.send,methods=new WeakMap();
 XMLHttpRequest.prototype.open=function(method,...args){methods.set(this,String(method).toUpperCase());return originalOpen.call(this,method,...args)};
 XMLHttpRequest.prototype.send=function(...args){if(offline()&&methods.get(this)!=="GET")throw new DOMException("Offline read only","NetworkError");return originalSend.apply(this,args)};
}
window.pbAndroidNetworkChanged=function(value){
 window.pbAndroidOfflineShell=Boolean(value);
 try{if(window===window.top)localStorage.setItem(MODE,value?"offline":"online")}catch{}
 modeBadge();
 if(!value){
  const portal=portalForPath(location.pathname),saved=session(portal);
  if(saved){
   const headers=new Headers({"x-photobridge-portal":portal}),seq=generation;
   void check(portal,headers).then(async x=>{
    if(offline()||seq!==generation||!x.known)return;
    const key=valid(portal,x.raw);if(!key||key!==saved.key){clear(portal);location.reload();return}
    recordSession(portal,x.raw);lastRefresh.delete(portal);
    await refreshSaved(portal,x.raw,headers,seq);
    if(!offline()&&seq===generation&&window===window.top){
     const u=new URL(location.href);u.searchParams.delete("pb2092Launch");u.searchParams.set("pb2087AccountEntry","1");
     const pathname=location.pathname.endsWith("/")?location.pathname.slice(0,-1)||"/":location.pathname;
     try{sessionStorage.setItem("pb2092-account-handoff",JSON.stringify({path:pathname,until:Date.now()+14000,login:false}))}catch{}
     location.replace(u.pathname+u.search+u.hash);
    }
   }).catch(()=>{});
  }else if(window===window.top)location.reload();
 }
};
if(typeof addEventListener==="function")addEventListener("storage",e=>{if(e.key===MODE&&window!==window.top){window.pbAndroidOfflineShell=e.newValue==="offline";modeBadge()}});
document.addEventListener("DOMContentLoaded",boot,{once:true});
})();
