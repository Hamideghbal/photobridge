import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {patchBook,patchCalendar,patchStock} from './enable-r2335-rental-compact-header.mjs';
const html=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
const calendar=fs.readFileSync('dist/web/photobridge-r63-photographer-store.js','utf8');
const stock=fs.readFileSync('dist/web/photobridge-r1095-customer-stock.js','utf8');
test('note exists exactly once in the final confirmation modal and its current value is sent',()=>{
 const panel=html.slice(html.indexOf('<section id="equipmentPanel"'),html.indexOf('</section>',html.indexOf('<section id="equipmentPanel"')));
 const modal=html.slice(html.indexOf('<section id="rentalRequestModalV809"'),html.indexOf('</section>',html.indexOf('<section id="rentalRequestModalV809"')));
 assert.doesNotMatch(panel,/id="notes"|تجهیزات و آفیش/);
 assert.equal((html.match(/id="notes"/g)||[]).length,1);
 assert.match(modal,/<details id="pb2335RentalNote">[\s\S]*?id="notes"[\s\S]*?<\/details>/);
 const source=html.match(/function requestBody\(\)\{return\{[^}]+\}\}/)?.[0];
 assert.ok(source);
 const entries={'#start':{value:'۱۴۰۵/۰۹/۲۷'},'#end':{value:'۱۴۰۵/۰۹/۲۹'},'#notes':{value:''}};
 const context={shopId:'shop', $:id=>entries[id],jalaliInputToIso:v=>v,selected:()=>[{itemId:'camera',quantity:1}]};
 const send=vm.runInNewContext(source+';requestBody',context);
 assert.equal(send().notes,'');entries['#notes'].value='تحویل ساعت هماهنگ شود';assert.equal(send().notes,entries['#notes'].value);
 assert.equal(send().items[0].itemId,'camera');
 assert.ok(/function (?:pb2100SubmitRentalBooking|submitRentalBooking)[\s\S]*?const body=validRequestBody\(\)[\s\S]*?\/api\/customer\/equipment-rental\/bookings[\s\S]*?JSON.stringify\(body\)/.test(html),'actual production booking submits the validated request body');
 if(html.includes('function pb2100SubmitRentalBooking'))assert.match(html,/function submitRentalBooking\(retryProfile=true\)\{return pb2100SubmitRentalBooking\(retryProfile\)\}/);
});
test('date and original submit control share the sticky dock; category and brand remain',()=>{
 assert.equal((html.match(/id="rentalSubmitBtnR68"/g)||[]).length,1);
 assert.match(calendar,/dock.insertBefore\(top,dock.firstChild\);const submit=q\('#rentalSubmitBtnR68'\);if\(submit\)top.append\(submit\)/);
 assert.match(calendar,/sm.textContent=jalaliDisplay\(rs\)\+\(end!==rs\?' تا '\+jalaliDisplay\(end\):''\)/);
 assert.match(html,/rentalFilterDockV809\{position:sticky!important;top:0!important/);
 assert.match(html,/rentalFilterBarR68\.pbR68FilterBar\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(html,/id="rentalCategoryBtnR68"/);assert.match(html,/id="rentalBrandBtnR68"/);
 assert.match(html,/#rentalSubmitBtnR68'\)\?\.addEventListener\('click',openRentalRequestV809\)/);
});
test('existing consent, cart editing, and strict stock checks survive',()=>{
 assert.match(html,/id="rentalRequestConsentV809"/);
 assert.match(html,/id="pb2328CartBack"/);
 assert.match(html,/rentalRequestModalV809 button,#rentalRequestConsentV809,#notes/);
 assert.match(stock,/note.classList.toggle\('pb2335ApprovalOnly',!bad&&!text\)/);
 assert.match(stock,/addEventListener\('click',checkFinal,true\)/);
 assert.match(stock,/await pb2328Send\(\)/);
 assert.match(html,/pb2335ApprovalOnly\{display:none!important\}/);
});
test('late build stage is idempotent and all patched scripts parse',()=>{
 assert.equal(patchBook(html),html);assert.equal(patchCalendar(calendar),calendar);assert.equal(patchStock(stock),stock);
 assert.doesNotThrow(()=>new Function(calendar));assert.doesNotThrow(()=>new Function(stock));
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())assert.doesNotThrow(()=>new Function(m[1]));
 assert.match(html,/photobridge-r63-photographer-store\.js\?[^" ]*r2335=1/);
 assert.match(html,/photobridge-r1095-customer-stock\.js\?[^" ]*r2335=1/);
});
