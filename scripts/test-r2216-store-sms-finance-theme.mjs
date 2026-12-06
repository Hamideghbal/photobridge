import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchPortal,patchServer,insertGatewayFailureHistory} from './enable-r2216-store-sms-finance-theme.mjs';
const read=p=>fs.readFileSync(p,'utf8');
test('R2216 final portal and Windows snapshot have a single viewport finance wash and slate table headers',()=>{
 const portal=read('dist/api/equipment-rental-portal.html'),server=read('dist/api/server.js');
 assert.equal(patchPortal(portal),portal);assert.equal(patchServer(server),server);
 assert.equal(read('dist/web/desktop-ui/equipment-rental-portal.html'),portal);
 const css=portal.match(/<style id="pb2216FinanceTheme">([\s\S]*?)<\/style>/)[1];
 assert.match(css,/background-attachment:fixed!important/);
 assert.match(css,/#app>\.panel#accounting\.active,[\s\S]*?background:transparent!important/);
 assert.match(css,/--pb2216-table-head:#dce4ec/);
 assert.match(css,/pb2213InvoiceHead/);assert.match(css,/pb2186ReceiptTable thead th/);assert.match(css,/pb1442Overview>h2/);
});
test('R2216 confirmed gateway response is independent of list refresh and real error remains visible',async()=>{
 const p=read('dist/api/equipment-rental-portal.html'),start=p.indexOf('function pb2216InviteError('),end=p.indexOf('async function pb2215AskResendDocuments(',start);
 assert(start>=0&&end>start);
 let response={ok:true,sms:{sent:true}},failure=null,requests=[],statuses=[],refreshes=0;
 const ctx=vm.createContext({data:{shop:{id:'s'}},normalizeDigits:String,message(){},api:async(url,opt)=>{requests.push(JSON.parse(opt.body));if(failure)throw failure;return response},load:async()=>{refreshes++;throw Error('refresh_failed')},money:String,document:{getElementById:()=>null}});
 vm.runInContext(p.slice(start,end),ctx);
 const fields={nationalId:true,birthCertificateNo:false,businessLicenseNo:false,businessLicenseImage:false},opts={requiredFields:fields,resend:true,onStatus:(state,text)=>statuses.push({state,text})};
 assert.equal(await ctx.pb904r22SendInvite('+989121234567','test',0,opts),true);
 assert.equal(requests[0].mobile,'09121234567');assert.deepEqual(requests[0].requiredFields,fields);assert.equal(requests[0].resend,true);
 await Promise.resolve();assert.equal(refreshes,1);assert.equal(statuses.at(-1).state,'success');
 failure={status:503,error:'sms_not_configured'};
 assert.equal(await ctx.pb904r22SendInvite('09121234567','test',0,opts),false);
 assert.equal(statuses.at(-1).state,'error');assert.match(statuses.at(-1).text,/تنظیم نشده/);
 failure=null;response={ok:true};
 assert.equal(await ctx.pb904r22SendInvite('09121234567','test',0,opts),false);assert.equal(statuses.at(-1).state,'error');
 response={ok:true,inviteCreated:true,url:'https://test/invite',sms:{sent:false,error:'sms_not_configured'}};
 assert.equal(await ctx.pb904r22SendInvite('09121234567','test',0,opts),false);assert.equal(statuses.at(-1).state,'error');assert.match(statuses.at(-1).text,/دعوتنامه ساخته شد، اما پیامک ارسال نشد/);assert.match(statuses.at(-1).text,/تنظیم نشده/);
 assert.equal(requests.length,4);assert.equal(refreshes,1);
});
test('R2216 API requires explicit resend fields, preserves prior debt, reports provider failure, and does not undo confirmed success on history read failure',async()=>{
 const s=read('dist/api/server.js'),a=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/rental/photographer-invites/send-sms')"),b=s.indexOf('\n    // Store-origin photographers',a);
 assert(a>=0&&b>a);const inv={id:'i',code:'PB-TEST',metadata:{previousDebt:900}};
 let body={},sent=0,updates=[],providerError=null,category='';
 const ctx=vm.createContext({
  equipmentRentalCurrentShop:async()=>({id:'s',name:'store',business_category:category}),equipmentRentalShopSubscriptionActive:()=>true,bodyJson:async()=>body,normalizeMobile:String,equipmentRentalMoney:v=>Number(v||0),
  equipmentRentalNormalizeRequiredFields:v=>({...v}),equipmentRentalMembershipRequiredFields:()=>({}),equipmentRentalSmsAutoAllowed:async()=>true,
  pool:{query:async(sql,args)=>{if(sql.includes('UPDATE photographer_invites')){updates.push(JSON.parse(args[1]));return {rows:[]}}return {rows:[inv]}}},
  equipmentRentalEnsurePhotographerPreRegistration:async()=>({preRegistered:true}),photographerInviteMobileBinding:()=> 'binding',PUBLIC_APP_URL:'https://test',sendSms:async()=>{sent++;if(providerError)throw Error(providerError);return {reference:'mock-accepted'}},
  photographerInviteByCode:async()=>{throw Error('history unavailable')},photographerInvitePublicView:x=>({id:x.id}),sendJson:(_r,status,value)=>({status,value})
 });
 const route=vm.runInContext('(async(req,res,url,a)=>{'+s.slice(a,b)+'})',ctx);
 const run=async fields=>{body={mobile:'09121234567',name:'test',previousDebt:0,resend:true,requiredFields:fields};return route({method:'POST'},{},new URL('https://test/api/rental/photographer-invites/send-sms'),{userId:'actor'})};
 assert.equal((await run(null)).status,400);assert.equal(sent,0);
 const fields={nationalId:false,birthCertificateNo:false,businessLicenseNo:true,businessLicenseImage:false};
 const ok=await run(fields);assert.equal(ok.status,200);assert.equal(ok.value.sms.sent,true);assert.equal(ok.value.sms.reference,'mock-accepted');assert.equal(updates[0].previousDebt,900);assert.equal(updates[0].requiredFields.businessLicenseNo,true);
 providerError='sms_not_configured';const fail=await run(fields);assert.equal(fail.status,503);assert.equal(fail.value.error,providerError);assert.equal(updates.at(-1).lastSmsStatus,'failed');assert.equal(sent,2);
 category='equipment_rental';const partial=await run(fields);
 if(partial.status===200){assert.equal(partial.value.inviteCreated,true);assert.equal(partial.value.sms.sent,false);assert.equal(partial.value.sms.error,providerError)}else{assert.equal(partial.status,503);assert.equal(partial.value.error,providerError)}
 assert.equal(updates.at(-1).lastSmsStatus,'failed');assert.equal(sent,3);
});

test('R2218 selects the outer provider catch even when the equipment fallback contains a nested promise catch',()=>{
 const s=read('dist/api/server.js'),a=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/rental/photographer-invites/send-sms')"),b=s.indexOf('\n    // Store-origin photographers',a);
 const route=s.slice(a,b);
 assert(a>=0&&b>a);assert.match(route,/R2217 provider failure history/);
 const raw=route.replace(/ \/\* R2217 provider failure history \*\/ await pool\.query\([\s\S]*?\.catch\(\(\)=>\{\}\); /,'');
 assert.doesNotMatch(raw,/R2217 provider failure history/);
 const start=raw.indexOf('return sendJson(res,200,{ok:true,preRegistered:',raw.indexOf('const out=await sendSms('));
 assert(start>=0);
 const outer=[...raw.slice(start).matchAll(/\}\s*catch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)\s*\{/g)];
 assert.equal(outer.length,1);
 const pos=start+outer[0].index;
 const changed=raw.slice(0,pos)+'} catch ('+outer[0][1]+') {\n /* preceding build formatting */ '+raw.slice(pos+outer[0][0].length);
 const out=insertGatewayFailureHistory(changed);
 assert.match(out,/R2217 provider failure history/);assert.match(out,/preceding build formatting/);
 assert.equal(insertGatewayFailureHistory(out),out);
 const removed=out.replace(/ \/\* R2217 provider failure history \*\/ await pool\.query\([\s\S]*?\.catch\(\(\)=>\{\}\); /,'');
 assert.equal(removed,changed,'existing error handling must be preserved verbatim');
 new Function('return async function(req,res,url,a){'+out+'\n}');
 const fixture="const out=await sendSms({mobile});return sendJson(res,200,{ok:true,preRegistered:true}); } catch (e) { const code=String(e?.message||'sms_send_failed');const full=await photographerInviteByCode(inv.code).catch(()=>null);return sendJson(res,200,{ok:true,inviteCreated:true,sms:{sent:false,error:code}}); }";
 const result=insertGatewayFailureHistory(fixture);
 assert.match(result,/\} catch \(e\) \{ \/\* R2217 provider failure history/);
 assert(result.includes('photographerInviteByCode(inv.code).catch(()=>null)'));
 assert.equal(insertGatewayFailureHistory(result),result);
});

test('R2219 private store invite authorization is restricted to the authenticated platform administrator and selected shop',async()=>{
 const s=read('dist/api/server.js'),a=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/rental/photographer-invites/send-sms')"),b=s.indexOf('\n    // Store-origin photographers',a);
 const route=s.slice(a,b);
 assert(a>=0&&b>a);assert.match(route,/const privateAdminInvite =/);
 const authEnd=route.indexOf('const b = await bodyJson(req)');
 assert(authEnd>0);
 const check=new Function('req','res','url','a','equipmentRentalCurrentShop','equipmentRentalShopSubscriptionActive','rentalShopActionBlocked','sendJson','return (async()=>{'+route.slice(0,authEnd)+'return {status:204};}})()');
 const actor={platformRole:'platform_admin',rentalAdminOwnerBypass:true,rentalRole:'shop_admin',rentalShopId:'store'};
 const shop={id:'store',private_admin_only:true,active:false,suspended:false,active_from:null,active_until:null};
 const call=(who=actor,selected=shop,valid=false)=>check({method:'POST'},null,{pathname:'/api/rental/photographer-invites/send-sms'},who,async()=>selected,()=>valid,()=>({error:'rental_shop_inactive'}),(_r,status,value)=>({status,value}));
 assert.equal((await call()).status,204);
 assert.equal((await call({...actor,platformRole:'user'})).status,409);
 assert.equal((await call({...actor,adminStorePreview:true})).status,409);
 assert.equal((await call({...actor,rentalAdminOwnerBypass:false})).status,409);
 assert.equal((await call({...actor,rentalShopId:'other'})).status,409);
 assert.equal((await call({...actor,rentalRole:'handover_staff'})).status,409);
 assert.equal((await call(actor,{...shop,private_admin_only:false})).status,409);
 assert.equal((await call(actor,{...shop,suspended:true})).status,409);
 assert.equal((await call(actor,{...shop,deleted_at:'2026-01-01'})).status,409);
 assert.equal((await call(actor,{...shop,active_until:'2000-01-01'})).status,409);
 assert.equal((await call(actor,{...shop,active_from:'2999-01-01'})).status,409);
 assert.equal((await call(actor,{...shop,active_until:'invalid'})).status,409);
 assert.equal((await call(actor,null)).status,401);
 assert.equal((await call({platformRole:'user'},{id:'store',active:true,private_admin_only:false},true)).status,204);
});
