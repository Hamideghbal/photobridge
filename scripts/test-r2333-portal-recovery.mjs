import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchNav} from './enable-r2332-portal-recovery.mjs';
test('R2333 accepts combined Store navigation and preserves all other tabs',()=>{
 for(const old of [
  "function navigate(key){if(key==='store'){open(key);return;} open(key);}",
  "function navigate(key){if(['store','gallery','print','crm'].includes(key)){open(key);return;} open(key);}",
  "function navigate ( key ) {open(key);}"
 ]){
  const next=patchNav(old);assert.equal(patchNav(next),next);
  const opened=[],timers=[];let selected=null,choosing=false,calls=0;
  const doc={location:{pathname:'/equipment-rental/book'},readyState:'loading',getElementById:()=>null,body:{classList:{contains:()=>choosing}},defaultView:{pb2330ReturnStoreChooser(){calls++;choosing=true;return true}}};
  const frame={isConnected:true,contentDocument:doc},panel={querySelector:()=>frame};
  const navigate=new Function('open','panels','schedule','getSelected','setTimeout','openStoreChooser','let selected=getSelected();const openReal=open;open=k=>{openReal(k);selected=k};'+next+';return navigate')(
   key=>opened.push(key),new Map([['store',panel]]),()=>{},()=>selected,fn=>timers.push(fn),()=>false
  );
  navigate('gallery');assert.deepEqual(opened,['gallery']);
  navigate('store');assert.deepEqual(opened,['gallery','store']);assert.equal(calls,0);assert.equal(timers.length,1);
  doc.readyState='complete';timers.shift()();assert.equal(calls,1);assert.equal(timers.length,0);
  navigate('store');assert.equal(calls,1);
  choosing=false;doc.defaultView.pb2330ReturnStoreChooser=()=>false;navigate('store');assert.equal(timers.length,0,'in-flight booking is not interrupted');
 }
});
test('final generated navigation and outer HTML include R2333 without changing other routes',()=>{
 const nav=fs.readFileSync('dist/web/photobridge-r1126-desktop-navigation.js','utf8');
 assert.match(nav,/R2333 chooser entry/);assert.doesNotThrow(()=>new Function(nav));assert.equal(patchNav(nav),nav);
 const html=fs.readFileSync('dist/web/index.html','utf8'),marker='<script src="/photobridge-r2332-portal-recovery.js?v=2333"></script>';
 assert.equal(html.split(marker).length,2);assert.equal(html.indexOf(marker)+marker.length,html.lastIndexOf('</body>'));
});
