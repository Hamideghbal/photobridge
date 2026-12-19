import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchBook,patchPage} from './enable-r2344-photographer-shell.mjs';
test('R2345 native startup uses precisely the existing tab brand and no favicon loader',()=>{
 const page=fs.readFileSync('dist/web/index.html','utf8');
 assert.ok(page.indexOf('id="pb2285Boot"')>=0);
 assert.ok(page.indexOf('id="pb2285Boot"')<page.indexOf('id="pb2344NativePrepaint"'));
 assert.match(page,/window\.pb2287Brand\(cover\.attachShadow\(\{mode:'open'\}\),0\)/);
 assert.match(page,/cover\?\.remove\(\)/);
 assert.doesNotMatch(page,/pb2344Booting body::before\{[^}]*url\(/);
 const css=page.match(/<style id="pb2344NativePrepaint">([\s\S]*?)<\/style>/)[1];
 assert.match(css,/\.pb1126MainNav>button\[data-pb1126-kind\]\{[^}]*font-size:clamp\(11px,1vw,14px\)!important;font-weight:800!important/);
 assert.equal(patchPage(page),page);
});
test('R2345 rental cancellation preserves pending-only guard, confirmation and API path',async()=>{
 const page=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 assert.equal(patchBook(page),page);
 const source=page.match(/async function cancelBooking\(id,statusValue\)\{[^\n]+/)[0];
 assert.doesNotMatch(source,/\bconfirm\(|\balert\(/);
 assert.match(page,/dialog\.showModal\(\)/);
 assert.match(page,/back\.autofocus=true/);
 assert.match(page,/لغو سفارش/);
 let calls=[],answer=false;
 const fn=vm.runInNewContext('('+source+')',{pb2345BookingDialog:async()=>answer,api:async(...a)=>calls.push(a),loadBookings:async()=>{},loadFinance:async()=>{}});
 await fn('42','pending_approval');assert.equal(calls.length,0);
 answer=true;await fn('42','reserved');assert.equal(calls.length,0);
 await fn('42','pending_approval');assert.equal(calls.length,1);
 assert.equal(calls[0][0],'/api/customer/equipment-rental/bookings/42/cancel');
 assert.equal(calls[0][1].method,'POST');
});

test('R2351 legacy store iframe uses only the outer header; modern client is unaffected',()=>{
 const source=patchPage('<html><head></head><body></body></html>');
 const boot=source.match(/<script>([\s\S]*?)<\/script>/)[1];
 const run=(chrome,embedded)=>{
  const classes=new Set(),window={};window.top=embedded?{}:window;
  const document={documentElement:{classList:{add:x=>classes.add(x)}}};
  vm.runInNewContext(boot,{window,document,navigator:{userAgent:'Mozilla Chrome/'+chrome+'.0.0.0 PhotoBridgePhotographerDesktop/1.0.27'},location:{pathname:'/equipment-rental/book',search:embedded?'?pbDesktopContent=1&pbDesktopFrameStore=1':''},URLSearchParams});
  return classes;
 };
 assert(run(108,true).has('pb2351LegacyEmbedded'));
 assert(!run(108,false).has('pb2351LegacyEmbedded'));
 assert(!run(140,true).has('pb2351Legacy'));
 const css=source.match(/<style id="pb2344NativePrepaint">([\s\S]*?)<\/style>/)[1];
 assert.match(css,/pb2351LegacyEmbedded body #pb1126ChromeHost/);
 assert.match(css,/pb2351LegacyEmbedded body \.photographerHomeModeNav\{display:none!important/);
 assert.match(css,/pb2351Legacy\.pb1126Desktop[^\n]*>button\[data-pb1126-kind\]\{font-size:13px!important/);
 assert.match(css,/pb1126Loading:has\(button\)\+\.pb2287Loading\{display:none!important\}/);
});
