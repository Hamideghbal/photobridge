import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {expiryDate,storeNotice,flushStoreNotices} from '../dist/api/store-subscription-notices.js';
const read=f=>fs.readFileSync(f,'utf8'),day=86400000,now=Date.parse('2026-12-05T12:00:00Z');
test('R2198 strict expiry and lab-equivalent 3,2,1 day and expired reminders',()=>{
 for(const bad of ['2026-02-30','2026-13-01','2026-1-01',''])assert.equal(expiryDate(bad),null);
 assert.equal(expiryDate('2028-02-29'),'2028-02-29');
 const shop={active:true,active_until:new Date(now+3*day)};
 for(let i=0;i<4;i++)assert.equal(storeNotice(shop,now+i*day).days,3-i);
 assert.equal(storeNotice({...shop,suspended:true},now),null);assert.equal(storeNotice({...shop,active_until:null},now),null);
});
test('R2198 same expiry bucket is not sent twice, changed expiry cancels stale SMS',async()=>{
 const state=new Map(),sent=[],shop={id:'shop',active:true,name:'Test',manager_mobile:'09123456789',active_until:new Date(now+2*day)};let changed=false;
 const db={release(){},async query(sql,args=[]){if(sql.startsWith('SELECT *'))return {rows:[changed&&sql.includes('FOR UPDATE')?{...shop,active_until:new Date(now+30*day)}:shop]};if(sql.startsWith('INSERT INTO')){if(state.has(args[0]))return {rowCount:0};state.set(args[0],{status:'dispatching'});return {rowCount:1}}if(sql.startsWith('UPDATE platform_settings'))state.set(args[0],JSON.parse(args[1]));return {rows:[]}}};
 const deps={pool:{query:async()=>({rows:[shop]}),connect:async()=>db},sendSms:async s=>{sent.push(s);return {reference:'x'}},normalizeMobile:x=>x,publicUrl:'https://photobridge.ir',now:()=>now};
 await flushStoreNotices(deps);await flushStoreNotices(deps);assert.equal(sent.length,1);assert.equal(sent[0].metadata.days,2);assert.equal(sent[0].chargeRentalShopId,undefined);
 state.clear();changed=true;await flushStoreNotices(deps);assert.equal(sent.length,1);assert.equal([...state.values()][0].status,'cancelled');
});
test('R2198 final source uses admin-only date, fresh installer readback and matching UI',()=>{
 const s=read('dist/api/server.js'),a=read('dist/web/photobridge-v904r19-admin-stores.js'),i=read('dist/web/photobridge-store-desktop-install-r60.js'),u=read('dist/web/photobridge-admin-desktop-release-v62.js');
 assert(s.includes("($1::date+1)::timestamp AT TIME ZONE 'Asia/Tehran'"));assert(s.includes('expiry_shortening_requires_confirmation'));assert(s.includes('startStoreNotices({pool,sendSms,normalizeMobile,publicUrl:PUBLIC_APP_URL})'));
 assert(a.includes('/grant-until'));assert(i.includes('/api/rental/desktop-release'));assert(!i.includes('1.0.3-x64.zip'));assert(u.includes('release_readback_failed'));
 assert(read('dist/api/equipment-rental-portal.html').includes('pb2198StoreExpiryRuntime'));assert.equal(read('dist/api/equipment-rental-portal.html'),read('dist/web/desktop-ui/equipment-rental-portal.html'));
});

test('R2199 retains first-party ZIP only as no-managed-release fallback',()=>{
 const s=read('dist/api/server.js'),a=s.indexOf("if(req.method==='GET'&&url.pathname==='/api/rental/desktop-release')"),b=s.indexOf("if(req.method==='GET'&&url.pathname==='/api/rental/desktop-ui-manifest')",a);
 const route=s.slice(a,b);
 assert(route.includes("PhotoBridge-Store-R1089-Setup-1.0.3-x64.zip"));
 assert(route.includes("version:localAvailable?'1.0.3':externalVersion"));
 assert(route.indexOf("if(managed?.objectKey)")<route.indexOf("const file="));
 assert(route.includes('release_download_unavailable'));
});

test('Store manual release exposes existing verified publisher manifest without enabling auto install',()=>{
 const s=read('dist/api/server.js'),a=s.indexOf("if(req.method==='GET'&&url.pathname==='/api/rental/desktop-release')"),b=s.indexOf("if(req.method==='GET'&&url.pathname==='/api/rental/desktop-ui-manifest')",a),route=s.slice(a,b);
 assert(a>=0&&b>a);assert(route.includes('if(!shop)return sendJson(res,401'));assert(route.includes('verifiedManifest:managed.verifiedManifest||null'));assert(!route.includes('autoUpdate:'));assert(route.includes("source:'admin-upload'"));
});
