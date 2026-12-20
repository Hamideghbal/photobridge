import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {activitySignal,recordAppActivity,handlePhotographerAppActivity,adminActivityQuery} from '../dist/api/photographer-app-activity.js';
import {patchServer,patchIndex} from './enable-r2357-app-activity.mjs';
const mobile='Mozilla/5.0 (Linux; Android 13; Pixel) AppleWebKit/537.36';
const desktop='Mozilla/5.0 (Windows NT 10.0; Win64; x64) PhotoBridgePhotographerDesktop/1.0.28';
test('OS browser alone does not count as usage; app signals only',()=>{
 assert.equal(activitySignal({platform:'android',event:'used'},mobile),null);
 assert.deepEqual(activitySignal({platform:'android',event:'used',nativeBridge:true},mobile),{platform:'android',event:'used',version:null});
 assert.equal(activitySignal({platform:'windows',event:'used'},'Mozilla/5.0 (Windows NT 10.0)'),null);
 assert.deepEqual(activitySignal({platform:'windows',event:'used'},desktop),{platform:'windows',event:'used',version:'1.0.28'});
 assert.equal(activitySignal({platform:'android',event:'used',nativeBridge:true},desktop),null);
 assert.equal(activitySignal({platform:'android',event:'download_requested'},desktop),null);
 assert.equal(activitySignal({platform:'other',event:'used'},desktop),null);
});
test('click on download is a request, never installation/usage',()=>{
 for(const [platform,ua] of [['windows',desktop],['android',mobile]])assert.deepEqual(activitySignal({platform,event:'download_requested'},ua),{platform,event:'download_requested',version:null});
});
test('authenticated photographer only; user ID from session; no impersonation',async()=>{
 const writes=[];
 const base={req:{method:'POST',headers:{'user-agent':desktop}},res:{},url:{pathname:'/api/customer/app-activity'},portal:'photographer',a:{userId:'own',labRole:'customer'},impersonating:false,pool:{query:async(...args)=>{writes.push(args);return {rows:[]}}},bodyJson:async()=>({event:'used',platform:'windows',userId:'someone-else'}),requireRole:(a,r)=>a?.platformRole===r};
 for(const options of [{a:null},{portal:'lab'},{a:{userId:'own',labRole:'lab_admin'}},{impersonating:true}]){
  let status;assert(await handlePhotographerAppActivity({...base,...options,sendJson:(r,s)=>status=s}));assert.equal(status,403);
 }
 assert.equal(writes.length,0);
 let status;assert(await handlePhotographerAppActivity({...base,sendJson:(r,s)=>status=s}));
 assert.equal(status,200);assert.deepEqual(writes[0][1],['own','windows',true,'1.0.28']);
 assert.match(writes[0][0],/ON CONFLICT \(user_id, platform\)/);
 assert.match(writes[0][0],/u\.account_deleted_at IS NULL/);
});
test('malformed telemetry and storage failure do not report success',async()=>{
 let status;
 const args={req:{method:'POST',headers:{'user-agent':mobile}},url:{pathname:'/api/customer/app-activity'},a:{userId:'u',labRole:'customer'},portal:'photographer',pool:{query:async()=>{throw Error('db')}},sendJson:(r,s)=>status=s};
 await handlePhotographerAppActivity({...args,bodyJson:async()=>{throw Error('bad')}});
 assert.equal(status,400);
 await handlePhotographerAppActivity({...args,bodyJson:async()=>({platform:'android',event:'used',nativeBridge:true})});
 assert.equal(status,503);
});
test('admin report read-only, scope checked and zero-history accounts included',async()=>{
 let status,body,calls=0;
 const base={req:{method:'GET',headers:{}},url:{pathname:'/api/admin/photographer-app-activity'},portal:'admin',requireRole:(a,r)=>a?.platformRole===r,pool:{query:async sql=>{calls++;assert.equal(sql,adminActivityQuery);return {rows:[{id:'p',android:{},windows:{}}]}}},sendJson:(r,s,b)=>{status=s;body=b}};
 for(const opts of [{a:null},{a:{platformRole:'user'}},{portal:'photographer',a:{platformRole:'platform_admin'}},{impersonating:true,a:{platformRole:'platform_admin'}}]){
  await handlePhotographerAppActivity({...base,...opts});assert.equal(status,403);
 }
 assert.equal(calls,0);
 await handlePhotographerAppActivity({...base,a:{platformRole:'platform_admin'}});
 assert.equal(status,200);assert.equal(body.photographers[0].id,'p');
 assert.match(adminActivityQuery,/LEFT JOIN photographer_app_activity an/);
 assert.match(adminActivityQuery,/LEFT JOIN photographer_app_activity wi/);
 assert.match(adminActivityQuery,/WHERE u.account_deleted_at IS NULL/);
});
test('upsert download request leaves usage date empty, throttles repeated writes',async()=>{
 let sql,params;await recordAppActivity({query:async(s,p)=>{sql=s;params=p}},'u',{platform:'android',event:'download_requested',version:null});
 assert.deepEqual(params,['u','android',false,null]);assert.match(sql,/CASE WHEN \$3::boolean THEN now\(\) END/);
 assert.match(sql,/interval '15 minutes'/);assert.match(sql,/first_used_at=coalesce\(photographer_app_activity.first_used_at, EXCLUDED.first_used_at\)/);
});
test('release hooks are unique, idempotent and precede native shell generation',()=>{
 const server='    // Independent owner-scoped CRM endpoints; legacy lab/photographer flows unchanged.';
 const index='<head></head>';
 assert.equal(patchServer(patchServer(server)),patchServer(server));assert.equal(patchIndex(patchIndex(index)),patchIndex(index));
 assert.match(patchServer(server),/impersonating:isAdminImpersonationRequest\(req\)/);
 assert.throws(()=>patchServer('missing'));
 const build=fs.readFileSync('scripts/liara-fast-build.mjs','utf8');
 assert.ok(build.indexOf('enable-r2357-app-activity.mjs')<build.lastIndexOf('enable-r2344-photographer-shell.mjs'));
 const migration=fs.readFileSync('migrations/2357_photographer_app_activity.sql','utf8');
 assert.match(migration,/PRIMARY KEY \(user_id, platform\)/);assert.match(migration,/REFERENCES users\(id\) ON DELETE CASCADE/);
});
const client=fs.readFileSync('dist/web/photobridge-r2357-app-activity.js','utf8');
function clientFixture(ua,extra={},path='/photographer'){
 const calls=[],events={};const w={...extra};w.top=w;w.addEventListener=(key,fn)=>{(events[key]??=[]).push(fn)};
 const d={hidden:false,readyState:'complete',body:null,addEventListener(){}};
 const context={window:w,document:d,navigator:{userAgent:ua,onLine:true},location:{pathname:path,origin:'https://photobridge.ir',href:'https://photobridge.ir'+path},sessionStorage:{},URL,Intl,setInterval(){},setTimeout(){},fetch:async(url,init)=>{calls.push({url,body:JSON.parse(init.body)});return {ok:true}}};
 vm.runInNewContext(client,context);
 return {calls,events,context};
}
test('real native clients report their platform; ordinary mobile does not',()=>{
 const a=clientFixture(mobile,{PBAndroidTransfer:{}}),b=clientFixture(desktop),c=clientFixture(mobile),d=clientFixture(mobile,{PBAndroidTransfer:{}},'/lab');
 assert.equal(a.calls[0].body.platform,'android');assert.equal(a.calls[0].body.nativeBridge,true);
 assert.equal(b.calls[0].body.platform,'windows');assert.equal(c.calls.length,0);assert.equal(d.calls.length,0);
});
test('actual installer link click separated from native use; skips admin impersonation',()=>{
 const f=clientFixture('Mozilla/5.0 (Windows NT 10.0)');
 const event={isTrusted:true,target:{closest:()=>({href:'https://photobridge.ir/api/public/photographer-legacy-ia32/download'})}};
 f.events.click[0](event);assert.equal(f.calls[0].body.event,'download_requested');
 f.context.sessionStorage.photobridge_admin_impersonation='yes';f.events.click[0](event);assert.equal(f.calls.length,1);
});
