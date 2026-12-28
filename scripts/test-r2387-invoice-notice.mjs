import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const src=n=>fs.readFileSync('scripts/'+n+'.js.txt','utf8');
test('automatic copy in pinned date folder even for uploaded PDF, issued tick survives later download progress',async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'lab-copy-'));
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const parts=['Hamkar','1405-10-07','Studio','10x15'];
 fs.mkdirSync(path.join(temp,...parts),{recursive:true});
 const dir=p=>({__pbNative:true,rootId:'a',parts:p,
 getDirectoryHandle:async name=>dir([...p,name]),
 getFileHandle:async name=>fs.statSync(path.join(temp,...p,name))});
 const order={id:'12345678-1234-1234-1234-123456789abc',number:25,lab_id:'lab'};
 const invoice={id:'i',number:874,order_id:order.id,issued_at:new Date().toISOString(),pdf_ready:true};
 const events=[],bytes=Buffer.from('%PDF-1.4 fixture');
 const ctx={window:{},setInterval(){},addEventListener(){},setTimeout,clearTimeout,
 Me:async url=>{assert.equal(url,'/api/lab/orders/'+order.id);return {order,files:[{id:'p'}]}},
 pb1550Root:async()=>dir([]),pb1550Db:async()=>({targets:{p:{dir:{rootId:'a',parts}}}}),
 Ya:n=>n,pb1936SafePart:()=>true,pb1450FileInfo:async file=>file,Wu:async()=>new Blob([bytes]),
 jc:async(folder,name,blob)=>fs.writeFileSync(path.join(temp,...folder.parts,name),Buffer.from(await blob.arrayBuffer()))};
 vm.runInNewContext(['r1547-invoice-download-notice','r1568-native-worker','r1581-download-feedback'].map(src).join('\n'),ctx);
 ctx.window.pbNativeStorage={};
 ctx.window.pbDesktopEvents={orderProgress:async v=>events.push(v)};
 ctx.pb2387Issued(order,{id:'draft'});
 ctx.pb2387Issued(order,{...invoice,order_id:'other'});
 assert.equal(events.length,0);
 ctx.pb2387Issued(order,invoice);
 assert.equal(events.at(-1).phase,'invoice_issued');
 ctx.pb1581Report(order,{phase:'verified',stage:'download'});
 assert.equal(events.at(-1).invoiceIssued,true);
 assert.equal(events.at(-1).stage,'invoice');
 await ctx.pb1568PersistPdf(invoice,order.id);
 assert.deepEqual(fs.readFileSync(path.join(temp,...parts.slice(0,2),'invoice-874.pdf')),bytes);
});