import fs from 'node:fs';
import {brotliCompressSync,gzipSync,constants} from 'node:zlib';
const file='dist/web/index.html', name='photobridge-r2254-mobile-order-dock.css';
const html=fs.readFileSync(file,'utf8');
if(!html.includes('</head>')) throw Error('[R2254] head missing');
fs.copyFileSync('scripts/r2254-mobile-order-dock.css','dist/web/'+name);
const script='photobridge-r2255-mobile-order-dock.js';
fs.copyFileSync('scripts/r2255-mobile-order-dock.js','dist/web/'+script);
if(!html.includes(name))fs.writeFileSync(file,html.replace('</head>','<link rel="stylesheet" href="/'+name+'?v=r2265"><script defer src="/'+script+'?v=r2265"></script></head>'));
else if(!html.includes(script))fs.writeFileSync(file,html.replace(name+'?v=r2254',name+'?v=r2265').replace('</head>','<script defer src="/'+script+'?v=r2265"></script></head>'));
// The circle is a short Send label, while its real handler and accessible name are unchanged.
const legacy='dist/web/photobridge-v904r100f41-header-date-name-fit.js';
let js=fs.readFileSync(legacy,'utf8');
const old="r.querySelector('.pbF37Send').textContent=album?'ارسال آلبوم برای چاپ':'ارسال فایل برای چاپ'";
if(js.includes(old)){
 js=js.replace(old,"r.querySelector('.pbF37Send').textContent=album?'ارسال':'ارسال فایل برای چاپ';r.querySelector('.pbF37Send').setAttribute('aria-label',album?'ارسال آلبوم برای چاپ':'ارسال فایل برای چاپ')");
 fs.writeFileSync(legacy,js);
 let h=fs.readFileSync(file,'utf8');
 h=h.replace(/photobridge-v904r100f41-header-date-name-fit\.js\?[^"'<>\s]+/g,u=>u.includes('orderDock=r2254')?u:u+'&orderDock=r2254');
 fs.writeFileSync(file,h);
}
// Final mobile geometry only; earlier historical patch assertions have already run.
const bundle='dist/web/assets/index-UIRefine-v655-r84.js';
let ui=fs.readFileSync(bundle,'utf8');
const nativeInset='inset:"241px 0px "+bottom+" 0px",top:"241px",bottom';
if(!ui.includes(nativeInset))throw Error('[R2258] native mobile inset anchor missing');
ui=ui.replace(nativeInset,'inset:"185px 0px "+bottom+" 0px",top:"185px",bottom');
fs.writeFileSync(bundle,ui);
let layout=fs.readFileSync(legacy,'utf8');
if(!layout.includes("top:'185px'")||!layout.includes('top=comp?241:'))throw Error('[R2258] legacy mobile inset anchor missing');
layout=layout.replace('top=comp?241:','top=comp?185:');
fs.writeFileSync(legacy,layout);
let finalHtml=fs.readFileSync(file,'utf8');
finalHtml=finalHtml.replace(/(?:index-UIRefine-v655-r84|photobridge-v904r100f41-header-date-name-fit)\.js\?[^"'<>\s]+/g,u=>u.includes('compactComposer=r2265')?u:u+'&compactComposer=r2265');
fs.writeFileSync(file,finalHtml);
// R2260: album viewport is not the photo-only inner scroll column.
const legacyLayout='dist/web/photobridge-v904r100f41-header-date-name-fit.js';
let albumLayout=fs.readFileSync(legacyLayout,'utf8');
const albumLabel="r.querySelector('.pbF37Send').textContent=album?'ارسال':'ارسال فایل برای چاپ'";
if(!albumLayout.includes(albumLabel))throw Error('[R2260] short album label anchor missing');
albumLayout=albumLayout.replace(albumLabel,"r.querySelector('.pbF37Send').textContent=album?'ارسال':'ارسال فایل برای چاپ'");
const legacyBottom="bottom:'78px',height:'auto'";
if(!albumLayout.includes(legacyBottom))throw Error('[R2260] legacy album viewport anchor missing');
albumLayout=albumLayout.replace(legacyBottom,"bottom:albumComposer()&&(document.documentElement.hasAttribute('data-pb1106-embedded')||document.documentElement.hasAttribute('data-pb2255-frame'))?'0px':'78px',height:'auto'");
fs.writeFileSync(legacyLayout,albumLayout);
console.log('[R2254] mobile order dock: midpoint band, overview plus, native composer actions');

// R2264: do not let the historical 241px / 78px writers compete with the
// live mobile album viewport. Keep F41 actions, navigation and native handlers.
const changedAlbumWriters=[];
function guardAlbumWriter(filename,anchor,guard){
 const path='dist/web/'+filename;
 let source=fs.readFileSync(path,'utf8');
 if(source.split(anchor).length!==2)throw Error('[R2264] writer anchor '+filename+': '+anchor);
 source=source.replace(anchor,anchor+'\n    if('+guard+')return;');
 fs.writeFileSync(path,source);changedAlbumWriters.push(path);
}
const composingGuard='window.pb2264AlbumOwnsLayout?.()';
const albumGuard='window.pb2264AlbumOwnsLayout?.()||window.pb2264AlbumList?.()';
guardAlbumWriter('photobridge-ui-fixes-v765.js','function syncGeometry(w){\n    if(pb2036MobilePhoto(w))return;',albumGuard);
guardAlbumWriter('photobridge-ui-fixes-v765.js','if(pb2036MobilePhoto(w)){ensureModeActions(w);return;}',composingGuard);
guardAlbumWriter('photobridge-ui-fixes-v768.js','if(pb2036MobilePhoto(w)){wasComposing=composing(w);entryDueUntil=0;return;}',composingGuard);
guardAlbumWriter('photobridge-r1310-layout.js','if(pb2042PhotoWorkspace())return;',albumGuard);
guardAlbumWriter('photobridge-ui-fixes-v749.js','if(pb2042PhotoWorkspace())return;',albumGuard);
for(const filename of ['photobridge-v815-print-finance-tabs.js','photobridge-v816-print-finance-unify.js','photobridge-v817-print-header-stability.js','photobridge-v818-print-finance-composer-fix.js']){
 guardAlbumWriter(filename,'if(pb2042PhotoWorkspace())return;',composingGuard);
}
const legacyFinal=fs.readFileSync(legacy,'utf8');
let stableLegacy=legacyFinal.replace('if(sc){const map={position:', 'if(sc&&!window.pb2264AlbumOwnsLayout?.()){const map={position:');
if(stableLegacy===legacyFinal)throw Error('[R2264] F41 geometry anchor missing');
const labels="r.querySelector('.pbF37Choose').textContent=album?'انتخاب فایل آلبوم':'انتخاب فایل / عکس';r.querySelector('.pbF37Send').textContent=album?'ارسال':'ارسال فایل برای چاپ';r.querySelector('.pbF37Send').setAttribute('aria-label',album?'ارسال آلبوم برای چاپ':'ارسال فایل برای چاپ')";
if(!stableLegacy.includes(labels))throw Error('[R2264] F41 label anchor missing');
stableLegacy=stableLegacy.replace(labels,"const choose=r.querySelector('.pbF37Choose'),send=r.querySelector('.pbF37Send'),chooseText=album?'انتخاب فایل آلبوم':'انتخاب فایل / عکس',sendText=album?'ارسال':'ارسال فایل برای چاپ',aria=album?'ارسال آلبوم برای چاپ':'ارسال فایل برای چاپ';if(choose.textContent!==chooseText)choose.textContent=chooseText;if(send.textContent!==sendText)r.querySelector('.pbF37Send').textContent=album?'ارسال':'ارسال فایل برای چاپ';if(send.getAttribute('aria-label')!==aria)send.setAttribute('aria-label',aria)");
stableLegacy=stableLegacy.replace("const comp=orderComposer();r.hidden=!comp;if(comp){","const comp=orderComposer();if(r.hidden===comp)r.hidden=!comp;if(comp){");
stableLegacy=stableLegacy.replace("r.querySelector('.pbF37Choose').disabled=!a||!!a.disabled;r.querySelector('.pbF37Send').disabled=!b||!!b.disabled;","if(r.querySelector('.pbF37Choose').disabled!==(!a||!!a.disabled))r.querySelector('.pbF37Choose').disabled=!a||!!a.disabled;if(r.querySelector('.pbF37Send').disabled!==(!b||!!b.disabled))r.querySelector('.pbF37Send').disabled=!b||!!b.disabled;");
fs.writeFileSync(legacy,stableLegacy);
let stableEntry=fs.readFileSync(file,'utf8');
for(const writer of changedAlbumWriters){
 const asset=writer.split('/').pop();
 stableEntry=stableEntry.replace(new RegExp(asset.replaceAll('.','\\.')+'\\?[^"\x27<>\\s]+','g'),url=>url.includes('albumStable=r2265')?url:url+'&albumStable=r2265');
}
fs.writeFileSync(file,stableEntry);

// R2265: repair a self-triggering childList observer and an empty-result
// request loop. Preserve real status filtering and refresh after the TTL.
const listWriter='dist/web/photobridge-ui-fixes-v765.js';
let list=fs.readFileSync(listWriter,'utf8');
function replaceRequired(s,a,b){
 if(!s.includes(a))throw Error('[R2265] missing anchor '+a);
 return s.replace(a,b);
}
list=replaceRequired(list,'if(!force&&albumRows.length&&now-albumFetchAt<12000)','if(!force&&albumFetchAt&&now-albumFetchAt<12000)');
list=replaceRequired(list,'.catch(()=>albumRows)\n      .finally(()=>{albumFetchPromise=null;schedule()})','.catch(()=>{albumFetchAt=Date.now();return albumRows})\n      .finally(()=>{albumFetchPromise=null;schedule()})');
list=replaceRequired(list,'if(c)c.textContent=String(counts[k]??0)','if(c&&c.textContent!==String(counts[k]??0))c.textContent=String(counts[k]??0)');
list=replaceRequired(list,'b.innerHTML=s.innerHTML;b.classList.toggle','if(b.innerHTML!==s.innerHTML)b.innerHTML=s.innerHTML;b.classList.toggle');
list=replaceRequired(list,"if(key!==albumStage)card.style.setProperty('display','none','important');\n      else card.style.removeProperty('display');","if(key!==albumStage){if(card.style.getPropertyValue('display')!=='none'||card.style.getPropertyPriority('display')!=='important')card.style.setProperty('display','none','important')}\n      else if(card.style.getPropertyValue('display')==='none')card.style.removeProperty('display');");
fs.writeFileSync(listWriter,list);
// Omit the native footer in the actual photographer React shell, so no
// transition frame or selector race can create a second mobile dock brand.
let photographerUI=fs.readFileSync(bundle,'utf8');
const footer='e.jsxs("footer",{className:"productFooter",children:["Powered by ",e.jsx("b",{children:"PhotoBridge"})]})';
const tail='`simple-upload:${_e}`),'+footer;
photographerUI=replaceRequired(photographerUI,tail,'`simple-upload:${_e}`),!(window.matchMedia("(max-width:820px)").matches&&!window.pbNativeStorage&&(D||Se==="album"))&&'+footer);
fs.writeFileSync(bundle,photographerUI);

// R2262: this is the last web writer. Never deliver a previous revision from
// the precompressed .br/.gz file after the plain asset has been changed.
for(const path of [...new Set([file,bundle,legacy,'dist/web/'+name,'dist/web/'+script,...changedAlbumWriters])]){
 const bytes=fs.readFileSync(path);
 fs.writeFileSync(path+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
 fs.writeFileSync(path+'.gz',gzipSync(bytes));
}
