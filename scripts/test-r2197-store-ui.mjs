import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {patchPortal,patchOffice} from './enable-r2197-store-ui.mjs';
const read=p=>fs.readFileSync(p,'utf8');
test('R2197 finance joins the existing camera-only document scroll gate and the fixed toolbar is untouched',()=>{
 const html=read('dist/api/equipment-rental-portal.html'),css=read('scripts/r2197-store-ui.css');
 assert.equal(patchPortal(html,css),html);
 assert(html.includes("&&(['bookings','sales','items','photographers'].includes(tab)||tab==='accounting')"));
 assert(html.includes("['equipment_rental','equipment_sale','equipment_rental_sale'].includes(String(data?.shop?.business_category||''))"));
 for(const name of ['#pb855FinanceInvoices','#pb2186Receipts','#pb2186Statement'])assert(css.includes(name));
 assert(css.includes('max-height:none!important;overflow:visible!important'));assert(!css.includes('#pb1442StoreBar'));
 assert(html.includes('photobridge-r1059-office-extension.js?v=r2201'));
});
test('R2197 duplicate edit controls are scoped to one booking, with original edit handler retained',()=>{
 const js=read('dist/web/photobridge-r1059-office-extension.js');assert.equal(patchOffice(js),js);new Function(js);
 assert(js.includes('if(group&&handledGroups.has(group))return;'));
 assert(js.includes("other.textContent.trim()!=='ویرایش آفیش'"));
 assert(js.includes("String(owner)===String(id))other.remove()"));
 assert(js.includes("window.pbRentalOpenBookingEdit:window.pbRentalOpenExtension"));
});
test('R2197 closed picker labels have no check or second arrow; open options retain checks',()=>{
 const html=read('dist/api/equipment-rental-portal.html'),css=read('scripts/r2197-store-ui.css');
 assert(html.includes("main.innerHTML='<span>'+esc(selectedLabel().replace("));
 assert(html.includes("'<b>✓</b>'"));
 assert(css.includes('pb904r24PickerMenu.open'));
 assert(css.includes("content:'✓'"));
 assert(css.includes('.pb892PickerButton>i{display:none!important}'));
});
test('R2197 Windows update contains exact final portal and office script hashes',()=>{
 const manifest=JSON.parse(read('dist/web/desktop-ui/manifest.json'));
 for(const [name,path] of [['equipment-rental-portal.html','dist/api/equipment-rental-portal.html'],['photobridge-r1059-office-extension.js','dist/web/photobridge-r1059-office-extension.js'],['photobridge-r100f91-manager-office-calendar.js','dist/web/photobridge-r100f91-manager-office-calendar.js'],['desktop-overlay.js','apps/store-desktop/desktop-overlay.js']]){
  const hash=crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
  assert.equal(manifest.files.find(f=>f.name===name)?.sha256,hash);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync('dist/web/desktop-ui/'+name)).digest('hex'),hash);
 }
});
