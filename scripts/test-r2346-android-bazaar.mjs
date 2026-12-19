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
  assert.match(html,/id="pb2346AndroidBoot" data-release="r2352"/);
  if(file!=='dist/api/equipment-rental-portal.html'||/photobridge-(?:runtime-v71[01]|pwa-v703|public-nav-v625|r1726-login-install)\.js/.test(html))assert.match(html,/android=r2352/);
 }
});
function noticeFixture({pathname='/',hostname='photobridge.ir',relatedApps=null,embedded=false,saved={},dock=pathname!=='/',action=false,chooser=false}={}){
 const windowEvents={},docEvents={},classes=new Set(),storage=new Map(Object.entries(saved)),frames=[];
 let active=null,modal=false,shown=0,now=100000,keyboard=false;
 const style=()=>({setProperty(k,v){this[k]=v},getPropertyValue(k){return this[k]||''}});
 const window={innerHeight:800,getComputedStyle:()=>({display:'block',visibility:'visible',opacity:'1'}),addEventListener:(k,fn)=>windowEvents[k]=fn,open(){}};window.top=embedded?{}:window;
 const nav={getClientRects:()=>[1],getBoundingClientRect:()=>({top:720,bottom:800})};
 const plus={getClientRects:()=>[1],getBoundingClientRect:()=>({top:660,bottom:730})};
 const document={
  documentElement:{style:style(),classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}},
  readyState:'loading',hidden:false,addEventListener:(k,fn)=>docEvents[k]=fn,
  body:{append(el){active=el;shown++}},
  querySelector(){return null},querySelectorAll(sel){if(sel.includes('dialog[open]')){assert(sel.includes(':not(#pbR99LabChooser)'));return modal?[nav]:[]}if(sel.includes('.photographerBottomAppNav'))return [...(dock?[nav]:[]),...(action&&sel.includes('#pb765-add')?[plus]:[])];return []},
  getElementById(){return active},
  createElement(tag){
   assert.equal(tag,'aside');
   const controls=new Map(['a','.pb2346Already','.pb2346Dismiss'].map(key=>[key,{addEventListener(k,fn){this[k]=fn}}]));
   const el={controls,hidden:false,style:style(),getBoundingClientRect:()=>({height:115}),setAttribute(){},querySelector:key=>controls.get(key),remove(){if(active===this)active=null}};
   return el;
  }
 };
 const navigator={userAgent:'Android',onLine:false};
 if(relatedApps)navigator.getInstalledRelatedApps=async()=>relatedApps;
 vm.runInNewContext(js,{window,document,navigator,location:{pathname,hostname},
  Date:{now:()=>now},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},MutationObserver:class{observe(){}},
  requestAnimationFrame:fn=>{frames.push(fn);return frames.length},setInterval(){}});
 async function flush(){while(frames.length){await frames.shift()();await Promise.resolve()}}
 return {window,classes,storage,document,windowEvents,docEvents,flush,active:()=>active,shown:()=>shown,setModal:v=>{modal=v},setKeyboard:v=>{window.visualViewport=v?{height:400,offsetTop:0}:undefined},advance:ms=>{now+=ms}};
}
test('compact nonmodal Android notice works before login and offline, avoids the bottom nav, and does not mark merely shown',async()=>{
 const x=noticeFixture({saved:{'pb:photographer:android-intro:r2346:a':'1'}});
 x.docEvents.DOMContentLoaded();await x.flush();
 assert.equal(x.shown(),1);assert(x.active());assert.equal(x.active().style['--pb2346-nav-offset'],'0px');
 assert.match(x.active().innerHTML,/نصب از بازار/);
 assert.equal(x.active().controls.get('a').href,'https://cafebazaar.ir/app/ir.photobridge.preview?l=fa');
 assert.equal(x.storage.has('pb:android:bazaar:prompt:r2348'),false);
 const card=x.active();x.setModal(true);x.windowEvents.focus();await x.flush();assert.equal(x.active(),card);assert.equal(card.hidden,true);assert(x.classes.has('pb2352NoticeSuspended'));
 x.setModal(false);x.windowEvents.focus();await x.flush();assert.equal(x.active(),card);assert.equal(card.hidden,false);assert(x.classes.has('pb2352InstallVisible'));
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

test('mobile account notice clears the measured nav and Print plus; other notices are suspended without dismissal',async()=>{
 const x=noticeFixture({pathname:'/photographer/orders/flow',dock:true,action:true});
 x.docEvents.DOMContentLoaded();await x.flush();
 assert.equal(x.active().style['--pb2346-nav-offset'],'140px');
 assert.equal(x.document.documentElement.style['--pb2352-notice-height'],'115px');
 assert(x.classes.has('pb2352InstallVisible'));
 assert.equal(x.storage.size,0);
 x.setKeyboard(true);x.windowEvents.resize();await x.flush();
 assert.equal(x.active().hidden,true);assert(!x.classes.has('pb2352InstallVisible'));
 x.setKeyboard(false);x.windowEvents.resize();await x.flush();
 assert.equal(x.active().hidden,false);
 x.active().controls.get('.pb2346Dismiss').click();
 assert(!x.classes.has('pb2352InstallVisible'));assert.equal(x.document.documentElement.style['--pb2352-notice-height'],'0px');
});
test('public nav is never built; account dock and guest top menu stay separate',()=>{
 const nav=fs.readFileSync('dist/web/photobridge-public-nav-v625.js','utf8');
 assert.match(nav,/function isMobileDockRoute\(path\)\{\/\* R2352 account-only dock \*\/return false;\}/);
 assert.match(nav,/function buildHeader\(\)/);
 const css=fs.readFileSync('scripts/r2346-android-bazaar.css','utf8');
 assert.match(css,/body \.pbHomeMobileAccountBar\{display:none!important/);
 assert.match(css,/pb2352InstallVisible.*#pbPushEnableV728,\.pb2308ProfileReminder/);
 assert.match(css,/pb1106ContentPanel:not\(\[hidden\]\)\{bottom:calc/);
 assert.match(css,/#pb2346AndroidPoster\[hidden\]\{display:none!important/);
});
