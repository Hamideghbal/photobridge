import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {patchPortal,patchServer,patchStock} from './enable-r2212-store-request-reasons.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const stock=read('dist/web/photobridge-r2212-owner-stock.js');
const code=stock.slice(stock.indexOf('function dateState('),stock.indexOf('function apply('));
const helpers=new Function('pbR17TehranIsoDate','number',code+';return {dateState,itemLines,describe,fetchOne}')(()=> '2026-12-06',String);
const future={id:'booking',status:'pending_approval',rental_start:'2026-12-06',rental_end:'2026-12-07',items:[{item_id:'lens',quantity:2}]};
test('Tehran date: expired and started-in-past blocked, same-day allowed',()=>{
 assert.equal(helpers.dateState(future),null);
 assert.equal(helpers.describe({...future,rental_start:'2026-12-04',rental_end:'2026-12-05'},null).blocked,true);
 assert.equal(helpers.describe({...future,rental_start:'2026-12-05'},null).blocked,true);
 assert.equal(helpers.describe({...future,rental_end:'2026-12-01'},null).blocked,true);
 assert.equal(helpers.describe(future,{error:'past_rental_date'}).blocked,true);
});
test('native snake_case items, complete stock, valid shortage approval, deleted/disabled and network errors',()=>{
 assert.deepEqual(helpers.itemLines(future),[{itemId:'lens',quantity:2}]);
 const lens={title:'Sony',valid:true,requested:2,available:1,shortage:1};
 const shortage=helpers.describe(future,{available:false,items:[lens]});
 assert.equal(shortage.kind,'shortage');assert.notEqual(shortage.blocked,true);assert.match(shortage.text,/Sony/);assert.match(shortage.text,/کسری آفیش/);
 assert.equal(helpers.describe(future,{available:true,items:[{...lens,available:2,shortage:0}]}).kind,'ok');
 assert.equal(helpers.describe(future,{available:false,items:[{...lens,valid:false,reason:'inactive'}]}).blocked,true);
 assert.equal(helpers.describe(future,{error:'sync_pending'}).kind,'unknown');
 assert.equal(helpers.describe({...future,items:[]},null).kind,'unknown');
});
test('real built portal and snapshot, expiry guard precedes original shortage transaction',()=>{
 const html=read('dist/api/equipment-rental-portal.html'),server=read('dist/api/server.js');
 assert.equal(patchPortal(html),html);assert.equal(patchServer(server),server);
 assert.equal(patchStock(read('dist/web/photobridge-r1095-owner-stock.js')),stock);
 assert.equal(read('dist/web/desktop-ui/equipment-rental-portal.html'),html);
 assert.equal(read('dist/web/desktop-ui/photobridge-r2212-owner-stock.js'),stock);
 assert.match(html,/tab==='settings'&&\(window.__PB_DESKTOP_APP__/);
 assert.match(html,/:has\(#accounting\.panel\.active\) #pbStoreStatusHome/);
 const i=server.indexOf('/* R2212 pending date guard */'),j=server.indexOf('const shortageRows=',i),k=server.indexOf('await equipmentRentalSaveDailyShortage(c,',j);
 assert(i>=0&&j>i&&k>j);
 assert.match(server.slice(i,j),/pendingStart<pendingToday/);
 assert.match(server.slice(j,k+100),/equipmentRentalSaveDailyShortage/);
});
