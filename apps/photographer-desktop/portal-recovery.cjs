// R2332: recover the native Store chooser and keep the bundled project font across routes.
const fs=require('node:fs'),path=require('node:path');
function allowed(url){try{const u=new URL(url);return u.origin==='https://photobridge.ir'&&(/^\/(photographer|equipment-rental)(\/|$)/.test(u.pathname)||u.pathname==='/customer-crm.html')}catch{return false}}
function renderer(font64){
 if(window.top!==window||location.origin!=='https://photobridge.ir'||!(/^(\/photographer|\/equipment-rental)(\/|$)/.test(location.pathname)||location.pathname==='/customer-crm.html'))return;
 if(window.__pb2332Portal){if(font64)window.__pb2332Portal.setFont(font64);return;}
 const eligible=d=>{try{return d.location.origin===location.origin&&(/^\/(photographer|equipment-rental)(\/|$)/.test(d.location.pathname)||d.location.pathname==='/customer-crm.html')}catch{return false}};
 const css='html body{font-family:"PB2332 Project",Vazirmatn,Tahoma,sans-serif!important} html body :is(button,input,select,textarea,label,legend,option,h1,h2,h3,h4,h5,h6,p,a,li,th,td,caption,small,strong,b,span,div):not(:is(svg,svg *,i,[class*="icon" i],[class*="icon" i] *,[class*="material-symbol" i],[class*="fa-"],[aria-hidden="true"],[aria-hidden="true"] *,[contenteditable],[contenteditable] *,[data-font-family],[data-font-family] *,[data-custom-font],[data-custom-font] *,[class*="artboard" i],[class*="artboard" i] *,[class*="canvas" i],[class*="canvas" i] *,[class*="preview" i],[class*="preview" i] *)){font-family:"PB2332 Project",Vazirmatn,Tahoma,sans-serif!important}';
 let loaded=new WeakSet();
 window.__pb2332Portal={setFont(next){if(!next||font64===next)return;font64=next;loaded=new WeakSet();tick()}};
 function font(d){
  if(!eligible(d)||!d.head||d.documentElement?.classList?.contains('pb2344Native')&&d.getElementById('pb2344NativePrepaint'))return;
  if(!loaded.has(d)){try{const w=d.defaultView,source=font64?w.Uint8Array.from(w.atob(font64),c=>c.charCodeAt(0)).buffer:'url("/assets/photobridge-handover-vazirmatn.woff2")';const face=new w.FontFace('PB2332 Project',source,{weight:'100 900',style:'normal'});d.fonts.add(face);loaded.add(d);void face.load().catch(()=>{d.fonts.delete(face);loaded.delete(d)})}catch{}}
  let style=d.getElementById('pb2332ProjectFont');if(!style){style=d.createElement('style');style.id='pb2332ProjectFont';style.textContent=css;d.head.append(style)}
 }
 function walk(d){font(d);for(const frame of d.querySelectorAll('iframe')){try{const child=frame.contentDocument;if(child&&eligible(child))walk(child)}catch{}}}
 let requested=0,handled=null;
 const visible=el=>!!el?.getClientRects().length&&el.ownerDocument.defaultView.getComputedStyle(el).visibility!=='hidden';
 function store(){
  const panel=document.querySelector('.pb1126ContentPanel[data-panel="store"]:not([hidden])');if(!panel)return;
  const frame=panel.querySelector('iframe');let d;try{d=frame?.contentDocument;if(!d||!eligible(d)||d.location.pathname!=='/equipment-rental/book')return}catch{return}
  const body=d.body,w=d.defaultView;if(!body)return;
  const auth=d.getElementById('authNeeded'),root=d.getElementById('storeChooserListR96'),chooser=d.getElementById('storeChooserPanelR96');
  let choosing=body.classList.contains('pbR96ChoosingStore');
  if(requested&&Date.now()-requested<20000&&!choosing&&!visible(auth)&&d.readyState==='complete'&&handled!==d){
   const back=w.pb2330ReturnStoreChooser||w.pb2329ReturnStoreChooser||w.pb2326ReturnStoreChooser;
   if(typeof back==='function'){try{if(back()!==false)handled=d}catch{}}
   choosing=body.classList.contains('pbR96ChoosingStore');
  }
  if((choosing&&visible(chooser)&&visible(root)&&root.childElementCount)||visible(auth)){
   const loader=panel.querySelector('.pb1126Loading');if(loader){loader.hidden=true;loader.style.setProperty('display','none','important')}
   requested=0;
  }
 }
 function request(e){if(!e.target?.closest?.('[data-pb1126-kind="store"],.pb1126FrameStoreTitle'))return;requested=Date.now();handled=null;setTimeout(tick,0)}
 // Capture pointer and keyboard before legacy click handlers stop propagation.
 window.addEventListener('pointerdown',request,true);window.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')request(e)},true);
 function tick(){try{walk(document);store()}catch{}}
 tick();setInterval(tick,500);window.addEventListener('focus',tick);window.addEventListener('online',tick);
}
function install(win){const wc=win.webContents,font=fs.readFileSync(path.join(__dirname,'notice-font.woff2')).toString('base64'),source='('+renderer.toString()+')('+JSON.stringify(font)+')';const apply=()=>{try{if(!win.isDestroyed()&&allowed(wc.getURL()))void wc.executeJavaScript(source).catch(()=>{})}catch{}};wc.on('dom-ready',apply);wc.on('did-finish-load',apply);win.on('focus',apply)}
module.exports={install,renderer,allowed};
