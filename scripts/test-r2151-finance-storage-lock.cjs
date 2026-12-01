'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {pb2151Receipt,pb2151Insert,patchFinance,patchStorage}=require('./r2151-finance-storage-lock.cjs');
test('confirmed receipt and discount shapes; no queued or duplicate records',()=>{
 const row={id:'one',customer_id:'customer',amount:120,paid_at:'2026-12-01T10:00:00Z',adjusted_at:'2026-12-01T10:00:00Z'};
 const customers=[{id:'customer',name:'Studio'}];
 assert.equal(pb2151Receipt({queued:true,payment:row},'payment',customers),null);
 assert.equal(pb2151Receipt({operationId:'pending',adjustment:row},'adjustment',customers),null);
 const payment=pb2151Receipt({payment:row},'payment',customers);assert.equal(payment.customer_name,'Studio');
 const discount=pb2151Receipt({adjustment:row},'adjustment',customers);assert.equal(discount.document_type,'discount');assert.equal(discount.total,-120);assert.equal(discount.issued_at,row.adjusted_at);
 assert.deepEqual(pb2151Insert([{id:'one',amount:100},{id:'two'}],payment),[payment,{id:'two'}]);
});
test('locked pair refuses different folders from website or native, permits same folder, owner unlock only',async()=>{
 const api=await import('../dist/api/lab-storage-pair.js'),folderA=crypto.randomUUID(),folderB=crypto.randomUUID(),native='pblab-12345678901234567890',web='browser-12345678901234567890',other='pblab-12345678901234567891';
 let row={ui_preferences:{},primary_download_device_id:null,primary_download_device_label:null};
 const c={async query(sql,args){if(sql.startsWith('SELECT'))return {rows:[structuredClone(row)]};if(sql.startsWith('UPDATE')){row.ui_preferences={...row.ui_preferences,...JSON.parse(args[1])};if(args.length>2){row.primary_download_device_id=args[2];row.primary_download_device_label=args[3]}}return {rows:[]}},release(){}};
 const select=(deviceId,body,user={labRole:'lab_admin'})=>api.selectStoragePair({pool:{connect:async()=>c},labId:'lab',deviceId,user,body});
 const choose=(deviceId,id,name,kind)=>select(deviceId,{pairFolderId:id,name,kind});
 const active=await choose(native,folderA,'D:\\Photos','native');
 const lock=state=>({pairFolderId:folderA,expectedPairFolderId:folderA,expectedPairRevision:active.revision,storageLocked:state});
 assert.equal((await select(native,lock(true))).locked,true);
 await assert.rejects(choose(web,folderB,'wrong','browser'),{message:'storage_path_locked'});
 await assert.rejects(choose(native,folderB,'wrong','native'),{message:'storage_path_locked'});
 const same=await choose(web,folderA,'different label','browser');assert.equal(same.path,'D:\\Photos');assert.equal(same.locked,true);assert.equal(same.canManageLock,false);
 await choose(other,folderA,'other','native');assert.equal(row.primary_download_device_id,native);
 await assert.rejects(select(web,lock(false)),{status:403});await assert.rejects(select(other,lock(false)),{status:403});
 await assert.rejects(select(native,lock(false),{labRole:'customer'}),{status:403});
 assert.equal((await select(native,lock(false))).locked,false);
 assert.equal((await choose(native,folderB,'E:\\Photos','native')).folderId,folderB);
});
test('both final assets include immediate finance and storage guard',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
  assert.equal(patchFinance(ui),ui);assert.equal(patchStorage(ui),ui);
  assert(ui.includes('ra.flushSync(()=>pb2151RevealReceipt(result,"payment"'));assert(ui.includes('ra.flushSync(()=>pb2151RevealReceipt(result,"adjustment"'));
  assert(ui.includes('onConfirmed:result=>ra.flushSync('));assert(ui.includes('if(target.locked)throw Error('));
  assert(html.includes('storageLock=r2151'));assert(html.includes('confirmedFinance=r2151'));
 }
});
