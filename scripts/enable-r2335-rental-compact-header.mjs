import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2335 anchor: '+a.slice(0,120));return s.replace(a,()=>b)};
export const style=[
 'html body #equipmentPanel.pbR63OfficeOpen>.box{padding-top:0!important;margin-top:0!important}',
 'html body #equipmentPanel.pbR63OfficeOpen .rentalFilterDockV809{position:sticky!important;top:0!important;z-index:45!important;background:#fff!important;padding-top:0!important;isolation:isolate}',
 'html body #equipmentPanel.pbR63OfficeOpen #pbR63OfficeTop{display:grid!important;grid-template-columns:minmax(0,1fr) auto auto!important;align-items:center!important;direction:rtl!important;gap:6px!important;padding:5px 6px!important;margin:0 0 5px!important;border:0!important;border-bottom:1px solid #dfe7f3!important;border-radius:0!important;background:#fff!important;box-shadow:none!important;font-family:"PB2330 Project",Vazirmatn,Tahoma,sans-serif!important}',
 'html body #equipmentPanel #pbR63OfficeTop>div{min-width:0!important;text-align:right!important}',
 'html body #equipmentPanel #pbR63OfficeTop b{display:none!important}',
 'html body #equipmentPanel #pbR63OfficeTop small{display:block!important;font:700 12px/1.6 "PB2330 Project",Vazirmatn,Tahoma,sans-serif!important;color:#344054!important;overflow-wrap:normal!important}',
 'html body #equipmentPanel #pbR63OfficeTop .pbR63BackCalendar{min-height:32px!important;padding:3px 6px!important;white-space:nowrap!important;font:700 10px/1.4 "PB2330 Project",Vazirmatn,Tahoma,sans-serif!important}',
 'html body #equipmentPanel #pbR63OfficeTop #rentalSubmitBtnR68{width:auto!important;min-width:76px!important;min-height:36px!important;justify-self:end!important;white-space:nowrap!important;border:0!important;border-radius:9px!important;background:#315efb!important;color:white!important;font:800 12px/1.4 "PB2330 Project",Vazirmatn,Tahoma,sans-serif!important;cursor:pointer}',
 'html body #equipmentPanel.pbR63OfficeOpen #rentalFilterBarR68.pbR68FilterBar{grid-template-columns:repeat(2,minmax(0,1fr))!important;margin-top:0!important}',
 'html body #equipmentPanel.pbR63OfficeOpen #pbR1095CustomerNote.pb2335ApprovalOnly{display:none!important}',
 'html body #rentalRequestModalV809 #pb2335RentalNote{border:1px solid #dce5f1;border-radius:9px;background:#fff;padding:3px 8px;min-width:0}',
 'html body #rentalRequestModalV809 #pb2335RentalNote summary{cursor:pointer;color:#344054;font-weight:700;font-size:11px;line-height:1.75;padding:2px 0}',
 'html body #rentalRequestModalV809 #pb2335RentalNote .rentalNoteV809{margin:3px 0 4px!important;gap:3px!important}',
 'html body #rentalRequestModalV809 #notes{min-height:34px!important;padding:5px 8px!important;font-size:11px!important;box-sizing:border-box!important}',
 '@media(max-width:360px){html body #equipmentPanel #pbR63OfficeTop small{font-size:10px!important}html body #equipmentPanel #pbR63OfficeTop #rentalSubmitBtnR68{min-width:66px!important;font-size:11px!important}html body #equipmentPanel #pbR63OfficeTop .pbR63BackCalendar{font-size:9px!important;padding:3px 4px!important}}',
 '@media(max-height:430px){html body #rentalRequestModalV809 .rentalRequestCardV809{overflow-y:auto!important}html body #rentalRequestModalV809 .rentalRequestCardV809>#rentalRequestLinesV809{min-height:42px!important}}'
].join('\n');
export function patchBook(s){
 if(s.includes('id="pb2335RentalStyle"'))return s;
 const note='<label class="field rentalNoteV809">یادداشت<input id="notes" placeholder="اختیاری"></label>';
 s=once(s,note,'');
 s=once(s,'<div class="rentalRequestNoticeV809">','<details id="pb2335RentalNote"><summary>یادداشت (اختیاری)</summary><label class="field rentalNoteV809"><input id="notes" aria-label="یادداشت" placeholder="یادداشت خود را بنویسید"></label></details><div class="rentalRequestNoticeV809">');
 s=once(s,'<section id="equipmentPanel" class="rentalPanel"><div class="box"><h2>تجهیزات و آفیش</h2>','<section id="equipmentPanel" class="rentalPanel"><div class="box">');
 // The input remains part of requestBody(), including the strict-stock and retry paths.
 // Prevent edits while the existing R2328 send lock is active.
 s=once(s,"document.querySelectorAll('#rentalRequestModalV809 button,#rentalRequestConsentV809')","document.querySelectorAll('#rentalRequestModalV809 button,#rentalRequestConsentV809,#notes')");
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2335 body missing');
 s=s.slice(0,end)+'<style id="pb2335RentalStyle">'+style+'</style>'+s.slice(end);
 return s.replace(/((?:photobridge-r63-photographer-store|photobridge-r1095-customer-stock)\.js\?[^"'<> \t\r\n]+)/g,u=>u.includes('r2335=1')?u:u+'&r2335=1');
}
export function patchCalendar(s){
 if(s.includes('/* R2335 office dock */'))return s;
 // Move the existing button, not a clone: its original click and validation listeners remain attached.
 return once(s,"const flow=q('#equipmentFlow');if(flow)flow.insertBefore(top,flow.firstChild);","/* R2335 office dock */const flow=q('#equipmentFlow'),dock=flow?.querySelector('.rentalFilterDockV809');if(dock){dock.insertBefore(top,dock.firstChild);const submit=q('#rentalSubmitBtnR68');if(submit)top.append(submit)}else if(flow)flow.insertBefore(top,flow.firstChild);");
}
export function patchStock(s){
 if(s.includes('pb2335ApprovalOnly'))return s;
 // The generic duplicate approval reminder is already in the modal. Never hide stock/pending/error warnings.
 return once(s,"note.classList.toggle('bad',bad);","note.classList.toggle('bad',bad);note.classList.toggle('pb2335ApprovalOnly',!bad&&!text);");
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const book='dist/api/equipment-rental-book.html',cal='dist/web/photobridge-r63-photographer-store.js',stock='dist/web/photobridge-r1095-customer-stock.js';
 const html=patchBook(fs.readFileSync(book,'utf8')),calendar=patchCalendar(fs.readFileSync(cal,'utf8')),stockJs=patchStock(fs.readFileSync(stock,'utf8'));
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 new Function(calendar);new Function(stockJs);
 write(book,html);write(cal,calendar);write(stock,stockJs);
 console.log('[R2335] compact sticky photographer rental header and confirmation note; existing booking and stock guards retained');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
