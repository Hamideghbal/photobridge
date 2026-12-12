import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const project=path.resolve(process.argv[2]||'../../web-release');
const web=path.join(project,'dist/web');
const output=path.resolve('app/src/main/assets/bundled-ui');
const revision=(await fs.readFile(path.join(project,'DEPLOY_REVISION.txt'),'utf8')).trim();
assert(revision&&revision!=='unknown');
const ext={'.js':'application/javascript','.css':'text/css','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
const files={};let total=0;
await fs.rm(output,{recursive:true,force:true});
await fs.mkdir(path.join(output,'web'),{recursive:true});
async function walk(dir,relative=''){
 for(const item of await fs.readdir(dir,{withFileTypes:true})){
  const rel=relative?relative+'/'+item.name:item.name;
  if(!/^[A-Za-z0-9_./-]+$/.test(rel)||rel.includes('..')||/^(desktop-ui|lab-desktop-ui|uploads|api)(\/|$)/i.test(rel))continue;
  const src=path.join(dir,item.name);
  if(item.isDirectory()){await walk(src,rel);continue;}
  if(!item.isFile())continue;
  const mime=ext[path.extname(rel).toLowerCase()];
  if(!mime)continue;
  const bytes=(await fs.stat(src)).size;if(bytes>8*1024*1024)continue;
  const dest=path.join(output,'web',rel);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.copyFile(src,dest);
  files['/'+rel]=mime;total+=bytes;
 }
}
await walk(web);
const launchHtml=(await fs.readFile(path.join(project,'scripts/r1838-unified-launch.html'),'utf8')).replace('<!-- PB1838_USER_VECTOR -->',await fs.readFile(path.join(project,'scripts/r1838-user-logo.svg'),'utf8'));
const launchCss=await fs.readFile(path.join(project,'scripts/r1838-unified-launch.css'),'utf8');
const launchCode=`(()=>{const html=${JSON.stringify(launchHtml)},css=${JSON.stringify(launchCss)};let overlay=null,timer,watch;
window.pbAndroidLabLoader=function(show){if(!show){clearTimeout(timer);watch?.disconnect();overlay?.remove();overlay=null;return}if(overlay?.isConnected)return;const d=document;const original=d.getElementById("pbR1361MobileSplash");if(original&&getComputedStyle(original).display!=="none")return;
const style=d.getElementById("pbAndroidLaunchStyle")||d.createElement("style");style.id="pbAndroidLaunchStyle";style.textContent="html body:has(>#pbAndroidLabLaunch)>#pbAndroidLabLaunch{display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important}html body:has(>#pbAndroidLabLaunch)>#pbR1361MobileSplash,html body:has(>#pbAndroidLabLaunch)>#pb2253LabFeedback{display:none!important}";if(!style.isConnected)d.head.append(style);const host=d.createElement("div");host.id="pbAndroidLabLaunch";host.style.cssText="position:fixed;inset:0;z-index:2147483647;pointer-events:auto";const shadow=host.attachShadow({mode:"open"});shadow.innerHTML="<style>"+css+" #pbR1361MobileSplash{display:flex!important;visibility:visible!important;opacity:1!important;}</style>"+html;shadow.querySelector("small").textContent="در حال ورود به لابراتوار…";d.body.append(host);overlay=host;const card=d.querySelector(".pbR99LabCard.pbAndroidEntering");if(card){watch=new MutationObserver(()=>{if(!card.isConnected)window.pbAndroidLabLoader(false)});watch.observe(d.body,{childList:true,subtree:true});}clearTimeout(timer);timer=setTimeout(()=>window.pbAndroidLabLoader(false),12000);};
})();`;
await fs.writeFile(path.resolve('app/src/main/assets/local-launch.js'),launchCode);
await fs.mkdir(path.join(output,'pages'),{recursive:true});
for(const [name,source] of [['index.html','dist/web/index.html'],['rental.html','dist/api/equipment-rental-portal.html'],['book.html','dist/api/equipment-rental-book.html']]){
 const html=await fs.readFile(path.join(project,source),'utf8');
 assert(/<head\b[^>]*>/i.test(html),'missing application head: '+source);
 if(name==='index.html'){assert((html.match(/id="pbR1361MobileSplash"/g)||[]).length===1,'one approved logo animation required');assert(html.includes('data-launch="r1838-user"'),'approved animated logo required');}
 const local=html.replace(/<head\b[^>]*>/i,m=>m+'<script>window.pbAndroidOfflineShell=true;</script>');
 await fs.writeFile(path.join(output,'pages',name),local);
}
assert(files['/assets/index-UIRefine-v655-r84.js']);assert(files['/assets/index-UIRefine-v586.css']);
const main=await fs.readFile(path.join(web,'assets/index-UIRefine-v655-r84.js'),'utf8');
assert(main.includes('PB2273 public owner recovery'),'final server UI required');
assert(total<100*1024*1024,'public UI unexpectedly large');
await fs.writeFile(path.join(output,'manifest.json'),JSON.stringify({revision,files}));
const pwa=JSON.parse(await fs.readFile(path.join(web,'photobridge.webmanifest'),'utf8'));
const icon=pwa.icons.find(i=>i.sizes==='512x512'&&i.type==='image/png');
assert(icon&&/^\/[A-Za-z0-9_.-]+\.png$/.test(icon.src));
const src=path.join(web,icon.src.slice(1));await fs.access(src);
const sharp=createRequire(path.join(project,'package.json'))('sharp');
const draw=path.resolve('app/src/main/res/drawable-nodpi');await fs.mkdir(draw,{recursive:true});
const originalSymbol=await fs.readFile(path.join(project,'scripts/r1838-user-symbol.svg'));
const largeSymbol=await sharp(originalSymbol).resize({width:164}).png().toBuffer();
const largeMeta=await sharp(largeSymbol).metadata();
await sharp({create:{width:192,height:192,channels:4,background:'#F7F1E7'}}).composite([{input:largeSymbol,left:14,top:Math.round((192-largeMeta.height)/2)}]).png().toFile(path.join(draw,'photobridge_launcher.png'));
const symbol=(await fs.readFile(path.join(project,'scripts/r1838-user-symbol.svg'),'utf8')).replaceAll('#3B2E24','#FFFFFF').replaceAll('#F7F1E7','#000000');
const rendered=await sharp(Buffer.from(symbol)).resize(88,88,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
for(let i=0;i<rendered.data.length;i+=4){rendered.data[i+3]=Math.round(rendered.data[i+3]*rendered.data[i]/255);rendered.data[i]=rendered.data[i+1]=rendered.data[i+2]=255;}
await sharp(rendered.data,{raw:{width:rendered.info.width,height:rendered.info.height,channels:4}}).png().toFile(path.join(draw,'photobridge_notice.png'));
console.log('Packaged '+Object.keys(files).length+' public resources, '+total+' bytes; official icon '+icon.src+'; '+revision);
