import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
function write(file,source){const bytes=Buffer.from(source);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes));}
const js=fs.readFileSync('scripts/r2346-android-bazaar.js','utf8');
const css=fs.readFileSync('scripts/r2346-android-bazaar.css','utf8');
const pages=['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html'];
for(const file of pages){
 let html=fs.readFileSync(file,'utf8');
 // Replace old inline assets if the input already contains R2346.
 html=html.replace(/<script id="pb2346AndroidBoot"[^>]*>[\s\S]*?<\/script>\s*/g,'').replace(/<style id="pb2346AndroidStyle">[\s\S]*?<\/style>\s*/g,'');
 if(!/<head\b[^>]*>/i.test(html)||!/<\/head>/i.test(html))throw Error('Missing head: '+file);
 html=html.replace(/<head\b[^>]*>/i,m=>m+'\n<script id="pb2346AndroidBoot" data-release="r2352">'+js+'</script>\n');
 html=html.replace(/<\/head>/i,'<style id="pb2346AndroidStyle">'+css+'</style>\n</head>');
 write(file,html);
}
// Route legacy programmatic handlers too (capture listener handles existing buttons).
for(const [file,pattern] of [
 ['dist/web/photobridge-runtime-v711.js',/window\.PB710InstallApp=window\.PB711InstallApp=async\(\)=>\{/],
 ['dist/web/photobridge-runtime-v710.js',/window\.PB710InstallApp=async\(\)=>\{/],
 ['dist/web/photobridge-pwa-v703.js',/async function requestInstall\(\)\{/],
 ['dist/web/photobridge-public-nav-v625.js',/function requestMobileInstall\(\)\{/],
 ['dist/web/photobridge-r1726-login-install.js',/el\.querySelector\('\.pbR1726InstallAction'\)\.addEventListener\('click',async\(\)=>\{/]
]){
 let source=fs.readFileSync(file,'utf8');
 if(source.includes('/* R2346 install */'))continue;
 if(!pattern.test(source))throw Error('Missing install handler: '+file);
 source=source.replace(pattern,m=>m+'\n    /* R2346 install */ if(window.pb2346Android)return window.pb2346Android.open();');
 write(file,source);
}
// R2352: the public marketing pages have a normal top header only.
// The authenticated photographer/lab/store docks are separate owners.
const publicNav='dist/web/photobridge-public-nav-v625.js';
let nav=fs.readFileSync(publicNav,'utf8');
if(!nav.includes('/* R2352 account-only dock */')){
 const dock=/function isMobileDockRoute\(path\)\s*\{\s*path=normalize\(path\);\s*return isPublicRoute\(path\);\s*\}/g;
 if([...nav.matchAll(dock)].length!==1)throw Error('R2352 public dock anchor missing');
 nav=nav.replace(dock,'function isMobileDockRoute(path){/* R2352 account-only dock */return false;}');
 write(publicNav,nav);
}
// Ensure a fresh asset URL for existing service worker controlled clients.
for(const file of pages){
 let html=fs.readFileSync(file,'utf8');
 html=html.replace(/((?:photobridge-(?:runtime-v71[01]|pwa-v703|public-nav-v625|r1726-login-install)\.js)(?:\?[^"'<>\s]*)?)(?=["'])/g,m=>/android=r\d+/.test(m)?m.replace(/android=r\d+/,'android=r2352'):m+(m.includes('?')?'&':'?')+'android=r2352');
 write(file,html);
}
console.log('R2346 Android Bazaar routes enabled');
