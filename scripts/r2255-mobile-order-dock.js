/* R2255: measure the live bottom dock; do not depend on switching tabs. */
(()=>{
'use strict';
const media=matchMedia('(max-width:820px)');
if(!media.matches||/Windows/i.test(navigator.userAgent||''))return;
const root=document.documentElement;
const frame=window!==window.top&&new URLSearchParams(location.search).get('pbEmbeddedStore')==='1';
if(frame)root.setAttribute('data-pb2255-frame','');
let dock=null,observer=null,queued=false;
function measure(){
 let base=0;
 if(!frame&&!root.hasAttribute('data-pb1106-embedded')){
  const candidates=[...document.querySelectorAll('.photographerBottomAppNav,#photographerStoreBottomNav')];
  const visible=candidates.find(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.height>0&&r.top>0&&r.top<innerHeight&&r.bottom>=innerHeight-30&&s.visibility!=='hidden'&&s.display!=='none'&&!n.hidden});
  if(visible!==dock){observer?.disconnect();dock=visible;if(dock&&typeof ResizeObserver==='function'){observer=new ResizeObserver(schedule);observer.observe(dock)}}
  if(!dock)return;
  base=Math.max(0,innerHeight-dock.getBoundingClientRect().top);
 }
 const value=base+'px';
 if(root.style.getPropertyValue('--pb2254-dock-base')!==value)root.style.setProperty('--pb2254-dock-base',value);
}

function important(node,values){
 if(!node)return;
 for(const [key,value] of Object.entries(values))
  if(node.style.getPropertyValue(key)!==value||node.style.getPropertyPriority(key)!=='important')node.style.setProperty(key,value,'important');
}
const albumStyled=new WeakSet();
function albumLayout(main,area,album){
 const top=185;
 const base=frame||root.hasAttribute('data-pb1106-embedded')?'0px':(root.style.getPropertyValue('--pb2254-dock-base')||'78px');
 important(area,{position:'fixed',top:top+'px',bottom:base,left:'0px',right:'0px',width:'100%','height':'auto','max-height':'none','min-height':'0px','overflow-y':'auto','overflow-x':'hidden',display:'block',visibility:'visible',opacity:'1',transform:'none','clip-path':'none','padding-bottom':'84px','box-sizing':'border-box'});
 const flow={position:'relative',inset:'auto',height:'auto','max-height':'none','min-height':'0px',overflow:'visible',visibility:'visible',opacity:'1',transform:'none','content-visibility':'visible'};
 for(const node of [album,...album.querySelectorAll('.albumOrderWorkspace,.albumMultiOrderWorkspace,.albumMultiProjectShell,.albumOrderGrid')])if(!albumStyled.has(node)){important(node,{...flow,display:'block'});albumStyled.add(node)}
 for(const node of album.querySelectorAll('.albumConfigurator'))if(!albumStyled.has(node)){important(node,{...flow,display:'flex','flex-direction':'column','align-items':'stretch','justify-content':'flex-start'});albumStyled.add(node)}
 for(const node of album.querySelectorAll('.albumConfigurator>.albumConfigBlock'))if(!albumStyled.has(node)){important(node,{height:'auto','max-height':'none','min-height':'1px',flex:'0 0 auto',visibility:'visible',opacity:'1','content-visibility':'visible'});albumStyled.add(node)}
 for(const node of album.querySelectorAll('.albumQuoteCard'))if(!albumStyled.has(node)){important(node,{...flow,position:'static',width:'100%','max-width':'none'});albumStyled.add(node)}
}
function centerChat(){
 const chat=document.querySelector('#root .roleWorkspace:not(.labRoleWorkspace):has(main.photographerMain)>.chatDock.collapsed');
 if(!chat)return;
 // Use the collapsed dock only; the open conversation keeps its own layout.
 important(chat,{position:'fixed',top:'50dvh',bottom:'auto',transform:'translateY(-50%)'});
}

// The existing album editor stays mounted, and owns its layout until it unmounts.
window.pb2264AlbumOwnsLayout=()=>media.matches&&!!document.querySelector('main.photographerMain .photographerAlbumCreateFlush');
window.pb2264AlbumList=()=>media.matches&&!!document.querySelector('main.photographerMain .photographerAlbumListFlush');
function source(){return document.querySelector('main.photographerMain .photographerPrintModeBack')}
function reconcile(){
 if(!document.body)return;
 measure();

 const main=document.querySelector('main.photographerMain');
 const area=main?.querySelector(':scope>.photographerRolePageScrollArea');
 const album=area?.querySelector(':scope>.photographerAlbumCreateFlush');
 const active=!!document.querySelector('main.photographerMain.photographerPrintWorkspace,.pb2044NativePhotoActions');
 const composing=!!(album||document.querySelector('.pb2044NativePhotoActions')||document.body.classList.contains('pbF37PrintComposer')||main?.querySelector('.simplePrintPilot'));
 if(document.body.hasAttribute('data-pb2263-composer')!==composing)document.body.toggleAttribute('data-pb2263-composer',composing);
 if(document.body.hasAttribute('data-pb2263-album')!==!!album)document.body.toggleAttribute('data-pb2263-album',!!album);
 if(album)albumLayout(main,area,album);
 let brand=document.getElementById('pb2255Brand');
 if(composing||!active){brand?.remove();}
 else if(!brand){brand=document.createElement('span');brand.id='pb2255Brand';brand.append(document.createTextNode('Powered by '));const name=document.createElement('strong');name.textContent='PhotoBridge';brand.append(name);document.body.append(brand)}
 if(!active)return;
 let back=document.getElementById('pb2255Back');
 if(!back){back=document.createElement('button');back.id='pb2255Back';back.type='button';back.textContent='بازگشت →';back.setAttribute('aria-label','بازگشت به فهرست سفارش‌ها');back.addEventListener('click',()=>{const native=source();if(native&&!native.disabled)native.click()});document.body.append(back)}
 if(document.querySelector('main.photographerMain .photographerAlbumCreateFlush')){const send=document.querySelector('#pbF37PrintComposerActions:not([hidden])>.pbF37Send');if(send&&send.textContent!=='ارسال'){send.textContent='ارسال';send.setAttribute('aria-label','ارسال آلبوم برای چاپ')}}
 const native=source();const hidden=!native;
 if(back.hidden!==hidden)back.hidden=hidden;
 const disabled=!!native?.disabled;if(back.disabled!==disabled)back.disabled=disabled;
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;reconcile()})}}
function init(){reconcile();new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','disabled']});addEventListener('resize',schedule,{passive:true});addEventListener('pageshow',schedule);addEventListener('popstate',schedule);window.visualViewport?.addEventListener('resize',schedule)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
