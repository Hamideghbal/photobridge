import fs from 'node:fs';
import {brotliCompressSync,gzipSync,constants} from 'node:zlib';
const file='dist/web/index.html', name='photobridge-r2254-mobile-order-dock.css';
const html=fs.readFileSync(file,'utf8');
if(!html.includes('</head>')) throw Error('[R2254] head missing');
fs.copyFileSync('scripts/r2254-mobile-order-dock.css','dist/web/'+name);
const script='photobridge-r2255-mobile-order-dock.js';
fs.copyFileSync('scripts/r2255-mobile-order-dock.js','dist/web/'+script);
if(!html.includes(name))fs.writeFileSync(file,html.replace('</head>','<link rel="stylesheet" href="/'+name+'?v=r2262"><script defer src="/'+script+'?v=r2262"></script></head>'));
else if(!html.includes(script))fs.writeFileSync(file,html.replace(name+'?v=r2254',name+'?v=r2262').replace('</head>','<script defer src="/'+script+'?v=r2262"></script></head>'));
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
finalHtml=finalHtml.replace(/(?:index-UIRefine-v655-r84|photobridge-v904r100f41-header-date-name-fit)\.js\?[^"'<>\s]+/g,u=>u.includes('compactComposer=r2262')?u:u+'&compactComposer=r2262');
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

// R2262: this is the last web writer. Never deliver a previous revision from
// the precompressed .br/.gz file after the plain asset has been changed.
for(const path of [file,bundle,legacy,'dist/web/'+name,'dist/web/'+script]){
 const bytes=fs.readFileSync(path);
 fs.writeFileSync(path+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
 fs.writeFileSync(path+'.gz',gzipSync(bytes));
}
