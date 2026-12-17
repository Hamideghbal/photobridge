import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {EventEmitter} from 'node:events';
import {matchesFilter,patchBook,patchNav,patchStock} from './enable-r2329-store-controls.mjs';
test('category and brand are both applied, with normalized values',()=>{
 assert(matchesFilter('camera','Sony','camera','sony'));
 assert(!matchesFilter('camera','Canon','camera','Sony'));
 assert(!matchesFilter('lens','Sony','camera','Sony'));
 assert(matchesFilter('lens','Sony','all','Sony'));
 assert(matchesFilter(' Tripod Head ','Sony','tripod_head','all'));
});
test('final shared store has compact labels, stable selected rows and explicit chooser',()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 assert.equal(patchBook(html),html);
 assert.match(html,/id="pb2329StoreRuntime"/);
 assert.match(html,/syncFilterButtonsR68\(kind\)/);
 assert.match(html,/pb2329RenderedShop===String\(shopId\)/);
 assert.match(html,/pick\.disabled\)return;/);
 assert.match(html,/e\.preventDefault\(\);pick\.click\(\)/);
 assert.match(html,/\+\+shopSelectionEpoch;\+\+shopLoadToken;shopId=''/);
 assert.match(html,/font-size:11.5px!important/);
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 const nav=fs.readFileSync('dist/web/photobridge-r1126-desktop-navigation.js','utf8');
 assert.equal(patchNav(nav),nav);assert.match(nav,/pb2329ReturnStoreChooser/);
 const stock=fs.readFileSync('dist/web/photobridge-r1095-customer-stock.js','utf8');
 assert.equal(patchStock(stock),stock);assert.match(stock,/lastFetch=0\}status/);assert.match(stock,/cartKey\(b\)!==cartKey\(body\(\)\)/);assert.match(stock,/await pb2328Send\(\)/);
});
test('native updater checks target even while unsafe, applies only when safe and confirms hidden window',async()=>{
 const require=createRequire(import.meta.url),{createUiUpdater}=require('../apps/photographer-desktop/ui-update.cjs');
 const old='2026-12-17-r2328-rental-cart-edit',target='2026-12-17-r2329-store-auto-ui';
 let loaded=old,safe=false,checks=0,applied=0,reloads=0,hiddenArg=false;
 const wc=Object.assign(new EventEmitter(),{
  getURL:()=> 'https://photobridge.ir/photographer',isLoading:()=>false,
  executeJavaScript:async code=>{if(code.includes('showApplied'))return;hiddenArg=code.endsWith('(true)');return {revision:loaded,ready:true,safe}},
  reloadIgnoringCache(){reloads++;loaded=target;this.emit('did-finish-load')}
 });
 const updater=createUiUpdater({win:{webContents:wc,isVisible:()=>false},ses:{fetch:async()=>({ok:true,text:async()=>'<meta name="pb-photo-ui-revision" content="'+target+'">' }),clearCache:async()=>{}},online:()=>true,delay:async()=>{},now:()=>100000,onCheck:()=>checks++,onApplied:()=>applied++});
 assert.equal((await updater.run()).status,'deferred');assert.equal(checks,1);assert.equal(reloads,0);assert(hiddenArg);
 safe=true;assert.equal((await updater.run()).status,'applied');assert.equal(reloads,1);assert.equal(applied,1);
 assert.equal(wc.listenerCount('did-finish-load'),0);
 const desktop=fs.readFileSync('apps/photographer-desktop/desktop.cjs','utf8');
 assert.match(desktop,/const checkUi=\(\)=>\{if\(!win.isDestroyed\(\)&&net.isOnline\(\)&&!trayBusy\)/);
 assert.match(desktop,/setTimeout\(checkUi,7000\)/);
 const launch=fs.readFileSync('scripts/r2314-launch.js','utf8');
 assert.match(launch,/\(!allowHidden&&document.hidden\)/);
});
