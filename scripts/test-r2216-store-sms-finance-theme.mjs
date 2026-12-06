import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchPortal,patchServer} from './enable-r2216-store-sms-finance-theme.mjs';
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
 assert.equal(requests.length,3);assert.equal(refreshes,1);
});
test('R2216 API requires explicit resend fields, preserves prior debt, reports provider failure, and does not undo confirmed success on history read failure',async()=>{
 const s=read('dist/api/server.js'),a=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/rental/photographer-invites/send-sms')"),b=s.indexOf('\n    // Store-origin photographers',a);
 assert(a>=0&&b>a);const inv={id:'i',code:'PB-TEST',metadata:{previousDebt:900}};
 let body={},sent=0,updates=[],providerError=null;
 const ctx=vm.createContext({
  equipmentRentalCurrentShop:async()=>({id:'s',name:'store'}),equipmentRentalShopSubscriptionActive:()=>true,bodyJson:async()=>body,normalizeMobile:String,equipmentRentalMoney:v=>Number(v||0),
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
});

test('R2217 late build patch accepts extended provider error mapping without changing it',()=>{
 const s=read('dist/api/server.js'),a=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/rental/photographer-invites/send-sms')"),b=s.indexOf('\n    // Store-origin photographers',a);
 const route=s.slice(a,b);
 assert(a>=0&&b>a);assert.match(route,/R2217 provider failure history/);
 // Reconstruct the unpatched route from the compiled one, retaining any
 // status mapping introduced by the preceding build stages.
 const raw=route.replace(/\/\* R2217 provider failure history \*\/ await pool\.query\([\s\S]*?\.catch\(\(\)=>\{\}\); /,'')
 .replace(/        \/\* R2216 explicit resend \*\/[\s\S]*?        let requiredFields=/,'        let requiredFields=')
 .replace(/\n        const invitePreviousDebt=resend\?equipmentRentalMoney\(inv\?\.metadata\?\.previousDebt\):previousDebt;/,'')
 .replace('JSON.stringify({ previousDebt:invitePreviousDebt, targetName:resolvedInviteName,','JSON.stringify({ previousDebt, targetName:resolvedInviteName,')
 .replace('            // A successful gateway submission must remain successful even if the history lookup fails.\n            const full=await photographerInviteByCode(inv.code).catch(()=>null)||inv;','            const full=await photographerInviteByCode(inv.code);');
 const tail=raw.lastIndexOf('catch');
 assert(tail>=0);
 const changed=raw.slice(0,tail)+raw.slice(tail).replace(/catch\s*\(\s*e\s*\)\s*\{/,'catch (e) {\n /* preceding build formatting */ ');
 const out=patchServer(changed+'\n    // Store-origin photographers');
 assert.match(out,/R2217 provider failure history/);assert.match(out,/preceding build formatting/);
 assert.equal(patchServer(out),out);
 new Function('return async function(req,res,url,a){'+out+'\n}');
});
