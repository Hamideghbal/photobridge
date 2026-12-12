/* Android-only, read-only order snapshots. Never cache credentials, tokens, private media or mutation responses. */
(()=>{"use strict";
const KEY="pbAndroidOfflineOrdersV1",EPOCH=KEY+":epoch";
const rules={
 "/api/customer/orders":{portal:"photographer",field:"orders",kind:"print"},
 "/api/customer/archive":{portal:"photographer",field:"orders",kind:"archive"},
 "/api/lab/orders":{portal:"lab",field:"orders",kind:"print"},
 "/api/lab/archive":{portal:"lab",field:"orders",kind:"archive"},
 "/api/rental/overview":{portal:"rental",field:"bookings",kind:"rental",extra:{portal:"rental",field:"saleOrders",kind:"sale"}},
 "/api/customer/equipment-rental/bookings":{portal:"photographer",field:"bookings",kind:"rental"},
 "/api/customer/equipment-rental/sale-orders":{portal:"photographer",field:"orders",kind:"sale"}
};
const clean=v=>typeof v==="string"||typeof v==="number"?String(v).slice(0,200):"";
function identity(d,portal){
 const u=d&&d.user;if(!u||!u.userId||u.mustChangePassword)return null;
 if(portal==="photographer"&&u.labRole!=="customer")return null;
 if(portal==="lab"&&(u.labRole!=="lab_admin"||!u.labId||!d.lab||d.lab.suspended||d.lab.active===false))return null;
 if(portal==="rental"&&(!u.rentalShopId||!d.rentalShop||d.rentalShop.suspended||d.rentalShop.active===false))return null;
 return {key:[portal,u.userId,u.labId||"",u.rentalShopId||""].join("|"),user:clean(u.userId),lab:clean(u.labId),shop:clean(u.rentalShopId),label:clean(d.lab?.name||d.rentalShop?.name||u.photographerName||u.name||"حساب ذخیره‌شده")};
}
function rows(data,rule,id){
 if(!Array.isArray(data?.[rule.field]))return null;
 if(rule.portal==="rental"&&data.shop?.id&&String(data.shop.id)!==id.shop)return null;
 const result=[];
 for(const o of data[rule.field].slice(0,300)){
  if(!o||!o.id)continue;
  if(rule.portal==="lab"&&o.lab_id&&String(o.lab_id)!==id.lab)return null;
  if(rule.portal==="rental"&&o.shop_id&&String(o.shop_id)!==id.shop)return null;
  if(rule.portal==="photographer"&&((o.customer_id&&String(o.customer_id)!==id.user)||(o.photographer_id&&String(o.photographer_id)!==id.user)||(o.buyer_user_id&&String(o.buyer_user_id)!==id.user)||(o.lab_id&&id.lab&&String(o.lab_id)!==id.lab)))return null;
  result.push({id:clean(o.id),number:clean(o.order_number||o.number||o.code||o.booking_number||o.id),title:clean(o.title||o.order_name||o.item_title||o.photographer_name||o.customer_name||o.shop_name||o.mode||""),status:clean(o.status),date:clean(o.created_at||o.rental_start||o.date),count:clean(o.file_count??o.item_count??""),total:clean(o.invoice_total??o.total_amount??o.total_price??"")});
 }return result;
}
if(typeof module!=="undefined"&&module.exports){module.exports={rules,identity,rows};return}
if(location.origin!=="https://photobridge.ir"||location.pathname==="/_pb_android_offline")return;
const original=window.fetch.bind(window);
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return {}}};
const epoch=()=>{try{return localStorage.getItem(EPOCH)||""}catch{return ""}};
function clear(){try{localStorage.setItem(EPOCH,Date.now()+":"+Math.random());localStorage.removeItem(KEY)}catch{}}
function save(portal,rule,id,data,at){
 if(at!==epoch())return;const items=rows(data,rule,id);if(!items)return;
 try{const all=read(),old=all[portal];const record=old&&old.key===id.key?old:{key:id.key,label:id.label,lists:{}};record.label=id.label;
 record.lists[rule.kind]={updated:Date.now(),items};
 if(rule.extra){const extra=rows(data,rule.extra,id);if(extra)record.lists[rule.extra.kind]={updated:Date.now(),items:extra};}
 all[portal]=record;localStorage.setItem(KEY,JSON.stringify(all));}catch{}
}
function scope(portal,id,at){if(at!==epoch())return;try{const all=read();if(all[portal]&&(!id||all[portal].key!==id.key)){delete all[portal];localStorage.setItem(KEY,JSON.stringify(all))}}catch{}}
let refreshBusy=false,refreshAt=0,lastSession=null;
async function refreshSaved(portal,id,headers,at,force=false){
 if(refreshBusy||(!force&&Date.now()-refreshAt<60000)||at!==epoch()||!id)return;
 const existing=read()[portal];if(!existing||existing.key!==id.key)return;
 refreshBusy=true;refreshAt=Date.now();
 try{
  const first=await verified(portal,headers);if(!first.known)return;scope(portal,first.id,at);if(!first.id||first.id.key!==id.key)return;
  const entries=Object.entries(rules).filter(([url,r])=>r.portal===portal&&existing.lists[r.kind]);
  const results=await Promise.allSettled(entries.map(async ([url,r])=>{
   const res=await original(url,{credentials:"include",cache:"no-store",headers});if(res.status===401||res.status===403)throw new Error("account_revoked");return res.ok?{rule:r,data:await res.json()}:null;
  }));
  const last=await verified(portal,headers);if(!last.known)return;scope(portal,last.id,at);if(!last.id||last.id.key!==id.key||at!==epoch())return;
  if(results.some(r=>r.status==="rejected"&&r.reason?.message==="account_revoked")){scope(portal,null,at);return}
  for(const r of results)if(r.status==="fulfilled"&&r.value)save(portal,r.value.rule,id,r.value.data,at);
 }finally{refreshBusy=false}
}
async function verified(portal,headers){try{const r=await original("/api/auth/me",{credentials:"include",cache:"no-store",headers});if(!r.ok)return {known:r.status===401||r.status===403,id:null};return {known:true,id:identity(await r.json(),portal)}}catch{return {known:false,id:null}}}
window.fetch=async function(input,init){
 let req,url,method,headers,portal,rule;
 try{url=new URL(typeof input==="string"||input instanceof URL?String(input):input.url,location.href);method=String(init?.method||input?.method||"GET").toUpperCase();headers=new Headers(init?.headers||input?.headers||{});rule=rules[url.pathname];portal=headers.get("x-photobridge-portal")||rule?.portal||"";if(rule&&portal===rule.portal&&!headers.has("x-photobridge-portal"))headers.set("x-photobridge-portal",portal);}catch{return original(input,init)}
 if(url.origin!==location.origin)return original(input,init);
 if(method!=="GET"&&/^\/api\/auth\/(?:[^/]*login|logout|complete-password-change|password-reset\/complete)$/.test(url.pathname))clear();
 const at=epoch(),eligible=method==="GET"&&rule&&portal===rule.portal&&!headers.has("authorization")&&!headers.has("x-photobridge-impersonation");
 // Preserve the original live fetch semantics; offline data is never returned as a successful API response.
 const before=eligible?await verified(portal,headers):null;
 const response=await original(input,init);
 if(method==="GET"&&url.pathname==="/api/auth/me"&&["photographer","lab","rental"].includes(portal)&&!headers.has("authorization")&&!headers.has("x-photobridge-impersonation")){
  if(response.ok)response.clone().json().then(d=>{const id=identity(d,portal);scope(portal,id,at);if(id){lastSession={portal,id,headers,at};refreshSaved(portal,id,headers,at).catch(()=>{})}else lastSession=null}).catch(()=>{});
  else if(response.status===401||response.status===403)scope(portal,null,at);
 }
 if(eligible){
  if(response.status===401||response.status===403)scope(portal,null,at);
  if(response.ok){const copy=response.clone();(async()=>{const first=await before;if(!first.known||!first.id)return;const last=await verified(portal,headers);if(!last.known)return;scope(portal,last.id,at);if(!last.id||first.id.key!==last.id.key)return;save(portal,rule,last.id,await copy.json(),at);lastSession={portal,id:last.id,headers,at}})().catch(()=>{});}
 }
 return response;
};
function offlineBanner(){
 if(!document.body||document.getElementById("pbAndroidOfflineOpen"))return;
 const b=document.createElement("button");b.id="pbAndroidOfflineOpen";b.textContent="اتصال قطع است — سفارش‌های ذخیره‌شده";b.style.cssText="position:fixed;top:0;left:0;right:0;width:100%;z-index:2147483647;border:0;padding:12px;background:#fff2c5;color:#694300;font:700 14px Tahoma,sans-serif;cursor:pointer";b.onclick=()=>location.assign("/_pb_android_offline");document.body.appendChild(b);
}
addEventListener("offline",offlineBanner);addEventListener("online",()=>{document.getElementById("pbAndroidOfflineOpen")?.remove();const s=lastSession;if(s)refreshSaved(s.portal,s.id,s.headers,s.at,true).catch(()=>{})});
document.addEventListener("DOMContentLoaded",()=>{if(!navigator.onLine)offlineBanner()},{once:true});
})();