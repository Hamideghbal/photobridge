import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {acknowledgeLabDownload} from '../dist/api/lab-download-receipt.js';
import {labJob} from '../dist/api/lab-jobs.js';

// Use an isolated disposable test database. Nothing outside this random schema is modified.
test('two instances, expired lease, cross-lab isolation and thermal handoff',
 {skip:!process.env.PB_TEST_DATABASE},async()=>{
 const schema='test_'+randomUUID().replaceAll('-','');
 const db=new pg.Pool({database:process.env.PB_TEST_DATABASE,options:'-c search_path='+schema});
 const lab=randomUUID(),orderId=randomUUID(),invoiceId=randomUUID();
 const settings={autoDownloadEnabled:true,autoPrintInvoice:true,autoPrintMissingPriceTicket:true};
 const run=(device,action,extra={})=>labJob(db,lab,device,settings,{action,orderId,...extra});
 try{
   await db.query('CREATE SCHEMA '+schema);
   await db.query(`CREATE TABLE platform_settings(key text PRIMARY KEY,value jsonb,updated_at timestamptz);
     CREATE TABLE labs(id uuid PRIMARY KEY,ui_preferences jsonb,primary_download_device_id text);
     CREATE TABLE orders(id uuid PRIMARY KEY,lab_id uuid,status text,downloaded_at timestamptz,updated_at timestamptz);
     CREATE TABLE order_files(id uuid,order_id uuid,lab_id uuid,original_name text,print_name text,bytes int,print_bytes int,original_state text);
     CREATE TABLE invoices(id uuid PRIMARY KEY,order_id uuid,lab_id uuid)`);
   await db.query('INSERT INTO labs VALUES($1,$2,$3)',[lab,{storageFolderPair:{folderId:'f',devices:{a:{folderId:'f'},b:{folderId:'f'}}}},'a']);
   await db.query("INSERT INTO orders VALUES($1,$2,'sent',null)",[orderId,lab]);
   assert.equal((await run('unknown','acquire')).ok,false);
   const grants=await Promise.all(Array.from({length:20},(_,i)=>run(i%2?'a':'b','acquire')));
   assert.equal(grants.filter(g=>g.ok).length,1);
   const index=grants.findIndex(g=>g.ok),owner=index%2?'a':'b',other=owner==='a'?'b':'a';
   const token=grants[index].token;
   assert.equal((await run(other,'release',{token})).ok,false);
   assert.equal((await run(owner,'renew',{token})).ok,true);
   await db.query("UPDATE platform_settings SET value=value||jsonb_build_object('until',now()-interval '1 minute')");
   const second=await run(other,'acquire');
   assert(second.ok);
   assert.equal((await run(owner,'renew',{token})).ok,false);
   assert.equal((await run(owner,'release',{token})).ok,false);
   const file={id:randomUUID(),name:'photo.jpg',bytes:123};
   await db.query("INSERT INTO order_files VALUES($1,$2,$3,$4,null,$5,null,'ready')",[file.id,orderId,lab,file.name,file.bytes]);
   const receipt={pool:db,labId:lab,orderId,files:[file]};
   await assert.rejects(acknowledgeLabDownload({...receipt,deviceId:owner,leaseToken:token}),/download_lease_lost/);
   assert.equal((await acknowledgeLabDownload({...receipt,deviceId:other,leaseToken:second.token})).verifiedFiles,1);
   assert((await run(other,'release',{token:second.token})).ok);
   assert.equal((await run(owner,'acquire')).ok,false);
   const payload={kind:'invoice',invoiceId};
   assert.equal((await run(owner,'queue',payload)).ok,false);
   assert((await run(owner,'queue',{kind:'ticket'})).ok);
   await db.query('INSERT INTO invoices VALUES($1,$2,$3)',[invoiceId,orderId,lab]);
   await Promise.all([run(owner,'queue',payload),run(other,'queue',payload)]);
   assert.equal((await labJob(db,randomUUID(),'c',settings,{action:'take'})).job,null);
   await db.query("UPDATE orders SET status='cancelled'");
   assert.equal((await run('printer','take')).job,null);
   await db.query("UPDATE orders SET status='downloaded'");
   const jobs=await Promise.all(['printer1','printer2'].map(d=>run(d,'take')));
   assert.equal(jobs.filter(r=>r.job).length,1);
   const printer=jobs[0].job?'printer1':'printer2';
   assert.equal((await run(owner,'printed',payload)).ok,false);
   assert((await run(printer,'printed',payload)).ok);
   await run(owner,'queue',payload);
   assert.equal((await run(printer,'take')).job,null);
 }finally{await db.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await db.end()}
});

