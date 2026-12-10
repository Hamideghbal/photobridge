import fs from 'node:fs';
const file='dist/web/index.html', name='photobridge-r2254-mobile-order-dock.css';
const html=fs.readFileSync(file,'utf8');
if(!html.includes('</head>')) throw Error('[R2254] head missing');
fs.copyFileSync('scripts/r2254-mobile-order-dock.css','dist/web/'+name);
const script='photobridge-r2255-mobile-order-dock.js';
fs.copyFileSync('scripts/r2255-mobile-order-dock.js','dist/web/'+script);
if(!html.includes(name))fs.writeFileSync(file,html.replace('</head>','<link rel="stylesheet" href="/'+name+'?v=r2257"><script defer src="/'+script+'?v=r2257"></script></head>'));
else if(!html.includes(script))fs.writeFileSync(file,html.replace(name+'?v=r2254',name+'?v=r2257').replace('</head>','<script defer src="/'+script+'?v=r2257"></script></head>'));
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
console.log('[R2254] mobile order dock: midpoint band, overview plus, native composer actions');
