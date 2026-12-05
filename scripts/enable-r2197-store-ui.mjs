import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2197 anchor missing or repeated: '+a.slice(0,120));return s.replace(a,()=>b)};
export function patchPortal(s,css){
 if(s.includes('id="pb2197StoreUiStyle"'))return s;
 // R1829 intentionally enabled the real page scroll only for selected camera-store tabs.
 s=once(s,"&&['bookings','sales','items','photographers'].includes(tab));const paintToken=++pb853TabPaintToken;","&&(['bookings','sales','items','photographers'].includes(tab)||tab==='accounting'));const paintToken=++pb853TabPaintToken;");
 // The closed trigger is a label, not a selected option. The separate arrow stays.
 s=once(s,'function sync(){main.innerHTML=', 'function sync(){main.innerHTML=');
 const label='main.innerHTML=\x60<span>\x24{esc(selectedLabel())}</span><i>⌄</i>\x60';
 s=once(s,label,"main.innerHTML='<span>'+esc(selectedLabel().replace(/^\\s*[✓✔☑]\\s*|\\s*[✓✔☑]\\s*$/g,''))+'</span>'");
 s=once(s,"btn.textContent=selected&&selected.value?selected.textContent.trim():'انتخاب عکاس ثبت‌شده';","btn.textContent=selected&&selected.value?selected.textContent.trim().replace(/^\\s*[✓✔☑]\\s*|\\s*[✓✔☑]\\s*$/g,''):'انتخاب عکاس ثبت‌شده';");
 s=once(s,"btn.textContent=selected?.value?selected.textContent.trim():'انتخاب عکاس';","btn.textContent=selected?.value?selected.textContent.trim().replace(/^\\s*[✓✔☑]\\s*|\\s*[✓✔☑]\\s*$/g,''):'انتخاب عکاس';");
 const office=/photobridge-r1059-office-extension\.js(?:\?[^"'<>\s]*)?/g;
 const hits=[...s.matchAll(office)];if(!hits.length)throw Error('R2197 office extension URL missing');
 s=s.replace(office,'photobridge-r1059-office-extension.js?v=r2201');
 const end=s.lastIndexOf('</body>');if(end<0||/<\/style/i.test(css))throw Error('R2197 portal closing tag');
 return s.slice(0,end)+'<style id="pb2197StoreUiStyle">'+css+'</style>'+s.slice(end);
}
export function patchOffice(s){
 if(s.includes('pb2197OfficeExtensionMounted'))return s;
 // The inline portal and a cached external bundle must not install two observers.
 s=once(s," 'use strict';"," 'use strict';\n if(window.pb2197OfficeExtensionMounted)return;window.pb2197OfficeExtensionMounted=true;");
 s=once(s,"const cardId=card=>card.dataset.officeBookingId||card.dataset.pb915BookingId||card.dataset.pb904r5BookingId;","const cardId=card=>card?.dataset?.officeBookingId||card?.dataset?.pb915BookingId||card?.dataset?.pb904r5BookingId;");
 s=once(s,"const group=card.closest('.pbR1052DayGroup'),toolbar=group?.querySelector(':scope > .pbR1052DayActions');","const group=card.closest('.pbR1052DayGroup,.pb843BookingDetailCard,.pbR100F86SharedCard'),toolbar=group?.querySelector(':scope > .pbR1052DayActions');");
 s=once(s,"if(toolbar&&handledGroups.has(group))return;","if(group&&handledGroups.has(group))return;");
 s=once(s,"if(toolbar)handledGroups.add(group);","if(group)handledGroups.add(group);");
 s=once(s,"const scope=toolbar?group:card;","const scope=group||card;");
 s=once(s,"const buttons=[...scope.querySelectorAll('.pbOfficeExtendButton')];","const buttons=[...scope.querySelectorAll('.pbOfficeExtendButton')].filter(x=>!x.dataset.extensionBookingId||String(x.dataset.extensionBookingId)===String(id));");
 s=once(s,"const label=canExtend?'تمدید آفیش':'ویرایش آفیش';if(button.textContent!==label)button.textContent=label;","const label=canExtend?'تمدید آفیش':'ویرایش آفیش';if(button.textContent!==label)button.textContent=label;\n     // Legacy renderers sometimes supply a second edit control with a different class.\n     // Remove only an exact edit action for this booking in the same card, not other orders.\n     if(canEdit)for(const other of scope.querySelectorAll('button')){if(other===button||other.textContent.trim()!=='ویرایش آفیش')continue;const owner=other.dataset.extensionBookingId||cardId(other.closest(cardSelector));if(!owner||String(owner)===String(id))other.remove();}");
 return s;
}
function write(file,content){const bytes=Buffer.from(content);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));}
export function run(){
 const portal='dist/api/equipment-rental-portal.html',office='dist/web/photobridge-r1059-office-extension.js';
 const read=p=>fs.readFileSync(p,'utf8');
 const html=patchPortal(read(portal),read('scripts/r2197-store-ui.css'));
 const js=patchOffice(read(office));new Function(js);
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(m[1].includes("function enhanceSelect(sel")||m[1].includes("const paintToken=++pb853TabPaintToken")||m[1].includes("function renderPhotographerPicker()")||m[1].includes("function renderPicker()"))new Function(m[1]);}
 write(portal,html);write(office,js);
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2197] finance page scroll, single booking edit and clean photographer triggers; refreshed Windows Store UI');
}