import vm from 'node:vm';
import fs from 'node:fs';
test('storage works without thermal support, print-only device consumes the same invoice once',async()=>{
 let source=fs.readFileSync(new URL('./r1568-native-worker.js.txt',import.meta.url),'utf8');
 if(process.env.PB_CHECK_BUILT){
   const bundle=fs.readFileSync('dist/web/lab-desktop-ui/assets/index-UIRefine-v655-r84.js','utf8');
   const start=bundle.indexOf('const pb1568Work=');
   const end=bundle.indexOf("\nif(typeof window!==",bundle.indexOf('async function pb1568AutoTick()',start));
   assert(start>0&&end>start);
   source=bundle.slice(start,end);
   assert(bundle.includes('leaseToken:detail.pbLeaseToken'));
 }
 const order={id:randomUUID(),file_count:1,status:'sent',created_at:new Date().toISOString()};
 const settings={autoDownloadEnabled:true,invoiceTiming:'after_verified_download',autoPrintInvoice:true};
 let queued,downloads=0,prints=0,receipts=0;
 function station(print){
   const store=new Map([['pb1568:downloadEnabledAt:lab','1'],['pb:noAutoDownload:lab',print?'1':'0']]);
   const ctx={pb1798NoPrintOrder:()=>false,pb1581Report(){},document:{},window:{pbNativeStorage:true},setTimeout(){},setInterval(){},clearInterval(){},console:{warn(){}},
     localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
     async fetch(path,opt){
       if(!print)throw Error('host has no thermal module');
       if(path.endsWith('/status'))return {ok:true,json:async()=>({supported:true,config:{deviceName:'P'},printers:[{name:'P'}]})};
       assert.equal(JSON.parse(opt.body).invoiceId,'invoice');
       prints++;return {ok:true,json:async()=>({state:'spool_accepted'})};
     },
     async Me(path,opt){
       if(path==='/api/auth/me')return {lab:{id:'lab'}};
       if(path==='/api/lab/automation')return {settings};
       if(path.startsWith('/api/lab/orders?'))return {orders:[order]};
       if(path.endsWith('/automation-invoice'))return {invoice:{id:'invoice',pdf_ready:true}};
       if(path==='/api/lab/automation/jobs/download'){
         const body=JSON.parse(opt.body);
         if(body.action==='queue')queued={kind:body.kind,orderId:body.orderId,invoiceId:body.invoiceId};
         if(body.action==='take'){const job=queued;queued=null;return {job}}
         return {ok:true,token:'grant'};
       }
       return {order,files:[]};
     },
     async pb1450Download(){downloads++;return {}},
     async pb1451AcknowledgeDownload(detail){
       assert.equal(detail.pbLeaseToken,'grant');receipts++;return {order:{status:'downloaded'}};
     }
   };
   vm.runInNewContext(source,ctx);
   return ctx.pb1568AutoTick;
 }
 const storage=station(false),printer=station(true);
 await storage();assert.equal(downloads,1);assert.equal(receipts,1);assert.equal(prints,0);
 await printer();await printer();assert.equal(prints,1);assert.equal(downloads,1);
});
