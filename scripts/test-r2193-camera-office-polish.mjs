import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchExtension,patchOverlay,patchPortal} from './enable-r2193-camera-office-polish.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const office=patchExtension(read('dist/web/photobridge-r1059-office-extension.js'));
const native=patchOverlay(read('apps/store-desktop/desktop-overlay.js'));
const portal=patchPortal(read('dist/api/equipment-rental-portal.html'));

test('camera Office has exactly one edit button even when the day card renders before its toolbar',()=>{
 const start=office.indexOf(' const cardSelector='),end=office.indexOf(' let frame=0;',start);
 assert(start>=0&&end>start,'office mount bounds');
 let wrapped=false,stale=[],containers=[];
 const row={id:'booking-1',status:'reserved'};
 const data={shop:{business_category:'equipment_rental'}};
 const group={querySelector:s=>s==='[data-office-booking-id]'&&wrapped?toolbar:null};
 function addStale(){
  const orphan={remove(){stale=stale.filter(x=>x!==this)}};
  stale.push(orphan);
  const empty={children:[],textContent:'',remove(){containers=containers.filter(x=>x!==this)}};
  containers.push(empty);
 }
 const card={
  dataset:{pb904r5BookingId:row.id},
  matches:s=>s==='[data-pb904r5-booking-id]',
  closest:s=>s==='#pb904r2DayPanelBody'?{}:s==='.pbR1052DayGroup'&&wrapped?group:null,
  querySelectorAll:s=>s==='.pbOfficeExtendButton'?[...stale]:s==='.pbR1076CardActions'?[...containers]:[]
 };
 const toolbar={
  dataset:{officeBookingId:row.id},children:[],classList:{add(){}},
  get lastElementChild(){return this.children.at(-1)},
  matches:s=>s.includes('.pbR1052DayActions'),closest:s=>s==='.pbR1052DayGroup'?group:null,
  querySelectorAll(s){return s==='.pbOfficeExtendButton'?this.children.filter(x=>x.className==='pbOfficeExtendButton'):[]},
  append(button){button.remove();this.children.push(button);button.parentElement=this}
 };
 const document={
  body:{classList:{contains:()=>false}},
  querySelectorAll:()=>wrapped?[card,toolbar]:[card],
  createElement:()=>({dataset:{},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this);this.parentElement=null}})
 };
 const mount=new Function('document','data','window','find',office.slice(start,end)+';return mount;')(document,data,{},id=>id===row.id?row:null);
 mount();
 assert.equal(stale.length,0);
 addStale();wrapped=true;mount();mount();
 assert.equal(stale.length,0);assert.equal(containers.length,0);
 assert.equal(toolbar.children.length,1);assert.equal(toolbar.children[0].textContent,'ویرایش آفیش');
 assert.equal(toolbar.children[0].dataset.bookingAction,'edit');
 assert.equal(toolbar.children[0].dataset.extensionBookingId,row.id);
 addStale();mount();assert.equal(stale.length,0);assert.equal(toolbar.children.length,1);
 toolbar.children=[];mount();assert.equal(toolbar.children.length,1,'fresh toolbar also receives one edit button');
 row.status='picked_up';row.handover_serials=[{}];mount();
 assert.equal(toolbar.children.length,1);assert.equal(toolbar.children[0].dataset.bookingAction,'extend');
 row.status='returned';mount();assert.equal(toolbar.children.length,0);
});

test('native-only shadow removal and web script cache revision remain idempotent',()=>{
 assert.equal(patchExtension(office),office);assert.equal(patchOverlay(native),native);assert.equal(patchPortal(portal),portal);
 assert.match(native,/html body\.rentalAppReady\.pb1830CameraDesktop header\.top,/);
 assert.match(native,/backdrop-filter:none!important/);
 assert.doesNotMatch(native,/button\[data-rental-desktop-tab\]::after\{display:none/);
 assert.equal((portal.match(/photobridge-r1059-office-extension\.js\?v=r2193/g)||[]).length,1);
 new Function(office);new Function(native);
});
