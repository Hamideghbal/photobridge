import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {jalaliDisplay,inDateRange,patchBook,patchCalendar} from './enable-r2331-photographer-finance.mjs';
test('equipment header uses Persian calendar; internal request dates remain ISO',()=>{
 assert.equal(jalaliDisplay('2026-12-17'),'۱۴۰۵/۰۹/۲۶');
 assert.equal(jalaliDisplay('2026-03-21'),'۱۴۰۵/۰۱/۰۱');
 assert.equal(jalaliDisplay(''),'—');
 const cal=fs.readFileSync('dist/web/photobridge-r63-photographer-store.js','utf8');
 assert.equal(patchCalendar(cal),cal);
 assert.match(cal,/sm.textContent=jalaliDisplay\(rs\)/);
 assert.match(cal,/pb2100SetDays\(window.rentalDateDaysListV811\(rs,end\)\)/);
 new Function(cal);
});
test('date filters inclusive and do not rewrite financial data',()=>{
 assert(inDateRange('2026-12-17T09:00:00Z','2026-12-17','2026-12-17'));
 assert(!inDateRange('2026-12-16','2026-12-17','2026-12-18'));
 assert(inDateRange('2026-12-18','','2026-12-18'));
 assert(!inDateRange('2026-12-19','','2026-12-18'));
 const book=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 assert.equal(patchBook(book),book);
 assert.match(book,/pb2331FinanceRange\("invoices",x.issued_at\)/);
 assert.match(book,/pb2331FinanceRange\("payments",x.paid_at/);
 assert.match(book,/مانده پایان بازه/);
 assert.match(book,/نمایش بازه/);
 assert.match(book,/data-pb2331-statement="print"/);
 for(const m of book.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
});
test('native updater can refresh old idle finance pages even if their renderer refuses, but never while a modal or selected equipment is present',()=>{
 const source=fs.readFileSync('apps/photographer-desktop/ui-update.cjs','utf8');
 const start=source.indexOf('function readPage('),end=source.indexOf('\nfunction showApplied',start);
 assert(start>=0&&end>start);
 let time=100000,blocked=false,picked=false,listener;
 const makeDoc=()=>({
  readyState:'complete',hidden:false,body:{classList:{contains:()=>false}},documentElement:{classList:{contains:()=>false}},
  defaultView:{getComputedStyle:()=>({visibility:'visible'})},
  addEventListener:(name,fn)=>{if(name==='pointerdown')listener=fn},
  querySelector(sel){if(sel.includes('meta['))return {content:'2026-12-17-r2330-rental-calendar-dialog'};if(sel.includes('.pick:checked'))return picked?{}:null;return null},
  querySelectorAll(sel){if(sel==='.financeWorkspace,.clientGalleryListHead,.clientGalleryEmpty,#pbR99LabChooser[data-pb2248-ready]')return [element];if(sel.includes('dialog[open]'))return blocked?[element]:[];return []}
 });
 const doc=makeDoc(),element={getClientRects:()=>[{}],ownerDocument:doc};
 const env={window:{pb2324UiSafe:()=>false},document:doc,navigator:{onLine:true},Date:{now:()=>time},WeakSet};
 vm.createContext(env);vm.runInContext(source.slice(start,end),env);
 assert.equal(env.readPage().safe,false);
 time+=9000;assert.equal(env.readPage().safe,true);
 blocked=true;assert.equal(env.readPage().safe,false);blocked=false;
 picked=true;assert.equal(env.readPage().safe,false);picked=false;
 listener();assert.equal(env.readPage().safe,false);
 time+=9000;assert.equal(env.readPage().safe,true);
});
