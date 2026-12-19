'use strict';
const fs=require('node:fs'),path=require('node:path');
function installRenderer(font64){
 // Chromium 108 lacks AbortSignal.any. Preserve native implementations, abort
 // reason, and first-aborted behavior; do not change fetch/auth/cache semantics.
 if(typeof AbortSignal.any!=='function')Object.defineProperty(AbortSignal,'any',{configurable:true,writable:true,value:function(signals){
  const list=Array.from(signals);
  const aborted=Object.getOwnPropertyDescriptor(AbortSignal.prototype,'aborted').get;
  for(const signal of list)aborted.call(signal);
  const controller=new AbortController(),listeners=[];
  const finish=signal=>{for(const [s,fn] of listeners)s.removeEventListener('abort',fn);controller.abort(signal.reason)};
  for(const signal of list){if(signal.aborted){finish(signal);break}}
  if(!controller.signal.aborted)for(const signal of list){const fn=()=>finish(signal);listeners.push([signal,fn]);signal.addEventListener('abort',fn,{once:true})}
  return controller.signal
 }});
 // At document creation, location and document.head may not yet be populated.
 if(window.__pbLegacyRenderer)return;
 Object.defineProperty(window,'__pbLegacyRenderer',{value:true});
 // Use the asset already shipped with the native application, without a network
 // font request. Keep special icon glyphs, artboards and user-selected fonts.
 const family='PB Legacy Project';
 let registered=false;
 function font(){if(registered)return;try{const face=new FontFace(family,Uint8Array.from(atob(font64),c=>c.charCodeAt(0)).buffer,{weight:'100 900',style:'normal'});document.fonts.add(face);registered=true;void face.load().catch(()=>{})}catch{}}
 const exclude=':not(:is(svg,svg *,i,[class*="icon" i],[class*="icon" i] *,[class*="material-symbol" i],[class*="fa-"],[aria-hidden="true"],[aria-hidden="true"] *,[contenteditable],[contenteditable] *,[data-font-family],[data-font-family] *,[data-custom-font],[data-custom-font] *,[class*="artboard" i],[class*="artboard" i] *,[class*="canvas" i],[class*="canvas" i] *,[class*="preview" i],[class*="preview" i] *))';
 const font='font-family:"PB Legacy Project",Vazirmatn,Tahoma,sans-serif!important';
 const css='html.pbLegacyRenderer body{'+font+'}html.pbLegacyRenderer body :is(button,input,select,textarea,label,legend,option,h1,h2,h3,h4,h5,h6,p,a,li,th,td,caption,small,strong,b,span,div)'+exclude+'{'+font+'}'+
 'html.pbLegacyRenderer.pb2344Native body #pb1126ChromeHost #pb1126DesktopHeader .pb1126MainNav>button[data-pb1126-kind]{'+font+'}'+
 'html.pbLegacyRenderer #pb2345StartupBrand{position:fixed!important;inset:0!important;contain:layout paint;transition:none!important}';
 const apply=()=>{
  if(!document.documentElement||!document.head)return false;
  if(location.origin!=='https://photobridge.ir'||!(/^\/(photographer|equipment-rental)(\/|$)/.test(location.pathname)||location.pathname==='/customer-crm.html'))return true;
  font();document.documentElement.classList.add('pbLegacyRenderer');
  if(!document.getElementById('pbLegacyProjectFont')){const style=document.createElement('style');style.id='pbLegacyProjectFont';style.textContent=css;document.head.append(style)}
  return true
 };
 if(!apply()){const observer=new MutationObserver(()=>{if(apply())observer.disconnect()});observer.observe(document,{subtree:true,childList:true})}
}
function source(font64){return '('+installRenderer.toString()+')('+JSON.stringify(font64)+')'}
async function install(win,{fontPath=path.join(__dirname,'notice-font.woff2')}={}){
 const wc=win.webContents;
 const font=fs.readFileSync(fontPath).toString('base64');
 // Electron 22 creates the initial renderer lazily; initialize an inert document first.
 await wc.loadURL('about:blank');
 const debug=wc.debugger;
 if(!debug.isAttached())debug.attach('1.3');
 // Install before any document or iframe's own JavaScript executes.
 let timer;
 try{await debug.sendCommand('Page.enable');await Promise.race([debug.sendCommand('Page.addScriptToEvaluateOnNewDocument',{source:source(font)}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('legacy_renderer_init_timeout')),8000)})])}finally{clearTimeout(timer)}
}
module.exports={install,installRenderer,source};
