import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
import assert from 'node:assert/strict';

const office='dist/web/photobridge-r1059-office-extension.js';
const overlay='apps/store-desktop/desktop-overlay.js';
const portal='dist/api/equipment-rental-portal.html';
const marker='R2193 single owner for camera office edit actions';
const oldGroup="     const group=card.closest('.pbR1052DayGroup'),toolbar=group?.querySelector('[data-office-booking-id]');\n     if(toolbar&&cardId(toolbar)===cardId(card)&&card!==toolbar)return;";
const newGroup=`     // R2193 single owner for camera office edit actions.
     // A day card can render before its sibling toolbar. Never add nested buttons
     // to the day card; let the toolbar's own mount own edit/extend.
     const group=card.closest('.pbR1052DayGroup'),toolbar=group?.querySelector('[data-office-booking-id]');
     const camera=['equipment_rental','equipment_sale','equipment_rental_sale'].includes(String((typeof data!=='undefined'?data:window.data)?.shop?.business_category||''));
     const dayCard=camera&&card.matches('[data-pb904r5-booking-id]')&&card.closest('#pb904r2DayPanelBody');
     if(dayCard){
       card.querySelectorAll('.pbOfficeExtendButton').forEach(button=>button.remove());
       card.querySelectorAll('.pbR1076CardActions').forEach(actions=>{if(!actions.children.length&&!actions.textContent.trim())actions.remove()});
       return;
     }
     if(toolbar&&cardId(toolbar)===cardId(card)&&card!==toolbar)return;`;
const oldShadow=' body.rentalAppReady.pb1830CameraDesktop::before{display:none!important;content:none!important;background:none!important}';
const newShadow=` html body.rentalAppReady.pb1830CameraDesktop::before{display:none!important;content:none!important;background:none!important;box-shadow:none!important;filter:none!important}
 /* R2193: flatten native camera Store chrome only; preserve active tab underline. */
 html body.rentalAppReady.pb1830CameraDesktop header.top,
 html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav,
 html body.rentalAppReady.pb1830CameraDesktop #rentalHeaderFilterHost{
  box-shadow:none!important;filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background-image:none!important
 }
 html body.rentalAppReady.pb1830CameraDesktop header.top::before,
 html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav::before,
 html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav::after,
 html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopTabIndicator{
  display:none!important;content:none!important;background:none!important;box-shadow:none!important;filter:none!important
 }
 html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav button[data-rental-desktop-tab]{box-shadow:none!important;filter:none!important;background-image:none!important}`;
function once(s,a,b,label){if(s.split(a).length!==2)throw Error('R2193 '+label+' anchor changed');return s.replace(a,()=>b)}
export function patchExtension(s){return s.includes(marker)?s:once(s,oldGroup,newGroup,'office edit owner')}
export function patchOverlay(s){return s.includes('R2193: flatten native camera Store chrome')?s:once(s,oldShadow,newShadow,'desktop header')}
export function patchPortal(s){
 if(s.includes('photobridge-r1059-office-extension.js?v=r2193'))return s;
 const re=/photobridge-r1059-office-extension\.js\?[^"'<>\s]+/g;
 if([...s.matchAll(re)].length!==1)throw Error('R2193 office extension URL anchor changed');
 return s.replace(re,'photobridge-r1059-office-extension.js?v=r2193');
}
function write(file,content){const bytes=Buffer.from(content);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}))}
export function run(){
 const read=file=>fs.readFileSync(file,'utf8');
 const js=patchExtension(read(office)),native=patchOverlay(read(overlay)),html=patchPortal(read(portal));
 new Function(js);new Function(native);
 assert.equal(patchExtension(js),js);assert.equal(patchOverlay(native),native);assert.equal(patchPortal(html),html);
 write(office,js);write(overlay,native);write(portal,html);
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 const manifest=JSON.parse(read('dist/web/desktop-ui/manifest.json'));
 for(const name of ['photobridge-r1059-office-extension.js','equipment-rental-portal.html','desktop-overlay.js']){
  assert(manifest.files.some(x=>x.name===name),'R2193 missing native asset '+name);
 }
 assert.equal(read('dist/web/desktop-ui/photobridge-r1059-office-extension.js'),js);
 assert.equal(read('dist/web/desktop-ui/equipment-rental-portal.html'),html);
 assert.equal(read('dist/web/desktop-ui/desktop-overlay.js'),native);
 console.log('[R2193] Camera office single edit/extend owner, Windows-only flat header and verified Store snapshot');
}
