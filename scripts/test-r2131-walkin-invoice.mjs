import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {test} from 'node:test';
import {gunzipSync, brotliDecompressSync} from 'node:zlib';
import {patchIntake,patchServer,assertNativeIntakeCompatibility} from './enable-r2131-walkin-invoice.mjs';
import {invoiceAfterVerifiedDownload} from '../dist/api/verified-download-invoice.js';

const server = fs.readFileSync('dist/api/server.js','utf8');
const start = server.indexOf('const submitDelegatedOrder =');
const end = server.lastIndexOf('if (req.method',server.indexOf("url.pathname === '/api/lab/push/subscribe'",start));
const submit = new Function('deps',`const {req,url,res,bodyJson,pool,labId,a,sendJson,requireLocalIntakePrimary,
 isNoPrintOrder,orderInvoicePriceRequirements,recordIntakeInvoiceSms,statusEvent,pb1799ProductInvoice,
 invoiceAfterVerifiedDownload,createOrGetInvoice,intakeInvoiceSmsState,audit,publishLabEvent,
 notifyLabCustomerForStatus,dispatchIntakeOrderSms,dispatchIntakeInvoiceSms,sendSms,normalizeMobile}=deps;
 return (async()=>{${server.slice(start,end)}})();`);

function fixture({status='uploading',mode='print',local=true,primary=true,issueError}={}) {
  const id = 'df5c9ff1-99e3-4604-9dcf-08007dde5eee';
  let order = {id,status,mode,customer_id:'customer',downloaded_at:status==='downloaded'?'2026-11-29':null,
    album_data:mode==='album'?{spreads:1}:null};
  let invoice = null;
  const calls = [];
  const file = {object_key:local?'client-local-recovery/example':'cloud/example',original_state:'active'};
  const c = {
    release(){},
    async query(sql,args) {
      if (sql.includes('JOIN lab_delegated_order_intakes')) return {rows:[order],rowCount:1};
      if (sql.includes('FROM order_files WHERE order_id')||sql.includes('object_key FROM order_files')) {
        return {rows:sql.includes('GROUP BY')?[]:[file],rowCount:sql.includes('GROUP BY')?0:1};
      }
      if (sql.includes('SELECT id,number,total FROM invoices')) return {rows:invoice?[invoice]:[]};
      if (sql.startsWith('UPDATE orders SET')) {
        order = {...order,status:args[1],downloaded_at:args[3]?'2026-11-29':null};
        return {rows:[order]};
      }
      if (sql.startsWith('SELECT * FROM orders')) return {rows:[order]};
      calls.push(sql);
      return {rows:[]};
    }
  };
  const nothing = async()=>{};
  const deps = {
    req:{method:'POST'}, url:{pathname:'/api/lab/delegated-orders/'+id+'/submit/download'},res:{},
    bodyJson:async()=>({}),pool:{connect:async()=>c},labId:'lab',a:{userId:'actor'},
    sendJson:(_res,code,body)=>({code,body}),requireLocalIntakePrimary:async()=>primary,
    isNoPrintOrder:async()=>false,orderInvoicePriceRequirements:async()=>[],recordIntakeInvoiceSms:nothing,
    statusEvent:nothing,pb1799ProductInvoice:async()=>{calls.push('legacy');return null;},
    invoiceAfterVerifiedDownload,createOrGetInvoice:async()=>{
      assert.ok(order.downloaded_at);
      calls.push('issue');
      if (issueError) throw Error(issueError);
      return invoice = {id:'invoice',number:2131,total:100};
    },
    intakeInvoiceSmsState:nothing,audit:nothing,publishLabEvent:nothing,
    notifyLabCustomerForStatus:nothing,dispatchIntakeInvoiceSms:nothing
  };
  return {run:()=>submit(deps),calls,clearError:()=>{issueError=undefined;}};
}

test('verified local print issues one invoice and replays it',async()=>{
  const f = fixture();
  const first = await f.run();
  assert.equal(first.body.order.status,'downloaded');
  assert.equal(first.body.invoice.number,2131);
  assert.equal((await f.run()).body.invoice.id,'invoice');
  assert.equal(f.calls.filter(value=>value==='issue').length,1);
});

test('invoice failure keeps saved status and retry can issue for the same order',async()=>{
  const f = fixture({issueError:'storage_error'});
  const first = await f.run();
  assert.equal(first.body.order.status,'downloaded');
  assert.equal(first.body.invoiceError,'invoice_issuance_failed');
  assert.ok(f.calls.includes('ROLLBACK TO SAVEPOINT verified_download_invoice'));
  f.clearError();
  assert.equal((await f.run()).body.invoice.number,2131);
});

