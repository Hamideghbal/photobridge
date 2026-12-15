import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchStoreCollaboration} from './enable-r2318-store-collaboration.mjs';
test('store feedback matches lab and reports server outcomes without native alerts',async()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 const lab=fs.readFileSync('dist/web/photobridge-v904r99-lab-chooser.js','utf8');
 assert.equal(patchStoreCollaboration(html,lab),html);
 assert(html.indexOf('id="pb2318StoreCollaborationToast"')<html.indexOf('</head>'));
 const i=html.indexOf('async function requestCollaboration('),j=html.indexOf('\nfunction filterRowsR68(',i);
 assert(i>=0&&j>i);
 const handler=html.slice(i,j);
 assert(!handler.includes("alert("));
 const run=new Function('shopId','shops','api','renderShops','renderStoreChooserR96','pb2318StoreToast','completeRequiredMembershipProfile','pb2211CollaborationMessage',handler+';return requestCollaboration');
 for(const fail of [false,true]){
  const shops=[{id:'A'}],messages=[],calls=[];
  const request=run('A',shops,async(...a)=>{calls.push(a);if(fail)throw {error:'network_error'};return {status:'pending',connected:false}},()=>{},()=>{},v=>messages.push(v),async()=>false,()=> 'blocked');
  await request('A');
  assert.equal(calls.length,1);assert.equal(messages.length,1);
  if(fail){assert.match(messages[0],/ارتباط/);assert.notEqual(shops[0].collaboration_status,'pending')}
  else {assert.equal(shops[0].collaboration_status,'pending');assert.match(messages[0],/ارسال شد/)}
 }
});
