'use strict';
const fs=require('node:fs'),path=require('node:path');
function installRenderer(font64){
 // At document creation, location and document.head may not yet be populated.
 if(window.__pbLegacyRenderer)return;
 Object.defineProperty(window,'__pbLegacyRenderer',{value:true});
 // Use the asset already shipped with the native application, without a network
 // font request. Keep special icon glyphs, artboards and user-selected fonts.
 const family='PB Legacy Project';
 let registered=false;
 function registerFont(){if(registered)return;try{const face=new FontFace(family,Uint8Array.from(atob(font64),c=>c.charCodeAt(0)).buffer,{weight:'100 900',style:'normal'});document.fonts.add(face);registered=true;void face.load().catch(()=>{})}catch{}}
 const exclude=':not(:is(svg,svg *,i,[class*="icon" i],[class*="icon" i] *,[class*="material-symbol" i],[class*="fa-"],[aria-hidden="true"],[aria-hidden="true"] *,[contenteditable],[contenteditable] *,[data-font-family],[data-font-family] *,[data-custom-font],[data-custom-font] *,[class*="artboard" i],[class*="artboard" i] *,[class*="canvas" i],[class*="canvas" i] *,[class*="preview" i],[class*="preview" i] *))';
 const font='font-family:"PB Legacy Project",Vazirmatn,Tahoma,sans-serif!important';
 const css='html.pbLegacyRenderer body{'+font+'}html.pbLegacyRenderer body :is(button,input,select,textarea,label,legend,option,h1,h2,h3,h4,h5,h6,p,a,li,th,td,caption,small,strong,b,span,div)'+exclude+'{'+font+'}'+
 'html.pbLegacyRenderer.pb2344Native body #pb1126ChromeHost #pb1126DesktopHeader .pb1126MainNav>button[data-pb1126-kind]{'+font+'}'+
 'html.pbLegacyRenderer #pb2345StartupBrand{position:fixed!important;inset:0!important;contain:layout paint;transition:none!important}';
 const apply=()=>{
  if(!document.documentElement||!document.head)return false;
  if(location.origin!=='https://photobridge.ir'||!(/^\/(photographer|equipment-rental)(\/|$)/.test(location.pathname)||location.pathname==='/customer-crm.html'))return true;
  registerFont();document.documentElement.classList.add('pbLegacyRenderer');
  if(!document.getElementById('pbLegacyProjectFont')){const style=document.createElement('style');style.id='pbLegacyProjectFont';style.textContent=css;document.head.append(style)}
  return true
 };
 if(!apply()){const observer=new MutationObserver(()=>{if(apply())observer.disconnect()});observer.observe(document,{subtree:true,childList:true})}
}
function source(font64){return '('+installRenderer.toString()+')('+JSON.stringify(font64)+')'}
function install(win,{fontPath=path.join(__dirname,'notice-font.woff2')}={}){
 const wc=win.webContents,script=source(fs.readFileSync(fontPath).toString('base64'));
 const apply=()=>{try{const u=new URL(wc.getURL());if(u.origin==='https://photobridge.ir'&&(/^\/(photographer|equipment-rental)(\/|$)/.test(u.pathname)||u.pathname==='/customer-crm.html'))void wc.executeJavaScript(script).catch(()=>{})}catch{}};
 wc.on('dom-ready',apply);wc.on('did-finish-load',apply);win.on('focus',apply);
}
module.exports={install,installRenderer,source};
