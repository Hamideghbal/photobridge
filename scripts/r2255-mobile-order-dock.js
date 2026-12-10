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
function source(){return document.querySelector('main.photographerMain .photographerPrintModeBack')}
function reconcile(){
 if(!document.body)return;
 measure();
 const active=!!document.querySelector('main.photographerMain.photographerPrintWorkspace,.pb2044NativePhotoActions');
 if(!active)return;
 let brand=document.getElementById('pb2255Brand');
 if(!brand){brand=document.createElement('span');brand.id='pb2255Brand';brand.append(document.createTextNode('Powered by '));const name=document.createElement('strong');name.textContent='PhotoBridge';brand.append(name);document.body.append(brand)}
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
