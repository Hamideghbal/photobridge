import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {goPhotographerLanding,patchTabs,patchPicker} from './enable-r2117-photographer-single-entry.mjs';
const tab=fs.readFileSync('dist/web/photobridge-r1099-photographer-tabs.js','utf8');
const destination='/photographer/orders?workspace=print';
test('mobile connected photographer uses one-use handoff rather than naked reload',()=>{
 const calls=[];const w={matchMedia:()=>({matches:true}),document:{documentElement:{classList:{contains:()=>false}}},location:{replace:x=>calls.push(['raw',x])},pb2092AccountNavigate:x=>(calls.push(['ticket',x]),true)};w.top=w;
 assert.equal(goPhotographerLanding(w,destination),true);
 assert.deepEqual(calls,[['ticket',destination]]);
 calls.length=0;w.pb2092AccountNavigate=()=>false;assert.equal(goPhotographerLanding(w,destination),false);assert.deepEqual(calls,[]);
 w.document.documentElement.classList.contains=()=>true;w.pb2092AccountNavigate=()=>{throw Error('must wait')};assert.equal(goPhotographerLanding(w,destination),false);assert.deepEqual(calls,[]);
 w.matchMedia=()=>({matches:false});assert.equal(goPhotographerLanding(w,destination),true);assert.deepEqual(calls,[['raw',destination]]);
});
test('Print-first landing waits for the account choice and records completion only after handoff',()=>{
 assert.match(tab,/if\(!photographer\(\)\|\|inFlight\|\|document\.documentElement\.classList\.contains\('pb2087AccountPending'\)\)return/);
 assert.match(tab,/if\(document\.documentElement\.classList\.contains\('pb2087AccountPending'\)\)\{loadedPath=null;return\}/);
 assert.match(tab,/if\(!seen&&\(!mobileOwner\|\|location\.pathname!=='\/photographer'\)\)/);
 assert.match(tab,/if\(goPhotographerLanding\(window,'\/photographer\/orders\?workspace=print'\)\)\{try\{sessionStorage\.setItem\('pb1976PrintLanding','1'\)/);
 assert.match(tab,/pb2087-account-ready/);
 assert.equal(patchTabs(tab),tab);
});
test('both initial confirmed account selection and password login discard stale context',()=>{
 for(const file of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html']){
  const s=fs.readFileSync(file,'utf8').match(/<script id="pb1493MobileSessionResume">([\s\S]*?)<\/script>/)[1];
  assert.match(s,/PB2117 fresh entry context/);
  assert.match(s,/if\(portal==='photographer'\)delete window\.__PB1836EntryRequest/);
  assert.match(s,/if\(result\?\.ok&&result\?\.me\?\.user\?\.labRole==='customer'\)\{\s*authorized=true;needsResume=false;wasHidden=false;blurred=false;loginIntent=false;\s*delete window\.__PB1836EntryRequest/);
  assert.equal(patchPicker(s),s);
 }
});
