import fs from 'node:fs';
import {brotliDecompressSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import test from 'node:test';
test('R2254 final mobile-only dock delivered and midpoint is derived from same circle',()=>{
 const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');
 const html=fs.readFileSync('dist/web/index.html','utf8');
 assert(html.includes('/photobridge-r2254-mobile-order-dock.css?v=r2266'));
 assert(css.includes('@media(max-width:820px)'));
 assert(css.includes('--pb2254-band:calc(var(--pb2254-lift) + var(--pb2254-circle)/2)'));
 assert(css.includes('bottom:var(--pb2254-dock-base)!important'));assert(css.includes('height:calc(var(--pb2254-band) + 12px)!important'));
 assert(css.includes('html[data-pb1106-embedded],html[data-pb2255-frame]{--pb2254-dock-base:0px}'));
 assert(css.includes('body.pbF37PrintComposer :is(#pb765-add,#pb762-add){display:none!important}'));
});

test('R2255 real dock measurement, branding and native Back are delivered',()=>{
 const js=fs.readFileSync('dist/web/photobridge-r2255-mobile-order-dock.js','utf8');
 assert(js.includes('innerHeight-dock.getBoundingClientRect().top'));
 assert(js.includes("createTextNode('Powered by ')"));assert(js.includes("name.textContent='PhotoBridge'"));
 assert(js.includes('native.click()'));
 assert(js.includes('DOMContentLoaded'));
 assert(fs.readFileSync('dist/web/index.html','utf8').includes('photobridge-r2255-mobile-order-dock.js?v=r2266'));
});

test('R2257 pale dock tint and smaller centered brand',()=>{const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');assert(css.includes('background:#e5edf8!important'));assert(css.includes('font:400 7px/10px'));});

test('R2257 band cannot cover the nav and brand uses viewport center',()=>{const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');assert(!css.includes('height:calc(var(--pb2254-dock-base) + var(--pb2254-band))'));assert(!css.includes('z-index:2147481484!important'));assert(css.includes('body.pb1106PanelOpen .photographerBottomAppNav.photographerBottomAppNav{z-index:2147483100!important}'));assert(css.includes('left:0!important;right:0!important;width:100%!important;bottom:calc(var(--pb2254-dock-base) + 2px)'));});

test('R2258 compact header and one brand',()=>{const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');assert(css.includes('footer.productFooter{display:none!important}'));assert(css.includes('strong{font-weight:700!important'));assert(css.includes('top:96px!important;left:auto!important;right:9px!important'));assert(css.includes('top:185px!important'));});

test('R2259 size picker is a full overlay with bounded scrollable options',()=>{const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');const modal=css.slice(css.indexOf('/* R2259:'));assert(modal.includes('z-index:2147483646!important'));assert(modal.includes('max-height:100%!important'));assert(modal.includes('overflow-y:auto!important'));assert(modal.includes('padding-bottom:calc(var(--pb2254-dock-base)'));});

test('R2260 mobile album uses the full outer scroll area and short Send',()=>{const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');const album=css.slice(css.indexOf('/* R2260:'));assert(album.includes('@media(max-width:820px)'));assert(album.includes('bottom:var(--pb2254-dock-base)!important'));assert(album.includes('overflow-y:auto!important'));assert(album.includes('height:auto!important;max-height:none!important;min-height:0!important;overflow:visible!important'));const js=fs.readFileSync('dist/web/photobridge-v904r100f41-header-date-name-fit.js','utf8');assert(js.includes("textContent=album?'ارسال':'ارسال فایل برای چاپ'"));});

test('R2261 album card chain is unbounded on mobile and actions sit inside band',()=>{const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');const s=css.slice(css.indexOf('/* R2261:'));assert(s.includes('inset:185px 0 var(--pb2254-dock-base) 0!important'));assert(s.includes('content-visibility:visible!important'));assert(s.includes('bottom:calc(var(--pb2254-dock-base) + 12px)!important'));const js=fs.readFileSync('dist/web/photobridge-v904r100f41-header-date-name-fit.js','utf8');assert(js.includes(fs.readFileSync('scripts/r2036-mobile-photo-actions.js.txt','utf8')),'real mobile action source stays verbatim');});

test('R2262 compressed release bytes equal plain bytes for every late web asset',()=>{
 for(const file of ['dist/web/index.html','dist/web/assets/index-UIRefine-v655-r84.js','dist/web/photobridge-v904r100f41-header-date-name-fit.js','dist/web/photobridge-r2254-mobile-order-dock.css','dist/web/photobridge-r2255-mobile-order-dock.js']){
  const raw=fs.readFileSync(file);
  assert.deepEqual(brotliDecompressSync(fs.readFileSync(file+'.br')),raw,file+' Brotli');
  assert.deepEqual(gunzipSync(fs.readFileSync(file+'.gz')),raw,file+' gzip');
 }
});

test('R2263 composer removes brand node; album layout is applied to actual mounted form; chat centers',()=>{
 const js=fs.readFileSync('dist/web/photobridge-r2255-mobile-order-dock.js','utf8');
 const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');
 assert(js.includes('if(composing||!active){brand?.remove();}'));
 assert(js.includes('if(album)albumLayout(main,area,album)'));
 assert(js.includes("top:'50dvh'"));
 assert(css.includes('>#pb2255Brand:not([hidden])'));
});

test('R2264 album uses one geometry owner, stable legacy labels and one footer',()=>{
 const js=fs.readFileSync('dist/web/photobridge-r2255-mobile-order-dock.js','utf8');
 const legacy=fs.readFileSync('dist/web/photobridge-v904r100f41-header-date-name-fit.js','utf8');
 const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');
 assert(js.includes('window.pb2264AlbumOwnsLayout='));
 assert(legacy.includes('if(sc&&!window.pb2264AlbumOwnsLayout?.())'));
 assert(legacy.includes('if(choose.textContent!==chooseText)'));
 assert(css.includes('.photographerAlbumListFlush,.photographerAlbumCreateFlush'));
});

test('R2265: no empty-list fetch loop, no observer-triggering identical counter write, no native mobile footer',()=>{
 const list=fs.readFileSync('dist/web/photobridge-ui-fixes-v765.js','utf8');
 const ui=fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8');
 assert(list.includes('if(!force&&albumFetchAt&&now-albumFetchAt<12000)'));
 assert(list.includes('if(c&&c.textContent!==String(counts[k]??0))'));
 assert(list.includes('if(b.innerHTML!==s.innerHTML)'));
 assert(ui.includes('!window.pbNativeStorage&&(D||Se==="album"))&&e.jsxs("footer"'));
});

test('R2266 album discard is native, confirmed, scoped to current draft, and aligned to photo discard',()=>{
 const ui=fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8');
 const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');
 const a=ui.indexOf('function Kv('),b=ui.indexOf('function ',a+12),kv=ui.slice(a,b);
 assert(kv.includes('className:"pb2266AlbumDiscard"'));
 assert(kv.includes('if(je){pb1865Cancel();return}'));
 assert(kv.includes('if(!window.confirm(msg))return;'));
 assert(kv.includes('await pb2266Writes.current.catch(()=>{});await Tu(Xe);'));
 assert(kv.includes('ce.current=[];pt([]);Ee(new Set);he.current=null;'));
 assert(css.includes('top:96px!important;left:9px!important;right:auto!important'));
});
