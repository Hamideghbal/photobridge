import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {installLogout,relevantDock,patchHtml} from './enable-r2130-mobile-photographer-responsiveness.mjs';
test('R2130 ignores content-only mutations and notices dock changes',()=>{
 const dock={isConnected:true},plain={nodeType:1,matches:()=>false,querySelector:()=>null},nav={nodeType:1,matches:()=>true};
 assert.equal(relevantDock([{addedNodes:[plain],removedNodes:[]}],dock),false);
 assert.equal(relevantDock([{addedNodes:[],removedNodes:[nav]}],dock),true);
 assert.equal(relevantDock([],{isConnected:false}),true);
});
test('R2130 logout uses captured fetch, is role-scoped and waits for confirmation',async()=>{
 let requests=[],finished=0,resolve;
 const w={fetch:(path,options)=>{requests.push([path,options]);return new Promise(r=>resolve=r)},matchMedia:()=>({matches:true}),navigator:{userAgent:'mobile'},location:{pathname:'/photographer/gallery',search:'',hash:''},URLSearchParams,AbortController,document:{documentElement:{classList:{add(){},remove(){}}}},sessionStorage:{getItem:()=>null},setTimeout,clearTimeout,alert:()=>assert.fail('unexpected alert'),pb2112FinishPhotographerLogout:()=>finished++};
 w.top=w;installLogout(w);w.fetch=()=>assert.fail('must use early transport');
 assert.equal(w.pb2130PhotographerLogout(),true);assert.equal(w.pb2130PhotographerLogout(),true);
 assert.equal(requests.length,1);assert.equal(requests[0][1].headers['x-photobridge-portal'],'photographer');assert.equal(finished,0);
 resolve({ok:true,json:async()=>({ok:true})});await new Promise(r=>setImmediate(r));assert.equal(finished,1);
 w.location.pathname='/admin';assert.equal(w.pb2130PhotographerLogout(),false);
});
test('R2130 final assets preserve authenticated loading shell and cache revision',()=>{
 const bundle=fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8');
 assert.match(bundle,/PB2130 authenticated mobile shell/);assert.match(bundle,/pb2130PendingDock/);assert.match(bundle,/pb2130PhotographerLogout/);
 const panel=fs.readFileSync('dist/web/photobridge-r1106-mobile-store-panel.js','utf8');assert.match(panel,/PB2130 scoped dock observer/);assert.match(panel,/resizeObserver\?\.disconnect/);
 const book=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');assert.match(book,/PB2130 inactive Store polling/);
 const html=fs.readFileSync('dist/web/index.html','utf8');assert.match(html,/pb2130LogoutTransport/);assert.match(html,/mobileResponse=r2130/);assert.equal(patchHtml(html),html);
});
