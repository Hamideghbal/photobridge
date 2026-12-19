import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('scripts/r2346-android-bazaar.js','utf8');
function boot(ua,extra={},top=true){
 const listeners={},docListeners={},classes=new Set(),opened=[];
 const document={documentElement:{classList:{add:k=>classes.add(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}},readyState:'loading',addEventListener:(k,fn)=>docListeners[k]=fn};
 const window={...extra,addEventListener:(k,fn,cap)=>listeners[k]={fn,cap},open:(...arg)=>opened.push(arg)};window.top=top?window:{};
 vm.runInNewContext(js,{window,document,navigator:{userAgent:ua},location:{pathname:'/photographer'}});
 return {window,classes,listeners,docListeners,opened};
}
test('Android browser routes installer to Bazaar, suppresses beforeinstallprompt',()=>{
 const x=boot('Mozilla Android 14 Chrome');
 assert(x.classes.has('pb2346Android'));assert.equal(x.window.pb2346Android.native(),false);
 const p=x.listeners.beforeinstallprompt;assert.equal(p.cap,true);
 let prevented=0,stopped=0;p.fn({preventDefault:()=>prevented++,stopImmediatePropagation:()=>stopped++});
 assert.equal(prevented,1);assert.equal(stopped,1);
 x.docListeners.click({target:{closest:()=>true},preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(x.opened[0][0],'https://cafebazaar.ir/app/ir.photobridge.preview?l=fa');
 assert.equal(x.opened[0][2],'noopener,noreferrer');
});
test('native APK bridge never offers or opens own install',()=>{
 for(const marker of ['PBAndroidTransfer','PBAndroidPolicyUi','pbAndroidBazaar','pbAndroidInstalled']){
  const x=boot('Android',{[marker]:true});assert(x.classes.has('pb2346Native'));
  x.window.pb2346Android.open();assert.equal(x.opened.length,0);
 }
});
test('iOS and Windows unchanged',()=>{
 for(const ua of ['iPhone Safari','Windows NT Electron','Macintosh']){
  const x=boot(ua);assert.equal(x.window.pb2346Android,undefined);assert.equal(x.classes.size,0);assert.equal(Object.keys(x.listeners).length,0);
 }
});
test('all built entry points have early platform guard and fresh install assets',()=>{
 for(const file of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html']){
  const html=fs.readFileSync(file,'utf8');
  assert.equal((html.match(/id="pb2346AndroidBoot"/g)||[]).length,1,file);
  assert.equal((html.match(/id="pb2346AndroidStyle"/g)||[]).length,1,file);
  assert(html.indexOf('id="pb2346AndroidBoot"')<html.indexOf('</head>'));
  assert.match(html,/android=r2346/);
 }
});
test('migration waits for confirmed customer account, dismisses once and resets per account',async()=>{
 const events={},docEvents={},classes=new Set(),storage=new Map(),frames=[],dialogs=[];
 let user=null,visibleAuth=false,shown=0,active=null;
 const window={addEventListener:(k,fn)=>events[k]=fn,open(){}};window.top=window;
 const document={
  documentElement:{classList:{add:k=>classes.add(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}},
  readyState:'loading',hidden:false,addEventListener:(k,fn)=>docEvents[k]=fn,
  body:{classList:{contains:()=>visibleAuth},append(el){active=el;dialogs.push(el)}},
  querySelector(){return null},querySelectorAll(){return []},
  getElementById(){return active},
  createElement(){
   const links=[{addEventListener(){}}],buttons=[{addEventListener(){}}];
   const el={open:false,setAttribute(){},querySelector:()=>links[0],querySelectorAll:()=>[...links,...buttons],addEventListener(k,fn){this[k+'Fn']=fn},
    showModal(){this.open=true;shown++},close(){this.open=false;this.closeFn?.()},remove(){if(active===this)active=null}};
   return el;
  }
 };
 vm.runInNewContext(js,{window,document,navigator:{userAgent:'Android',onLine:true},location:{pathname:'/photographer'},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},MutationObserver:class{observe(){}},
  requestAnimationFrame:fn=>{frames.push(fn);return frames.length},setInterval(){},
  fetch:async()=>({ok:true,json:async()=>({user})})});
 async function flush(){while(frames.length){await frames.shift()()}}
 docEvents.DOMContentLoaded();await flush();assert.equal(shown,0);
 visibleAuth=true;user={labRole:'lab_admin',id:'a'};events['photobridge-auth-session-changed']();await flush();assert.equal(shown,0);
 user={labRole:'customer',id:'a'};events['photobridge-auth-session-changed']();await flush();assert.equal(shown,1);active.close();
 events['photobridge-auth-session-changed']();await flush();assert.equal(shown,1);
 user={labRole:'customer',id:'b'};events['photobridge-auth-session-changed']();await flush();assert.equal(shown,2);
 visibleAuth=false;events['photobridge-auth-session-changed']();await flush();assert.equal(active,null);
});
