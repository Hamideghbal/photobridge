import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
function write(file,source){const bytes=Buffer.from(source);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes));}
const js=fs.readFileSync('scripts/r2346-android-bazaar.js','utf8');
const css=fs.readFileSync('scripts/r2346-android-bazaar.css','utf8');
const pages=['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html'];
for(const file of pages){
 let html=fs.readFileSync(file,'utf8');
 if(html.includes('id="pb2346AndroidBoot"'))continue;
 if(!/<head\b[^>]*>/i.test(html)||!/<\/head>/i.test(html))throw Error('Missing head: '+file);
 html=html.replace(/<head\b[^>]*>/i,m=>m+'\n<script id="pb2346AndroidBoot">'+js+'</script>\n');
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
// Ensure a fresh asset URL for existing service worker controlled clients.
for(const file of pages){
 let html=fs.readFileSync(file,'utf8');
 html=html.replace(/((?:photobridge-(?:runtime-v71[01]|pwa-v703|public-nav-v625|r1726-login-install)\.js)(?:\?[^"'<>\s]*)?)(?=["'])/g,m=>m.includes('android=r2346')?m:m+(m.includes('?')?'&':'?')+'android=r2346');
 write(file,html);
}
console.log('R2346 Android Bazaar routes enabled');