test('missing tariffs and existing orders preserve their verified status',async()=>{
  const f = fixture({status:'downloaded',issueError:'invoice_pricing_required'});
  const result = await f.run();
  assert.equal(result.body.order.status,'downloaded');
  assert.equal(result.body.invoice,null);
  assert.equal(result.body.invoiceError,'invoice_pricing_required');
});

test('album and remote intake retain their previous invoice path',async()=>{
  for (const options of [{mode:'album'},{local:false}] ) {
    const f = fixture(options);
    await f.run();
    assert.ok(f.calls.includes('legacy'));
    assert.ok(!f.calls.includes('issue'));
  }
  const secondary = fixture({status:'downloaded',primary:false});
  await secondary.run();
  assert.ok(!secondary.calls.includes('issue'));
});

test('web and Windows use the same status steps and publish matching assets',()=>{
  assert.equal(patchServer(server),server);
  const name = 'photobridge-r1137-lab-local-intake.js';
  for(const root of ['dist/web','dist/web/lab-desktop-ui']){
    const bytes = fs.readFileSync(root+'/'+name);
    const source = bytes.toString('utf8');
    assert.equal(patchIntake(source),source);
    assert.match(source,/if\(albumMode\|\|!verifiedTargets\)/);
    assert.match(source,/filesStep\.textContent='✓ عکس‌ها روی هارد/);
    assert.match(source,/result\.invoice\?\.number/);
    assert.match(source,/e\.code==='workspace_in_background'/);
    assert.match(fs.readFileSync(root+'/index.html','utf8'),/walkinInvoice=r2131/);
    for(const [ext,decode] of [['.gz',gunzipSync],['.br',brotliDecompressSync]]){
      if(fs.existsSync(root+'/'+name+ext))assert.deepEqual(decode(fs.readFileSync(root+'/'+name+ext)),bytes);
    }
  }
  const root = 'dist/web/lab-desktop-ui';
  const manifest = JSON.parse(fs.readFileSync(root+'/manifest.json','utf8'));
  const hash = value=>crypto.createHash('sha256').update(value).digest('hex');
  for(const file of [name,'index.html']){
    assert.equal(manifest.files.find(entry=>entry.name===file).sha256,hash(fs.readFileSync(root+'/'+file)));
  }
  assert.equal(manifest.build,hash(JSON.stringify(manifest.files)));
});

test('Windows 1.0.168 exact compatibility hooks remain executable in the final hash-verified payload',async()=>{
  const source=fs.readFileSync('dist/web/lab-desktop-ui/photobridge-r1137-lab-local-intake.js','utf8');
  assert.doesNotThrow(()=>assertNativeIntakeCompatibility(source));
  assert.throws(()=>assertNativeIntakeCompatibility(source.replace(
    'const moveResult=await window.pb1466IntakeMove.finish(targets);',
    'const moveResult=await window.pb1466IntakeMove.finish(verifiedTargets);')),/offline_intake_ui_incompatible/);
  const aliasStart=source.indexOf('const targets=verifiedTargets;');
  const finishEnd=source.indexOf('const moveResult=await window.pb1466IntakeMove.finish(targets);',aliasStart)+'const moveResult=await window.pb1466IntakeMove.finish(targets);'.length;
  const code=source.slice(aliasStart,finishEnd);
  const report='window.pb1466IntakeMove.report(form,targets,moveResult);';
  assert(source.includes(report));
  const execute=new Function('verifiedTargets','window','form','return (async()=>{'+code+'\\n'+report+'\\nreturn moveResult;})();');
  const verified=[{item:{saved:true},file:{id:'file'},target:{dir:'saved'}}];
  const form={};
  let calls=0;
  const window={pb1466IntakeMove:{finish:async targets=>{assert.equal(targets,verified);calls++;return {verified:true};},report:(actualForm,targets,result)=>{assert.equal(actualForm,form);assert.equal(targets,verified);assert.equal(result.verified,true);}}};
  assert.deepEqual(await execute(verified,window,form),{verified:true});
  assert.equal(calls,1);
  assert.match(source,/if\(albumMode\|\|!verifiedTargets\)/);
  assert.match(source,/await labOutboxSave\(bootstrap,clientOrderId/);
});
