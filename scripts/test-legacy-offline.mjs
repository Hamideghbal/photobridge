import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../dist/web/pb-photo-offline.js',import.meta.url),'utf8');
function fixture(pathname='/photographer',search='',legacy=true){
 const hits=[];
 const location=new URL('https://photobridge.ir'+pathname+search);
 const window={photoBridgeQueue:{offlineKey:async()=> 'fixture-key'},addEventListener(){},fetch:async(input,init)=>{
   hits.push({url:String(input),method:init?.method,signal:init?.signal});
   if(init?.signal?.aborted)throw init.signal.reason;
   const data=String(input).includes('navigation-tabs')?{tabs:{ai:true,calendar:true}}:String(input).includes('client-galleries')?{galleries:[{id:'sample'}]}:{ok:true,shopId:'sample'};
   return new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}});
 }};
 window.top=pathname==='/photographer'?window:{};
 vm.runInNewContext(source,{window, location, URL, URLSearchParams, Headers, Response, AbortController,
   AbortSignal:legacy?{timeout:AbortSignal.timeout.bind(AbortSignal)}:AbortSignal,
   document:{addEventListener(){}},navigator:{onLine:true},performance:{setResourceTimingBufferSize(){}},setInterval(){},clearTimeout, setTimeout});
 return {fetch:window.fetch,hits};
}
for(const legacy of [true,false])test('photographer requests with cancellation signal; legacy='+legacy,async()=>{
 const {fetch,hits}=fixture('/photographer','',legacy);
 const control=new AbortController();
 assert.equal((await (await fetch('/api/photographer/navigation-tabs',{signal:control.signal})).json()).tabs.calendar,true);
 assert.equal((await (await fetch('/api/customer/client-galleries/',{signal:control.signal})).json()).galleries[0].id,'sample');
 assert.equal(hits.length,2);
 control.abort('cancelled'); assert.equal(hits[0].signal.reason,'cancelled');
 await assert.rejects(fetch('/api/photographer/navigation-tabs',{signal:control.signal}),e=>e==='cancelled');
 const store=fixture('/equipment-rental/book','?pbDesktopFrameStore=1',legacy);
 assert.equal((await (await store.fetch('/api/customer/equipment-rental/shops/sample/select',{method:'POST',signal:new AbortController().signal})).json()).ok,true);
 assert.equal(store.hits[0].method,'POST');
});
