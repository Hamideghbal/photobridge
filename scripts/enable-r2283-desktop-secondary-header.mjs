import fs from 'node:fs';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';

const root='dist/web/';
const nav='photobridge-r1126-desktop-navigation.js';
function once(s,a,b){
 if(s.split(a).length!==2)throw Error('R2283 anchor: '+a);
 return s.replace(a,()=>b);
}
// Only the selected, ready document may supply a second header. An empty
// iframe, an explicit chooser, or the Gallery must never borrow old controls.
export function pb2283SecondaryBlocked(active,doc,awaitingFrame=false,loading=false,printReady=false){
 if(active==='gallery')return true;
 if(active!=='print'&&active!=='store')return false;
 if(awaitingFrame||loading||!doc?.body)return true;
 try{
  if(active==='print'){
   const q=new URLSearchParams(doc.defaultView.location.search);
   const chooser=doc.querySelector('#pbR99LabChooser');
   if(q.get('pbLabChooser')==='1'||(chooser&&!chooser.hidden&&doc.defaultView.getComputedStyle(chooser).display!=='none'))return true;
   return !printReady;
  }
  return doc.body.classList.contains('pbR96ChoosingStore')||
   !doc.querySelector('#frameCustomerNav,#pbR1123StoreDesktopNav');
 }catch{return true}
}
function pb2283BlockFor(active,doc,includeLoading=true){
 if(active!=='print'&&active!=='store')return active==='gallery';
 const panel=panels.get(active),requested=new URLSearchParams(location.search).get('pbDesktopPanel');
 const frame=panel?.querySelector('iframe'),loader=panel?.querySelector('.pb1126Loading');
 const awaitingFrame=(selected===active||requested===active)&&
  (!panel||panel.hidden||!doc||doc===document||frame?.contentDocument!==doc);
 let printReady=false;
 if(active==='print'&&!awaitingFrame&&doc?.body)try{printReady=pb2024PrintReady(doc)}catch{}
 return pb2283SecondaryBlocked(active,doc,awaitingFrame,includeLoading&&!!loader&&!loader.hidden,printReady);
}
function pb2283ApplyGate(){
 const active=selected||kind();
 const blocked=pb2283BlockFor(active,currentDocument());
 const root=document.documentElement;
 root.classList.toggle('pb2283SecondaryBlocked',blocked);
 if(blocked){
  const row=chrome?.querySelector('.pb1126Secondary');
  if(row&&!row.hidden)row.hidden=true;
 }
}
export function patchNavigation(source){
 // Guard both sides of the old renderer, including its early-return paths.
 source=once(source,' function render(){',[
  pb2283SecondaryBlocked.toString(),pb2283BlockFor.toString(),pb2283ApplyGate.toString(),
  ' function render(){pb2283ApplyGate();try{return pb2283RenderChrome()}finally{pb2283ApplyGate()}}',
  ' function pb2283RenderChrome(){'
 ].join('\n'));
 // The legacy chooser/readiness decision controls source cloning and
 // header geometry. Include current-document ownership in that decision.
 const re=/^([ \t]*const choosing=)(active==='store'\?[^\r\n;]*);/gm;
 if([...source.matchAll(re)].length!==1)throw Error('R2283 desktop choosing expression missing');
 source=source.replace(re,(_,prefix,expression)=>prefix+'('+expression+')||((active==="print"||active==="store")&&pb2283BlockFor(active,doc,false));');
 // Gallery has no secondary row; don't even clone its generic tool buttons.
 source=once(source,'const sources=choosing?[]:',"const sources=choosing||active==='gallery'?[]:");
 source=once(source,'const panel=preparePanel(key);',
  "if(['print','gallery','store'].includes(key))document.documentElement.classList.add('pb2283SecondaryBlocked');\n  const panel=preparePanel(key);");
 source=once(source,' function openPrintChooser(doc){',
  " function openPrintChooser(doc){\n  document.documentElement.classList.add('pb2283SecondaryBlocked');");
 return source;
}
const css=String.raw`
@media(min-width:821px){
 /* Hide the entire row, including its reserved height and sibling finance
    header. Existing 72px chooser/Gallery geometry stays authoritative. */
 html.pb1126Desktop.pb2283SecondaryBlocked body #pb1126ChromeHost #pb1126DesktopHeader{
  height:72px!important;min-height:72px!important;max-height:72px!important;grid-template-rows:72px!important
 }
 html.pb1126Desktop.pb2283SecondaryBlocked body #pb1126ChromeHost #pb1126DesktopHeader > :is(.pb1126Secondary,.pb1632FinanceTabs){
  display:none!important;visibility:hidden!important;pointer-events:none!important;height:0!important;min-height:0!important;max-height:0!important
 }
 html.pb1126Desktop.pb2283SecondaryBlocked body #pb1126ChromeHost #pb1126DesktopHeader .roleHeaderToolButtons{
  display:none!important;visibility:hidden!important;pointer-events:none!important
 }
}
`;
export function patchPage(html){
 if(!html.includes('</head>'))throw Error('R2283 head missing');
 html=once(html,'</head>','<style id="pb2283SecondaryOwnership">'+css+'</style></head>');
 const re=/src="\/photobridge-r1126-desktop-navigation\.js\?[^"]+"/g;
 if([...html.matchAll(re)].length!==1)throw Error('R2283 nav reference missing');
 return html.replace(re,url=>url.includes('&panelIsolation=r2282')?
  url.replace('&panelIsolation=r2282','&secondaryOwner=r2283&panelIsolation=r2282'):
  url.slice(0,-1)+'&secondaryOwner=r2283"');
}
function write(file,s){
 fs.writeFileSync(file,s);
 fs.writeFileSync(file+'.gz',zlib.gzipSync(s));
 fs.writeFileSync(file+'.br',zlib.brotliCompressSync(s));
}
export function run(){
 const js=patchNavigation(fs.readFileSync(root+nav,'utf8'));
 new Function(js);
 write(root+nav,js);
 write(root+'index.html',patchPage(fs.readFileSync(root+'index.html','utf8')));
 console.log('[R2283] prevent stale secondary header paint during desktop tab restore and navigation');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)run();
