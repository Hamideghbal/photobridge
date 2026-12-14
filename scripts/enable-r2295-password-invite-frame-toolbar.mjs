import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2295 anchor '+a.slice(0,120));return s.replace(a,()=>b)};
export function patchServer(s){
 if(s.includes('/* R2295 shared recovery aliases */'))return s;
 if(!s.includes('const requestPasswordReset = async (portal, mobile, photographerId = null)'))throw Error('R2295 password reset sender missing');
 s=one(s,"return requestPasswordReset(String(b.portal || ''), normalizeMobile(String(b.mobile || '')));",
 "/* R2295 shared recovery aliases */\n        const requestedPortal=String(b.portal||'');\n        return requestPasswordReset(['lab','photographer','rental','account'].includes(requestedPortal)?'account':requestedPortal, normalizeMobile(String(b.mobile || '')));");
 s=one(s,"WHERE mobile=$1 AND portal=$2 AND created_at>now()-interval '10 minutes'","WHERE mobile=$1 AND (portal=$2 OR ($2='account' AND portal IN ('lab','photographer','rental'))) AND created_at>now()-interval '10 minutes'");
 s=one(s,"WHERE user_id=$1 AND portal=$2 AND status='pending'","WHERE user_id=$1 AND (portal=$2 OR ($2='account' AND portal IN ('lab','photographer','rental'))) AND status='pending'");
 const a=s.indexOf("url.pathname === '/api/rental/live'"),b=s.indexOf("url.pathname === '/api/rental/alert-agent'",a);
 if(a<0||b<=a)throw Error('R2295 live route missing');
 let part=s.slice(a,b);
 part=one(part,"const x=summaryQ.rows[0]||{};", "const x=summaryQ.rows[0]||{};\n        const cooperationVersion=(await pool.query(\"SELECT GREATEST(COALESCE((SELECT max(updated_at) FROM equipment_rental_shop_memberships WHERE shop_id=$1 AND role='photographer'),to_timestamp(0)),COALESCE((SELECT max(updated_at) FROM photographer_invites WHERE issuer_type='rental' AND issuer_rental_shop_id=$1),to_timestamp(0))) AS version\",[shop.id])).rows[0]?.version;");
 part=one(part,"version:x.version,","version:String(x.version||'')+'|'+String(cooperationVersion||''),");
 s=s.slice(0,a)+part+s.slice(b);
 const c=s.indexOf("url.pathname === '/api/customer/equipment-rental/shops'"),d=s.indexOf("const customerRentalShopSelect",c);
 if(c<0||d<=c)throw Error('R2295 directory missing');
 part=s.slice(c,d);
 part=one(part,"          (SELECT m.collateral_requirement FROM equipment_rental_shop_memberships m WHERE m.shop_id=s.id AND m.user_id=$1 AND m.role='photographer' LIMIT 1) collateral_requirement,",
 "          EXISTS(SELECT 1 FROM photographer_invites pi WHERE pi.issuer_type='rental' AND pi.issuer_rental_shop_id=s.id AND pi.target_mobile=(SELECT mobile FROM users WHERE id=$1) AND pi.active=true AND (pi.expires_at IS NULL OR pi.expires_at>now()) AND (pi.max_uses IS NULL OR pi.uses<pi.max_uses) AND NOT EXISTS(SELECT 1 FROM photographer_invite_redemptions pr WHERE pr.invite_id=pi.id)) invite_pending,\n          (SELECT m.collateral_requirement FROM equipment_rental_shop_memberships m WHERE m.shop_id=s.id AND m.user_id=$1 AND m.role='photographer' LIMIT 1) collateral_requirement,");
 s=s.slice(0,c)+part+s.slice(d);
 s=one(s,"if(!shop||['frame','chassis','frame_chassis'].includes(shop.business_category)){sendJson(res,403,{error:'rental_auth_required'});return true}","if(!shop){sendJson(res,403,{error:'rental_auth_required'});return true}");
 s=one(s,"const person=await equipmentRentalEnsurePhotographerPreRegistration(c,shop.id,mobile,name);","const person=await equipmentRentalEnsurePhotographerPreRegistration(c,shop.id,mobile,name,{officeOnly:isProductionShop(shop)});");
 return s;
}
export function patchBook(s){
 if(s.includes('/* R2295 live store chooser */'))return s;
 s=one(s,"pending=s.collaboration_status==='pending',rejected=", "pending=Boolean(s.invite_pending)||s.collaboration_status==='pending',rejected=");
 s=one(s,"pending?'در انتظار تأیید فروشگاه':rejected?", "pending?(s.invite_pending?'دعوت‌نامه دریافت شد · تأیید همکاری':'در انتظار تأیید فروشگاه'):rejected?");
 s=one(s,"else if(pending)action='<span class=\"pbR96StoreState pending\">در انتظار پاسخ</span>';","else if(pending)action='<span class=\"pbR96StoreState pending\">'+(s.invite_pending?'دعوت‌نامه را تأیید کنید':'در انتظار پاسخ')+'</span>';");
 s=one(s,"s.collaboration_status==='pending'?'<span class=\"storeCompactShopAction pending\">در انتظار</span>'", "(s.invite_pending||s.collaboration_status==='pending')?'<span class=\"storeCompactShopAction pending\">'+(s.invite_pending?'دعوت‌نامه دریافت شد':'در انتظار')+'</span>'");
 const runtime=`/* R2295 live store chooser */
let pb2295ChooserBusy=false;
async function pb2295RefreshChooser(){
 if(pb2295ChooserBusy||document.hidden||!document.body.classList.contains('pbR96ChoosingStore')||$('#app')?.style.display==='none'||(window.frameElement&&!window.frameElement.getClientRects().length))return;
 pb2295ChooserBusy=true;
 try{
  const d=await api('/api/customer/equipment-rental/shops');
  if(!Array.isArray(d?.shops)||!document.body.classList.contains('pbR96ChoosingStore'))return;
  const next=[...new Map(d.shops.filter(x=>x&&x.id).map(x=>[String(x.id),x])).values()].sort((a,b)=>Number(Boolean(b.is_primary))-Number(Boolean(a.is_primary)));
  if(JSON.stringify(next)===JSON.stringify(shops)&&Boolean(d.scoped)===storeDiscoveryScopedV904)return;
  shops=next;storeDiscoveryScopedV904=Boolean(d.scoped);
  try{sessionStorage.setItem(STORE_CHOOSER_CACHE_KEY,JSON.stringify({scoped:storeDiscoveryScopedV904,shops,at:Date.now()}))}catch{}
  renderShops();renderStoreChooserR96();
 }catch{}finally{pb2295ChooserBusy=false;}
}
setInterval(pb2295RefreshChooser,4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void pb2295RefreshChooser()});
window.addEventListener('focus',pb2295RefreshChooser);
`;
 const anchor="boot();document.addEventListener('visibilitychange',";
 return one(s,anchor,runtime+anchor);
}
export function patchInvoice(s){
 if(s.includes('/* R2295 manual invoice for frame shops */'))return s;
 s=one(s,"const active=()=>typeof data!=='undefined'&&data?.shop&&!['frame','chassis','frame_chassis'].includes(data.shop.business_category);",
 "/* R2295 manual invoice for frame shops */\nconst frameShop=()=>typeof data!=='undefined'&&['frame','chassis','frame_chassis'].includes(data?.shop?.business_category);\nconst active=()=>typeof data!=='undefined'&&!!data?.shop&&!data?.staffMode;");
 s=one(s,"Object.entries(types).map(([v,l])=>","Object.entries(frameShop()?{sale:'فروش قاب و شاسی',service:'خدمات',other:'سایر'}:types).map(([v,l])=>");
 return s;
}
export function patchReceiptPicker(s){
 const old="!frameCategory(data?.shop)&&String(invoice.photographer_id)===f.person.value";
 const next="(!frameCategory(data?.shop)||invoice.manual_invoice===true)&&String(invoice.photographer_id)===f.person.value";
 if(s.includes(next))return s;
 return one(s,old,next);
}
export function patchPortal(s){
 if(s.includes('id="pb2295FrameInvoiceToolbar"'))return s;
 s=one(s,"portal:'rental',mobile","portal:'account',mobile");
 const finance=/<script id="pb2187EquipmentFinanceRuntime">([\s\S]*?)<\/script>/g;
 if([...s.matchAll(finance)].length!==1)throw Error('R2295 inline receipts runtime missing');
 s=s.replace(finance,(_,inner)=>'<script id="pb2187EquipmentFinanceRuntime">'+patchReceiptPicker(inner)+'</script>');
 s=one(s,"rentalResetState.challengeId=out.challengeId;","if(typeof out?.challengeId!=='string'||!out.challengeId)throw {error:'sms_send_failed'};rentalResetState.challengeId=out.challengeId;");
 s=one(s,"rentalResetState.resetToken=out.resetToken;","if(typeof out?.resetToken!=='string'||!out.resetToken)throw {error:'invalid_otp'};rentalResetState.resetToken=out.resetToken;");
 const a=s.indexOf('async function pb904r22SendInvite('),b=s.indexOf('async function pb2215AskResendDocuments(',a);
 if(a<0||b<=a)throw Error('R2295 sender boundary missing');
 let part=s.slice(a,b);
 part=one(part,"void Promise.resolve().then(()=>load({reloadExtra:false})).catch(()=>{});","void Promise.resolve().then(()=>refreshRentalBookingOverview()).catch(()=>{});");
 s=s.slice(0,a)+part+s.slice(b);
 s=s.replaceAll('photobridge-r2180-equipment-invoice.js?v=r2180&r2181&r2213','photobridge-r2180-equipment-invoice.js?v=r2180&r2181&r2213&r2295');
 const css=`html body.frameProductionShop.rentalAppReady #accounting #pb1442StoreBar [data-pb1442-mode="invoices"]:not([hidden]){display:flex!important;flex-direction:row!important;direction:rtl!important;justify-content:flex-start!important;align-items:center!important;gap:8px!important;flex-wrap:nowrap!important;width:100%!important}
html:root body.frameProductionShop.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb1442StoreBar [data-pb1442-mode="invoices"]>*{flex:0 0 auto!important;margin-inline:0!important;order:0!important}
html:root body.frameProductionShop.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb1442StoreBar [data-pb2180-invoice-picker],html:root body.frameProductionShop.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb1442StoreBar #pb855FinanceInvoicePhotographer{order:0!important}
html:root body.frameProductionShop.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb1442StoreBar #pb890InvoiceRange{order:1!important}
html body.frameProductionShop.rentalAppReady #accounting #pb1442StoreBar #pb855FinanceInvoiceCount{display:none!important}
html body.frameProductionShop.rentalAppReady #accounting #pb1442StoreBar #pb890InvoiceRange{display:flex!important;flex-direction:row!important;direction:rtl!important;justify-content:flex-start!important;width:auto!important;margin-inline:0!important;gap:6px!important}
html:root body.frameProductionShop.rentalAppReady.pb2180EquipmentFinance #app #accounting #pb1442StoreBar #pb2180ManualOpen{order:10!important;margin-inline-start:auto!important;margin-inline-end:0!important;background:#315efb!important;color:#fff!important;flex:0 0 auto!important}
`;
 const at=s.lastIndexOf('</body>');if(at<0)throw Error('R2295 outer body missing');
 return s.slice(0,at)+'<style id="pb2295FrameInvoiceToolbar">'+css+'</style>'+s.slice(at);
}
function write(file,s){const b=Buffer.from(s);fs.writeFileSync(file,b);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(b));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(b))}
export function run(){
 for(const [file,fn] of [['dist/api/server.js',patchServer],['dist/api/equipment-rental-book.html',patchBook],['dist/api/equipment-rental-portal.html',patchPortal],['dist/web/photobridge-r2180-equipment-invoice.js',patchInvoice],['dist/web/photobridge-r2186-equipment-finance.js',patchReceiptPicker]]){
  const next=fn(fs.readFileSync(file,'utf8'));write(file,next);if(file.endsWith('.js'))execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
 }
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2295] shared recovery, live invitations, aligned frame invoice toolbar');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)run();
