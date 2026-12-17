import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {paintDays,patchBook,patchNav,patchCalendar,titleRuntime,style} from './enable-r2330-rental-calendar-dialog.mjs';
test('date selection retains original buttons and all selected days have equal state',()=>{
 let writes=0,clicked='';
 const make=iso=>({dataset:{date:iso},classes:new Set(),classList:{},setAttribute(key,value){this[key]=value}});
 const buttons=['2026-12-17','2026-12-18','2026-12-19'].map(make);
 for(const b of buttons)b.classList.toggle=(k,v)=>v?b.classes.add(k):b.classes.delete(k);
 const root={dataset:{},set innerHTML(value){writes++},querySelector:()=>buttons[0],querySelectorAll:()=>buttons};
 const choose=iso=>{clicked=iso};
 paintDays(root,'initial','month1','2026-12-17','',choose);
 assert.equal(buttons[1]['aria-pressed'],'false');
 paintDays(root,'ignored','month1','2026-12-17','2026-12-19',choose);
 assert.equal(writes,1);
 for(const b of buttons){assert(b.classes.has('pb2330SelectedDay'));assert.equal(b['aria-pressed'],'true')}
 buttons[1].onclick();assert.equal(clicked,'2026-12-18');
 paintDays(root,'ignored','month1','2026-12-17','2026-12-18',choose);
 assert.equal(buttons[2]['aria-pressed'],'false');
 paintDays(root,'next','month2','','',choose);assert.equal(writes,2);
});
test('click on actual Store title returns chooser, while in-flight booking cannot be interrupted',()=>{
 let listener,returns=0,stopped=0,prevented=0;
 const env={window:{addEventListener:(name,fn,capture)=>{assert.equal(name,'click');assert(capture);listener=fn},pb2329ReturnStoreChooser(){returns++;return true}},document:{body:{classList:{contains:()=>false}}},shopId:'shop',pb2328Sending:false,pb2100Submitting:false};
 vm.createContext(env);vm.runInContext('('+titleRuntime.toString()+')()',env);
 const event={target:{closest:s=>s.includes('#storeIdentityToggle')},preventDefault(){prevented++},stopImmediatePropagation(){stopped++}};
 listener(event);assert.equal(returns,1);assert.equal(prevented,1);assert.equal(stopped,1);
 env.pb2328Sending=true;listener(event);assert.equal(returns,1);assert.equal(env.window.pb2330ReturnStoreChooser(),false);
});
test('final shared mobile and Windows UI includes enabled titles, fixed footer and bundled project font',()=>{
 const b=fs.readFileSync('dist/api/equipment-rental-book.html','utf8'),nav=fs.readFileSync('dist/web/photobridge-r1126-desktop-navigation.js','utf8'),cal=fs.readFileSync('dist/web/photobridge-r63-photographer-store.js','utf8');
 assert.equal(patchBook(b),b);assert.equal(patchNav(nav),nav);assert.equal(patchCalendar(cal),cal);
 assert.match(b,/btn.disabled=false;btn.setAttribute\('aria-label','بازگشت به انتخاب فروشگاه'\)/);
 assert.match(nav,/createElement\('button'\);title.type='button';title.className='pb1126FrameStoreTitle'/);
 assert.match(cal,/paintDays\(days,h,first,rs,re,choose\)/);
 assert.match(style,/rentalRequestCardV809\{[^}]*overflow:hidden!important/);
 assert.match(style,/rentalRequestCardV809>#rentalRequestLinesV809\{[^}]*overflow-y:auto!important/);
 assert.match(style,/rentalRequestConsentV809\{[^}]*position:static!important/);
 assert.match(style,/photobridge-handover-vazirmatn\.woff2/);
 assert(fs.existsSync('dist/web/assets/photobridge-handover-vazirmatn.woff2'));
 for(const m of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 new Function(nav);new Function(cal);
});
