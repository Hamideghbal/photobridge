import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
test('R2254 final mobile-only dock delivered and midpoint is derived from same circle',()=>{
 const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');
 const html=fs.readFileSync('dist/web/index.html','utf8');
 assert(html.includes('/photobridge-r2254-mobile-order-dock.css?v=r2256'));
 assert(css.includes('@media(max-width:820px)'));
 assert(css.includes('--pb2254-band:calc(var(--pb2254-lift) + var(--pb2254-circle)/2)'));
 assert(css.includes('height:calc(var(--pb2254-dock-base) + var(--pb2254-band))'));
 assert(css.includes('html[data-pb1106-embedded],html[data-pb2255-frame]{--pb2254-dock-base:0px}'));
 assert(css.includes('body.pbF37PrintComposer :is(#pb765-add,#pb762-add){display:none!important}'));
});

test('R2255 real dock measurement, branding and native Back are delivered',()=>{
 const js=fs.readFileSync('dist/web/photobridge-r2255-mobile-order-dock.js','utf8');
 assert(js.includes('innerHeight-dock.getBoundingClientRect().top'));
 assert(js.includes('Powered by PhotoBridge'));
 assert(js.includes('native.click()'));
 assert(js.includes('DOMContentLoaded'));
 assert(fs.readFileSync('dist/web/index.html','utf8').includes('photobridge-r2255-mobile-order-dock.js?v=r2256'));
});

test('R2256 softer dock tint and original compact brand typography',()=>{const css=fs.readFileSync('dist/web/photobridge-r2254-mobile-order-dock.css','utf8');assert(css.includes('background:#d0dced!important'));assert(css.includes('font:600 9px/12px'));});
