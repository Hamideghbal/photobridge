'use strict';
// This runs inside actual Electron 22, with a synthetic HTTPS document. No
// external requests, accounts, or production data are used.
const {app,BrowserWindow,session}=require('electron');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {source}=require('./legacy-renderer.cjs');
const rendererSource=source(fs.readFileSync(path.join(__dirname,'..','notice-font.woff2')).toString('base64'));
const offline=fs.readFileSync(path.join(__dirname,'..','..','..','dist','web','pb-photo-offline.js'),'utf8');
const fixture=`
window.firstScript={compat:typeof AbortSignal.any==='function',early:window.__pbLegacyRenderer===true};
window.photoBridgeQueue={offlineKey:async()=>btoa('0123456789abcdef0123456789abcdef'),nativeUiBundle:true};
window.contacts=[];
window.fetch=async (input,init)=>{
 const url=new URL(input.url||input,location.href);
 if(init?.signal?.aborted)throw init.signal.reason;
 contacts.push({path:url.pathname,method:init?.method||'GET'});
 const data=url.pathname.endsWith('/navigation-tabs')?{tabs:{ai:true,album:true,instagram:true,customers:true,calendar:true}}:url.pathname.includes('client-galleries')?{galleries:[{id:'sample'}]}:url.pathname.endsWith('/select')?{ok:true,shopId:'test-shop'}:{shops:[{id:'test-shop',connected:true}]};
 return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
};
if(navigator.serviceWorker)navigator.serviceWorker.register=()=>Promise.reject(Error('fixture only'));
`;
function page(isStore){
 const tests=isStore?`(async()=>{try{const r=await fetch('/api/customer/equipment-rental/shops/test-shop/select',{method:'POST',signal:new AbortController().signal});parent.postMessage({store:true,firstScript,result:await r.json(),contacts},location.origin)}catch(e){parent.postMessage({store:true,error:String(e)},location.origin)}})();`:
 `window.fixtureResult={firstScript}; window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data?.store)fixtureResult.store=e.data});(async()=>{try{
 const controller=new AbortController();const tabs=await fetch('/api/photographer/navigation-tabs',{signal:controller.signal});
 const gallery=await fetch('/api/customer/client-galleries/',{signal:controller.signal});
 const abort=new AbortController(),other=new AbortController(),combined=AbortSignal.any([abort.signal,other.signal]);other.abort('fixture-cancel');
 fixtureResult.tabs=await tabs.json();fixtureResult.gallery=await gallery.json();fixtureResult.contacts=contacts;fixtureResult.abortReason=combined.reason;
 await document.fonts.ready;fixtureResult.font=Array.from(document.fonts).some(f=>f.family==='PB Legacy Project'&&f.status==='loaded');
 const frame=document.createElement('iframe');frame.src='/equipment-rental/book?pbDesktopFrameStore=1';document.body.append(frame);
 }catch(e){fixtureResult.error=String(e)}})();`;
 return '<!doctype html><html><head><meta charset="utf-8"><script>'+fixture+'</script><script>'+offline.replace(/<\/script/gi,'<\\/script')+'</script></head><body><button id="sample">Test</button><script>'+tests+'</script></body></html>';
}
async function run(){
 assert.equal(process.versions.electron,'22.3.27');
 await app.whenReady();
 const ses=session.defaultSession;
 await new Promise((resolve,reject)=>ses.protocol.interceptStringProtocol('https',(request,callback)=>{
  const u=new URL(request.url);
  if(u.origin!=='https://photobridge.ir'){callback({error:-10});return}
  if(u.pathname==='/photographer'||u.pathname==='/equipment-rental/book')callback({mimeType:'text/html',data:page(u.pathname.includes('/equipment-rental'))});
  else callback({error:-6});
 },error=>error?reject(error):resolve()));
 const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
 const debug=win.webContents.debugger;debug.attach('1.3');await debug.sendCommand('Page.enable');await debug.sendCommand('Page.addScriptToEvaluateOnNewDocument',{source:rendererSource});
 await win.loadURL('https://photobridge.ir/photographer');
 let result;
 for(let i=0;i<80;i++){result=await win.webContents.executeJavaScript('window.fixtureResult');if(result?.error||result?.store)break;await new Promise(r=>setTimeout(r,250))}
 assert.equal(result?.error,undefined,JSON.stringify(result));assert.deepEqual(result?.firstScript,{compat:true,early:true});
 assert.equal(result.tabs.tabs.ai,true);assert.equal(result.tabs.tabs.calendar,true);assert.equal(result.gallery.galleries[0].id,'sample');
 assert.equal(result.abortReason,'fixture-cancel');assert.equal(result.font,true);
 assert.equal(result.store.error,undefined,JSON.stringify(result.store));assert.deepEqual(result.store.firstScript,{compat:true,early:true});assert.equal(result.store.result.ok,true);
 assert(result.store.contacts.some(c=>c.method==='POST'&&c.path.endsWith('/select')));
 console.log('Legacy Chromium',process.versions.chrome,': early compatibility, admin tabs response, gallery read, Store iframe POST, abort reason, local font confirmed');
 win.destroy();app.exit(0);
}
setTimeout(()=>{console.error('legacy renderer smoke timed out');app.exit(1)},60000).unref();
run().catch(e=>{console.error(e);app.exit(1)});
