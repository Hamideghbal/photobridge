import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
test('native invoice copy stays under pinned customer directory and retry never posts twice',async()=>{
 const parts=['Hamkar','1405','studio','10x15'],calls=[],visited=[];
 let retry,fail=true,rootId='disk',size=3;
 const dir={__pbNative:true,rootId:'disk',parts:[],
 async getDirectoryHandle(name,opt){assert.equal(opt.create,false);visited.push(name);return dir},
 async getFileHandle(name){assert.equal(name,'invoice-874.pdf');return {size}}};
 const ctx={window:{pbNativeStorage:{},dispatchEvent(){}},CustomEvent:class{},console,
 Me:async url=>{calls.push(url);return {order:{id:'o'},files:[{id:'p'}]}},
 Wu:async()=>new Blob(['pdf']),FileReader:class{readAsDataURL(){this.result='pdf';this.onload()}},
 pb1550Root:async(d,choose)=>{assert.equal(choose,false);return dir},
 pb1550Db:async()=>({targets:{p:{dir:{parts,rootId,native:true}}}}),
 pb1936SafePart:x=>x!=='..',Ya:n=>n,pb1450FileInfo:async h=>h,
 jc:async()=>{if(fail)throw Error('EBUSY')}};
 vm.runInNewContext(fs.readFileSync('scripts/r1547-invoice-download-notice.js.txt','utf8'),ctx);
 ctx.pb1547Notice=(m,k,r)=>{retry=r};
 await ctx.pb1547CompletePdf({number:874,id:'i'},'o',true);
 assert.deepEqual(visited,parts.slice(0,-1));
 fail=false;await retry();
 size=1;await assert.rejects(retry(),/pdf_size_mismatch/);
 rootId='other';await assert.rejects(retry(),/order_storage_path_invalid/);
 rootId='disk';parts[1]='..';await assert.rejects(retry(),/order_storage_path_invalid/);
 assert.equal(calls.filter(p=>p.endsWith('/pdf-upload')).length,1);
 assert.ok(calls.every(p=>p==='/api/lab/orders/o'||p==='/api/lab/invoices/i/pdf-upload'));
});