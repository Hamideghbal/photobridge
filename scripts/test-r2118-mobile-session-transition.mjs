import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {roleForPath,selectedAccount,installStoreLogout,patchPicker,patchRental,patchServer} from './enable-r2118-mobile-session-transition.mjs';

test('R2118 verified account selection uses the selected role only',()=>{
 const accounts=[{portal:'photographer',name:'photo'},{portal:'rental',name:'store'},{portal:'lab',uncertain:true}];
 assert.equal(selectedAccount(accounts,'photographer'),accounts[0]);
 assert.equal(selectedAccount(accounts,'rental'),accounts[1]);
 assert.equal(selectedAccount(accounts,'lab'),null);
 assert.equal(selectedAccount(accounts,'admin'),null);
 assert.equal(roleForPath('/photographer/gallery'),'photographer');
 assert.equal(roleForPath('/equipment-rental/book'),'photographer');
 assert.equal(roleForPath('/rental'),'rental');
 assert.equal(roleForPath('/admin'),null);
});
test('R2118 final picker consumes the verified list without another session probe and retains the role only on same-role continuation',()=>{
 for(const file of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html']){
  const html=fs.readFileSync(file,'utf8');
  const s=html.match(/<script id="pb1493MobileSessionResume">([\s\S]*?)<\/script>/)[1];
  assert.match(s,/const valid=selectedAccount\(accounts,selected\)/);
  assert.match(s,/const verified=selectedAccount\(accounts,portal\)/);
  assert.match(s,/continuation=!query.has\('pb2092Launch'\)&&saved\?\.portal===currentPortal\(\)/);
  assert.match(s,/if\(!handoff&&!directPhotographer&&!continuation\)\{pending\(\)/);
  assert.match(s,/sessionStorage.removeItem\('pb2118-selected-role'\)/);
  assert.equal(patchPicker(s),s);new Function(s);
 }
});
function fixture(response,registration){
 const calls=[],removed=[];const w={location:{pathname:'/rental',search:''},navigator:{serviceWorker:{getRegistration:registration},clearAppBadge:async()=>{}},localStorage:{removeItem:x=>removed.push(x)},fetch:async(...a)=>{calls.push(a);return response}};
 w.top=w;return {w,calls,removed};
}
test('R2118 logout uses captured native transport even if later wrappers are stuck',async()=>{
 const f=fixture({ok:true,json:async()=>({ok:true})},()=>new Promise(()=>{}));
 installStoreLogout(f.w);
 f.w.fetch=()=>{throw Error('must not call later wrapper')};
 const ctrl=new AbortController();
 const result=await f.w.pb2118StoreLogoutRequest(ctrl.signal);
 assert.equal(result.ok,true);assert.equal(f.calls.length,1);
 const [url,opts]=f.calls[0];assert.equal(url,'/api/auth/logout');assert.equal(opts.headers['x-photobridge-portal'],'rental');assert.equal(opts.headers['x-photobridge-mobile-logout'],'1');assert.equal(opts.signal,ctrl.signal);
 assert.deepEqual(JSON.parse(opts.body),{endpoint:''});
});
test('R2118 never reports successful logout before server confirmation',async()=>{
 const f=fixture({ok:false,json:async()=>({ok:false})},async()=>null);
 installStoreLogout(f.w);await assert.rejects(()=>f.w.pb2118StoreLogoutRequest(),/logout_not_confirmed/);assert.equal(f.removed.length,0);
 const p=fixture({ok:true,json:async()=>({ok:true})},async()=>null);p.w.location.search='?pbAdminShop=123';installStoreLogout(p.w);assert.equal(p.w.pb2118StoreLogoutRequest,undefined);
});
test('R2118 final server and portal retain scoped revocation and confirmed landing',()=>{
 const server=fs.readFileSync('dist/api/server.js','utf8'),portal=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8');
 assert.match(server,/PB2118 optional device notification cleanup/);
 assert.match(server,/recipient_user_id IN \(SELECT user_id FROM sessions WHERE token_hash=\$2\)/);
 assert.match(portal,/await window\.pb2118StoreLogoutRequest\(controller.signal\)/);
 assert.ok(portal.indexOf('id="pb2118StoreLogoutTransport"')<portal.indexOf('id="pb1493MobileSessionResume"'));
 assert.equal(patchServer(server),server);assert.equal(patchRental(portal),portal);
});
