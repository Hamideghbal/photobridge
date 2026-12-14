import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchServer,patchBook,patchInvoice,patchPortal,patchReceiptPicker} from './enable-r2295-password-invite-frame-toolbar.mjs';
const read=p=>fs.readFileSync(p,'utf8');
test('the public reset route reaches the shared OTP sender for all legacy and current role names, without a session',async()=>{
 const source=read('dist/api/server.js'),a=source.indexOf('const requestPasswordReset = async '),b=source.indexOf('\n    };',a),c=source.indexOf("    if (req.method === 'POST' && url.pathname === '/api/auth/password-reset/request')"),d=source.indexOf('\n    }',c);
 assert(a>=0&&b>a&&c>b&&d>c);
 const handler=source.slice(a,b+7)+'\n'+source.slice(c,d+6);
 for(const portal of ['lab','photographer','rental','account','admin']){
  const queries=[],sent=[],resolved=[];
  let fail=false,limit=false,configured=true;
  const ctx=vm.createContext({
   req:{method:'POST'},res:{},url:{pathname:'/api/auth/password-reset/request'},
   bodyJson:async()=>({portal,mobile:'09120000000'}),normalizeMobile:s=>s,
   resolvedSMSSettings:async()=>({configured,provider:'test'}),
   requestIpHash:()=> 'ip-hash',crypto:{randomUUID:()=> 'challenge',randomInt:()=>123456},otpCodeHash:()=> 'hashed',
   resolvePasswordResetUser:async(p,m)=>{resolved.push([p,m]);return {id:'owner'}},
   pool:{connect:async()=>({query:async(sql,args)=>{queries.push({sql,args});return {rows:[{count:limit?3:0}]}},release(){}}),query:async(sql,args)=>{queries.push({sql,args});return {rows:[]}}},
   withWebOtpHint:s=>s,sendSms:async args=>{sent.push(args);if(fail)throw Error('sms_provider_rejected')},
   console:{error(){}},audit:async()=>{},sendJson:(_,status,data)=>({status,data})
  });
  const run=vm.runInContext('(async()=>{'+handler+'})',ctx);
  const out=await run(),expected=portal==='admin'?'admin':'account';
  assert.equal(out.status,200);assert.equal(out.data.challengeId,'challenge');
  assert.equal(sent.length,1);assert.equal(sent[0].purpose,'password_reset_otp');
  assert.equal(sent[0].mobile,'09120000000');
  assert.deepEqual(resolved[0],[expected,'09120000000']);
  assert.equal(queries.find(x=>x.sql.includes('INSERT INTO password_reset_challenges')).args[3],expected);
  assert(queries.some(x=>x.sql==='COMMIT'));
  fail=true;const rejected=await run();assert.equal(rejected.status,502);assert.equal(rejected.data.error,'sms_send_failed');
  assert(queries.some(x=>x.sql.includes("SET status='failed'")));
  fail=false;limit=true;const blocked=await run();assert.equal(blocked.status,429);assert.equal(sent.length,2);
  configured=false;assert.equal((await run()).status,503);assert.equal(sent.length,2);
 }
 assert.match(source,/if\(portal==='account'\)return await sharedResetIdentity\(db,mobile\)/);
 assert.match(source,/await setSharedPassword\(c,locked.user_id,nextPasswordHash,\{proof:true,mobile:locked.mobile\}\)/);
});
test('chooser updates invite status from server, skips hidden documents, does not repaint unchanged shops',async()=>{
 const s=read('dist/api/equipment-rental-book.html'),a=s.indexOf('let pb2295ChooserBusy=false;'),b=s.indexOf('setInterval(pb2295RefreshChooser',a);
 assert(a>=0&&b>a);
 const initial=[{id:'frame',connected:false,invite_pending:false}];let next=initial,paints=0,requests=0;
 const ctx=vm.createContext({shops:initial,storeDiscoveryScopedV904:false,document:{hidden:false,body:{classList:{contains:()=>true}}},window:{frameElement:null},$:()=>({style:{display:'block'}}),api:async()=>{requests++;return {shops:next,scoped:false}},sessionStorage:{setItem(){}},STORE_CHOOSER_CACHE_KEY:'cache',renderShops:()=>paints++,renderStoreChooserR96:()=>paints++});
 const refresh=vm.runInContext(s.slice(a,b)+';pb2295RefreshChooser',ctx);
 await refresh();assert.equal(paints,0);next=[{id:'frame',connected:false,invite_pending:true}];await refresh();assert.equal(paints,2);assert.equal(ctx.shops[0].invite_pending,true);assert.equal(ctx.shops[0].connected,false);
 await refresh();assert.equal(paints,2);ctx.document.hidden=true;await refresh();assert.equal(requests,3);
 assert.match(read('dist/api/server.js'),/invite_pending/);
 assert.match(read('dist/api/server.js'),/cooperationVersion/);
 assert.match(s,/R2293 approved cooperation \*\/if\(!target.connected\)/);
});
test('frame invoice toolbar uses existing manual-invoice path and groups controls on the right',()=>{
 const s=read('dist/api/equipment-rental-portal.html'),js=read('dist/web/photobridge-r2180-equipment-invoice.js'),server=read('dist/api/server.js');
 assert.match(s,/id="pb2295FrameInvoiceToolbar"/);
 assert.match(s,/pb2180ManualOpen\{order:10!important;margin-inline-start:auto!important/);
 assert.match(s,/pb890InvoiceRange\{order:1!important\}/);
 assert.match(js,/frameShop\(\)\?\{sale:'فروش قاب و شاسی'/);
 assert.match(js,/b\.onclick=openManual/);
 assert.match(server,/officeOnly:isProductionShop\(shop\)/);
 assert.match(s,/invoice\.manual_invoice===true/);
 assert.match(s,/portal:'account',mobile/);
 assert.equal(patchServer(server),server);
 assert.equal(patchBook(read('dist/api/equipment-rental-book.html')),read('dist/api/equipment-rental-book.html'));
 assert.equal(patchPortal(s),s);
 assert.equal(patchInvoice(js),js);
 const receipts=read('dist/web/photobridge-r2186-equipment-finance.js');
 assert.equal(patchReceiptPicker(receipts),receipts);
});
