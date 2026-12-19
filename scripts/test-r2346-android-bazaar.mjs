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
 for(const marker of ['PBAndroidTransfer','PBAndroidPolicyUi','pbAndroidBazaar','pbAndroidInstalled','pbAndroidOfflineShell']){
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
  assert.match(html,/android=r2348/);
 }
});
function noticeFixture({pathname='/',hostname='photobridge.ir',relatedApps=null,embedded=false,saved={}}={}){
 const windowEvents={},docEvents={},classes=new Set(),storage=new Map(Object.entries(saved)),frames=[];
 let active=null,modal=false,shown=0,now=100000;
 const window={innerHeight:800,getComputedStyle:()=>({display:'block',visibility:'visible',opacity:'1'}),addEventListener:(k,fn)=>windowEvents[k]=fn,open(){}};window.top=embedded?{}:window;
 const nav={getClientRects:()=>[1],getBoundingClientRect:()=>({top:720,bottom:800})};
 const document={
  documentElement:{classList:{add:k=>classes.add(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}},
  readyState:'loading',hidden:false,addEventListener:(k,fn)=>docEvents[k]=fn,
  body:{append(el){active=el;shown++}},
  querySelector(){return null},querySelectorAll(sel){if(sel.includes('dialog[open]'))return modal?[nav]:[];if(sel.includes('.photographerBottomAppNav'))return [nav];return []},
  getElementById(){return active},
  createElement(tag){
   assert.equal(tag,'aside');
   const controls=new Map(['a','.pb2346Already','.pb2346Dismiss'].map(key=>[key,{addEventListener(k,fn){this[k]=fn}}]));
   const el={controls,style:{setProperty(k,v){this[k]=v}},setAttribute(){},querySelector:key=>controls.get(key),remove(){if(active===this)active=null}};
   return el;
  }
 };
 const navigator={userAgent:'Android',onLine:false};
 if(relatedApps)navigator.getInstalledRelatedApps=async()=>relatedApps;
 vm.runInNewContext(js,{window,document,navigator,location:{pathname,hostname},
  Date:{now:()=>now},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},MutationObserver:class{observe(){}},
  requestAnimationFrame:fn=>{frames.push(fn);return frames.length},setInterval(){}});
 async function flush(){while(frames.length){await frames.shift()();await Promise.resolve()}}
 return {window,storage,document,windowEvents,docEvents,flush,active:()=>active,shown:()=>shown,setModal:v=>{modal=v},advance:ms=>{now+=ms}};
}
test('compact nonmodal Android notice works before login and offline, avoids the bottom nav, and does not mark merely shown',async()=>{
 const x=noticeFixture({saved:{'pb:photographer:android-intro:r2346:a':'1'}});
 x.docEvents.DOMContentLoaded();await x.flush();
 assert.equal(x.shown(),1);assert(x.active());assert.equal(x.active().style['--pb2346-nav-offset'],'80px');
 assert.match(x.active().innerHTML,/نصب از بازار/);
 assert.equal(x.active().controls.get('a').href,'https://cafebazaar.ir/app/ir.photobridge.preview?l=fa');
 assert.equal(x.storage.has('pb:android:bazaar:prompt:r2348'),false);
 x.setModal(true);x.windowEvents.focus();await x.flush();assert(x.active());
 x.setModal(false);x.windowEvents.focus();await x.flush();assert(x.active());
 x.active().controls.get('.pb2346Dismiss').click();assert.equal(x.active(),null);
 x.windowEvents.pageshow();await x.flush();assert.equal(x.active(),null);
 x.advance(86400001);x.windowEvents.pageshow();await x.flush();assert.equal(x.active(),null);
 x.advance(86400001);x.windowEvents.pageshow();await x.flush();assert.equal(x.active(),null);
});
test('photographer entry is eligible without an auth request; tenant home and iframe are excluded',async()=>{
 for(const [options,expected] of [[{pathname:'/photographer/orders/flow'},true],[{pathname:'/labs/select'},true],[{pathname:'/store/select'},true],[{hostname:'lab.example'},false],[{embedded:true},false]]){
  const x=noticeFixture(options);x.docEvents.DOMContentLoaded();await x.flush();assert.equal(!!x.active(),expected);
 }
});
test('affirmative installed-app result or a late native bridge removes the notice',async()=>{
 const x=noticeFixture({relatedApps:[{platform:'play',id:'ir.photobridge.preview'}]});
 x.docEvents.DOMContentLoaded();await x.flush();assert.equal(x.active(),null);
 const y=noticeFixture();y.docEvents.DOMContentLoaded();await y.flush();assert(y.active());
 y.window.PBAndroidTransfer={};y.windowEvents.focus();await y.flush();assert.equal(y.active(),null);
});

test('market link does not dismiss and explicit close persists across reload',async()=>{
 const x=noticeFixture();x.docEvents.DOMContentLoaded();await x.flush();
 x.active().controls.get('a').click?.();x.windowEvents.focus();await x.flush();assert(x.active());assert.equal(x.storage.size,0);
 x.active().controls.get('.pb2346Dismiss').click();
 const y=noticeFixture({saved:Object.fromEntries(x.storage)});y.docEvents.DOMContentLoaded();await y.flush();assert.equal(y.active(),null);
});
