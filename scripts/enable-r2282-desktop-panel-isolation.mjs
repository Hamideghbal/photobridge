import fs from 'node:fs';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';

const root='dist/web/';
const nav='photobridge-r1126-desktop-navigation.js';
const chooser='photobridge-v904r99-lab-chooser.js';
function once(s,a,b){
 if(s.split(a).length!==2)throw Error('R2282 anchor: '+a);
 return s.replace(a,()=>b);
}
// The outer desktop application provides identity and navigation sources only.
// A selected iframe owns its own content, including the print chooser.
export function ownsDesktopPanel(search,desktop,topLevel){
 const q=new URLSearchParams(search);
 return desktop&&topLevel&&q.get('pbDesktopContent')!=='1'&&
  ['print','gallery','store','crm','calendar'].includes(q.get('pbDesktopPanel'));
}
export function patchChooser(source){
 const anchor="const isPrintRoute=()=>{";
 return once(source,anchor,ownsDesktopPanel.toString()+'\n  '+anchor+
  "if(ownsDesktopPanel(location.search,matchMedia('(min-width:821px)').matches,window===window.top))return false;");
}
function releasePanelBoot(){
 if(!document.documentElement.classList.contains('pb2282PanelBoot'))return;
 const panel=panels.get(selected);
 const loader=panel?.querySelector('.pb1126Loading');
 if(panel&&!panel.hidden&&chrome?.isConnected&&chrome.querySelector('.pb1126MainNav [aria-current="page"]')&&loader&&(loader.hidden||loader.querySelector('button'))){
  document.documentElement.classList.remove('pb2282PanelBoot');
 }
}
export function patchNav(source){
 return once(source,' function render(){',releasePanelBoot.toString()+'\n function render(){\n  if(document.documentElement.classList.contains("pb2282PanelBoot"))requestAnimationFrame(releasePanelBoot);');
}
const css=String.raw`
@media(min-width:821px){
 /* Opacity creates a stacking context without changing geometry: the outer
    React tree remains available for identity/header cloning, not for painting. */
 html:not(.pb1126Embedded):is(.pb1126PanelOpen,.pb2282PanelBoot) body > #root,
 html:not(.pb1126Embedded):is(.pb1126PanelOpen,.pb2282PanelBoot) body > :is(#pbR99LabChooser,#pbF37PhotographerHeader,#pbF37Subheader,#pbSharedPhotographerHeader,#pbSharedPhotographerSubheader,#photographerRoleHeaderV710){
  opacity:0!important;pointer-events:none!important
 }
 html.pb1126Embedded body:has(> #pbR99LabChooser:not([hidden])) > #root{
  opacity:0!important;pointer-events:none!important
 }
 html.pb1126Embedded body:has(> #pbR99LabChooser:not([hidden])) > :is(#pbF37PhotographerHeader,#pbF37Subheader,#pbSharedPhotographerHeader,#pbSharedPhotographerSubheader){
  visibility:hidden!important;pointer-events:none!important
 }
 html:not(.pb1126Embedded) body .pb1126ContentPanel:has(> .pb1126Loading:not([hidden])) > iframe{
  opacity:0!important;pointer-events:none!important
 }
 html:not(.pb1126Embedded) body .pb1126ContentPanel > .pb1126Loading:not([hidden]){
  z-index:5!important;background:#f5f7fb!important
 }
 html.pb1126PanelOpen body:has(.pb1126ContentPanel:not([hidden]) > .pb1126Loading:not([hidden])) #pb1126ChromeHost #pb1126DesktopHeader > .pb1126Secondary{
  visibility:hidden!important;pointer-events:none!important
 }
 html.pb2282PanelBoot::after{
  content:"در حال دریافت…";position:fixed;inset:0;z-index:2147483647;
  display:grid;place-items:center;background:#f5f7fb;color:#52617a;font:inherit;pointer-events:auto
 }
}
`;
export function patchPage(html){
 const boot='<style id="pb2282PanelIsolation">'+css+'</style><script id="pb2282PanelBoot">(()=>{'+ownsDesktopPanel.toString()+
 ';if(!location.pathname.startsWith("/photographer/")||!ownsDesktopPanel(location.search,matchMedia("(min-width:821px)").matches,window===window.top))return;const root=document.documentElement;root.classList.add("pb2282PanelBoot");const release=()=>root.classList.remove("pb2282PanelBoot");setTimeout(release,12000);addEventListener("popstate",()=>{if(!ownsDesktopPanel(location.search,matchMedia("(min-width:821px)").matches,window===window.top))release()})})();</script>';
 const head=/<head(?:\s[^>]*)?>/i;
 if(!head.test(html))throw Error('R2282 HTML head missing');
 html=html.replace(head,x=>x+boot);
 for(const asset of [nav,chooser]){
  const re=new RegExp('src="/'+asset.replaceAll('.','[.]')+'\\?[^"]+"','g');
  if([...html.matchAll(re)].length!==1)throw Error('R2282 asset reference '+asset);
  html=html.replace(re,x=>x.includes('&refresh=r2281')?x.replace('&refresh=r2281','&panelIsolation=r2282&refresh=r2281'):x.slice(0,-1)+'&panelIsolation=r2282"');
 }
 return html;
}
function write(file,s){
 fs.writeFileSync(file,s);
 fs.writeFileSync(file+'.gz',zlib.gzipSync(s));
 fs.writeFileSync(file+'.br',zlib.brotliCompressSync(s));
}
export function run(){
 for(const [name,patch] of [[nav,patchNav],[chooser,patchChooser],['index.html',patchPage]]){
  const file=root+name;
  const out=patch(fs.readFileSync(file,'utf8'));
  if(name.endsWith('.js'))new Function(out);
  write(file,out);
 }
 console.log('[R2282] isolate desktop frame paint and keep all tab refresh covers opaque');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)run();
