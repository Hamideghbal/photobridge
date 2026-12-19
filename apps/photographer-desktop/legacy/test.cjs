'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createFetch,mergeSignals}=require('./legacy-network.cjs');
const {prepare,VERSION}=require('./build-candidate.cjs');
function fake({status=200,text='{"ok":true}',stall=false,redirect=false}={}){
 const calls=[];
 const net={request(options){
  const req=new EventEmitter(),call={options,headers:{},aborted:false};calls.push(call);
  req.setHeader=(k,v)=>call.headers[k]=v;req.write=b=>call.body=b;
  req.abort=()=>{call.aborted=true;req.emit('abort')};
  req.end=()=>{if(stall)return;queueMicrotask(()=>{
   if(redirect){req.emit('redirect',302,'GET','https://foreign.test/');return}
   const res=new EventEmitter();res.statusCode=status;res.headers={'Content-Type':['application/json']};req.emit('response',res);res.emit('data',Buffer.from(text));res.emit('end')
  })};return req;
 }};return {net,calls}
}
test('legacy authenticated network uses only the photographer session and HTTPS',async()=>{
 const {net,calls}=fake(),ses={id:1},f=createFetch(net,ses,true);
 const r=await f('https://photobridge.ir/api/customer/labs',{credentials:'include',headers:{'x-photobridge-portal':'photographer',Cookie:'forged'}});
 assert.deepEqual(await r.json(),{ok:true});
 assert.equal(r.headers.get('content-type'),'application/json');
 assert.equal(calls[0].options.session,ses);assert.equal(calls[0].options.useSessionCookies,true);
 assert.equal(calls[0].options.redirect,'error');assert.equal(calls[0].headers.Cookie,undefined);
 await assert.rejects(f('https://foreign.test/api'),/invalid_request_origin/);
 await assert.rejects(f('http://photobridge.ir/api'),/invalid_request_origin/);
 assert.equal(calls.length,1);
});
test('storage upload is isolated, no credentials or private headers',async()=>{
 const {net,calls}=fake(),store={id:2},f=createFetch(net,store,false),bytes=Buffer.from('photo');
 await f('https://storage.example/file',{method:'PUT',body:bytes,headers:{'content-type':'image/jpeg',Authorization:'secret',Cookie:'private','x-photobridge-queue-owner':'private'}});
 assert.equal(calls[0].options.session,store);assert.equal(calls[0].options.useSessionCookies,false);
 assert.deepEqual(calls[0].headers,{'content-type':'image/jpeg'});assert.equal(calls[0].body,bytes);
 await assert.rejects(f('https://storage.example/file'),/invalid_request_origin/);
});
test('redirects and cancelled uploads fail closed',async()=>{
 const redirect=fake({redirect:true});await assert.rejects(createFetch(redirect.net,{},true)('https://photobridge.ir/api'),/redirect_rejected/);assert(redirect.calls[0].aborted);
 const stalled=fake({stall:true}),a=new AbortController(),b=new AbortController();
 const pending=createFetch(stalled.net,{},false)('https://storage.example/file',{method:'PUT',signal:mergeSignals([a.signal,b.signal])});
 b.abort(new Error('interrupted'));await assert.rejects(pending,/interrupted/);assert(stalled.calls[0].aborted);
});
test('non-success HTTP response remains an error for the original queue',async()=>{
 const {net}=fake({status:403,text:'{"error":"forbidden"}'});
 const response=await createFetch(net,{},true)('https://photobridge.ir/api');assert.equal(response.ok,false);assert.equal(response.status,403);assert.deepEqual(await response.json(),{error:'forbidden'});
});
test('legacy staging is independent, has no modern updater and keeps original files intact',()=>{
 const source=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'pb-legacy-test-'));
 try{
  const before=fs.readFileSync(path.join(source,'main.cjs'),'utf8'),pkgBefore=fs.readFileSync(path.join(source,'package.json'),'utf8');
  for(const arch of ['x64','ia32']){
   const dir=path.join(temp,arch,'app'),{config,pkg}=prepare(source,dir,arch);
   assert.equal(config.electronVersion,'22.3.27');assert.equal(VERSION,'22.3.27');
   assert.equal(config.appId,'ir.photobridge.photographer.legacy');assert.match(config.win.artifactName,new RegExp('Legacy.*'+arch+'\\.exe$'));
   assert.equal(config.publish,null);assert.equal(pkg.name,'photobridge-photographer-legacy');
   const main=fs.readFileSync(path.join(dir,'main.cjs'),'utf8'),desktop=fs.readFileSync(path.join(dir,'desktop.cjs'),'utf8');
   assert.match(main,/PhotoBridge Photographer Legacy/);assert.match(main,/const localUi=false/);assert.match(main,/sandbox:true,contextIsolation:true,nodeIntegration:false/);
   assert.match(desktop,/if\(false\)\{ \/\/ Do not download the modern signed executable/);
   assert.match(desktop,/async function check\(clicked=false\)\{\s*if\(clicked\).*;return;/);
   assert(!fs.existsSync(path.join(dir,'ui-bundle')));assert(!fs.existsSync(path.join(dir,'sign.cjs')));
  }
  assert.equal(fs.readFileSync(path.join(source,'main.cjs'),'utf8'),before);assert.equal(fs.readFileSync(path.join(source,'package.json'),'utf8'),pkgBefore);
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
});
