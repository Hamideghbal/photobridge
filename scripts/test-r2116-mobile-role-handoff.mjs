import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {patchPicker,patchTabs,patchVisibility,patchSettings} from './enable-r2116-mobile-role-handoff.mjs';
import {testAccountVisibleSql} from '../dist/api/test-account-visibility.js';
import {handlePhotographerTabSettings} from '../dist/api/photographer-tab-settings.js';
const read=p=>fs.readFileSync(p,'utf8');
const pickers=['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html'].map(p=>read(p).match(/<script id="pb1493MobileSessionResume">([\s\S]*?)<\/script>/)[1]);
test('all role documents accept each others one-use 60s ticket and reject wrong path and expired tickets',()=>{
 for(const source of pickers){
  assert.equal(patchPicker(source),source);
  const a=source.indexOf("try{const saved=JSON.parse(sessionStorage.getItem(TICKET)"),b=source.indexOf("if(query.has('pb2087AccountEntry'))",a);
  const run=new Function('sessionStorage','TICKET','query','normalize','location','let handoff=false,loginIntent=false;'+source.slice(a,b)+'return {handoff,loginIntent}');
  for(const path of ['/rental','/lab','/photographer/login']){
   const ticket={path,until:Date.now()+59000,login:true};
   const check=(saved,pathname=path)=>run({getItem:()=>JSON.stringify(saved),removeItem:()=>{}},'ticket',new URLSearchParams('pb2087AccountEntry=1'),p=>p,{pathname});
   assert.deepEqual(check(ticket),{handoff:true,loginIntent:true});
   assert.equal(check({...ticket,until:Date.now()-1}).handoff,false);
   assert.equal(check(ticket,'/different').handoff,false);
   assert.equal(check({...ticket,until:Date.now()+90000}).handoff,false);
  }
  assert.match(source,/until:Date\.now\(\)\+60000,login/);
 }
});
test('explicit new role goes to its own login on first tap, existing role still probes',()=>{
 for(const source of pickers){
  const a=source.indexOf('/* PB2116 common role handoff */'),b=source.indexOf('let verified=await validSession(portal);',a);
  assert.ok(a>=0&&b>a);
  const run=new Function('portal','accounts','routes','move','let needsResume=true,wasHidden=true,blurred=true,moving=false;'+source.slice(a,b)+'return "probe"');
  const routes={rental:'/rental',lab:'/lab',photographer:'/photographer'};
  for(const role of Object.keys(routes)){
   const calls=[];const move=(path,login)=>{calls.push([path,login]);return true};
   assert.equal(run(role,[],routes,move),undefined);
   assert.deepEqual(calls,[[role==='photographer'?'/photographer/login':routes[role],true]]);
   calls.length=0;assert.equal(run(role,[{portal:role}],routes,move),'probe');assert.equal(calls.length,0);
  }
 }
});
test('admin visibility fast path retains ordinary test institution and invite rules',()=>{
 for(const kind of ['shop','lab']){
  const sql=testAccountVisibleSql(kind,'s','$1');
  assert.match(sql,/^\(CASE WHEN EXISTS/);assert.match(sql,/THEN true ELSE \(NOT EXISTS/);
  assert.match(sql,/photographer_invite_redemptions/);assert.match(sql,/admin\.active=true/);
  assert.match(sql,/END\)$/);let level=0;for(const c of sql){if(c==='(')level++;if(c===')')level--;assert.ok(level>=0)}assert.equal(level,0);
 }
 assert.throws(()=>testAccountVisibleSql('shop','s','invalid'));
});
test('navigation flags and membership requests are parallel and admin features stay enabled',async()=>{
 let pending=[];let result;
 const pool={query:()=>new Promise(resolve=>pending.push(resolve))};
 const promise=handlePhotographerTabSettings({req:{method:'GET',headers:{'x-photobridge-portal':'photographer'}},res:{setHeader(){}},url:{pathname:'/api/photographer/navigation-tabs'},a:{userId:'u',platformRole:'platform_admin'},pool,sendJson:(_r,_status,data)=>{result=data}});
 assert.equal(pending.length,2);
 pending[0]({rows:[{value:{ai:false,album:false,instagram:false,customers:false,calendar:false}}]});pending[1]({rowCount:1});
 await promise;
 assert.equal(result.adminBypass,true);assert.equal(result.tabs.ai,true);assert.equal(result.tabs.album,true);assert.equal(result.tabs.instagram,true);assert.equal(result.tabs.customers,false);assert.equal(result.connectedLab,true);
});
test('final navigation and SQL transformations are idempotent',()=>{
 for(const [p,f] of [['dist/web/photobridge-r1099-photographer-tabs.js',patchTabs],['dist/api/test-account-visibility.js',patchVisibility],['dist/api/photographer-tab-settings.js',patchSettings]])assert.equal(f(read(p)),read(p));
});
