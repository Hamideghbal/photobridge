import fs from 'node:fs';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

const root='dist/web/';
const nav='photobridge-r1126-desktop-navigation.js';
function once(s,a,b){
 if(s.split(a).length!==2)throw Error('R2281 anchor: '+a);
 return s.replace(a,()=>b);
}
// The outer desktop URL records the view, not the selected lab account.
export function restorePrintView(url,key,search){
 const q=new URLSearchParams(search);
 if(key!=='print'||(q.get('pbDesktopPrintView')!=='chooser'&&!(q.get('pbDesktopPrintView')!=='lab'&&q.get('pbLabChooser')==='1')))return url;
 return '/photographer/orders/flow?workspace=print&pbLabChooser=1&pbDesktopContent=1';
}
function rememberPrintView(view){
 const url=new URL(location.href);
 if(url.searchParams.get('pbDesktopPanel')!=='print')return;
 if(url.searchParams.get('pbDesktopPrintView')===view)return;
 url.searchParams.set('pbDesktopPrintView',view);
 history.replaceState(history.state,'',url);
}
function syncPrintView(panel){
 if(!panel||panel.hidden||selected!=='print'||panel.dataset.panel!=='print')return;
 const doc=panel.querySelector('iframe')?.contentDocument;
 if(!doc?.body||!doc.defaultView)return;
 const q=new URLSearchParams(doc.defaultView.location.search);
 const chooser=doc.querySelector('#pbR99LabChooser');
 const choosing=!!chooser&&!chooser.hidden&&doc.defaultView.getComputedStyle(chooser).display!=='none';
 const scroll=doc.querySelector('main.photographerMain.photographerPrintWorkspace>.photographerRolePageScrollArea');
 const ready=!!doc.querySelector('.photographerPrintModeNav')&&!!scroll?.children.length&&!doc.documentElement.classList.contains('pbR100F37LabEnterBoot');
 if(q.get('pbLabChooser')==='1'){
  rememberPrintView('chooser');
  if(choosing)document.documentElement.classList.remove('pb2281RestoringPrint');
 }else if(choosing){
  rememberPrintView('chooser');
  document.documentElement.classList.remove('pb2281RestoringPrint');
 }else if(ready){
  rememberPrintView('lab');
  document.documentElement.classList.remove('pb2281RestoringPrint');
 }
}
export function patchNavigation(source){
 source=once(source,' function openPrintChooser(doc){',
  restorePrintView.toString()+'\n'+rememberPrintView.toString()+'\n'+syncPrintView.toString()+
  '\n function openPrintChooser(doc){\n  if(doc?.querySelector("#pbR99LabChooser,.photographerPrintModeNav"))rememberPrintView("chooser");');
 // The prewarmed frame must honor the outer view on reload, even when the
 // account still has a selected laboratory or an older saved workspace URL.
 source=once(source,'restoredPrint||','restorePrintView(restoredPrint,key,query.toString())||');
 // The final renderer is stable across earlier readiness rewrites. Observe the
 // actual selected frame on each scheduled render rather than a legacy guard.
 source=once(source,' function render(){',
  ' function render(){\n  syncPrintView(panels.get(\'print\'));');
 source=once(source,'render();fadeWorkspace(panel);','render();syncPrintView(panel);fadeWorkspace(panel);');
 return source;
}
export function patchPage(html){
 // Place the shield in the head, before any application markup can paint.
 const boot='<style id="pb2281RefreshShield">@media(min-width:821px){html.pb2281RestoringPrint::after{content:"در حال دریافت…";position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#f5f7fb;color:#52617a;font:inherit;pointer-events:auto}}</style>'+
 '<script id="pb2281RefreshBoot">(()=>{const q=new URLSearchParams(location.search);if(!matchMedia("(min-width:821px)").matches||q.get("pbDesktopContent")==="1"||q.get("pbDesktopPanel")!=="print"||!location.pathname.startsWith("/photographer/"))return;const root=document.documentElement;root.classList.add("pb2281RestoringPrint");const release=()=>root.classList.remove("pb2281RestoringPrint");addEventListener("popstate",()=>{if(new URLSearchParams(location.search).get("pbDesktopPanel")!=="print")release()});setTimeout(release,12000)})();</script>';
 const head=/<head(?:\s[^>]*)?>/i;
 if(!head.test(html))throw Error('R2281 head missing');
 html=html.replace(head,x=>x+boot);
 // Preserve previous cache-key contracts while invalidating the changed file.
 const url=/src="\/photobridge-r1126-desktop-navigation\.js\?[^"]+"/g;
 if([...html.matchAll(url)].length!==1)throw Error('R2281 navigation URL missing');
 return html.replace(url,x=>x.slice(0,-1)+'&refresh=r2281"');
}
function write(file,s){
 fs.writeFileSync(file,s);
 fs.writeFileSync(file+'.gz',zlib.gzipSync(s));
 fs.writeFileSync(file+'.br',zlib.brotliCompressSync(s));
}
export function run(){
 const file=root+nav;
 const js=patchNavigation(fs.readFileSync(file,'utf8'));
 new Function(js);
 write(file,js);
 const index=root+'index.html';
 write(index,patchPage(fs.readFileSync(index,'utf8')));
 console.log('[R2281] preserve desktop lab chooser across reload and mask incomplete first paint');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)run();
