import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2328 anchor: '+a.slice(0,100));return s.replace(a,()=>b)};
export function cartKey(body){
 return JSON.stringify([String(body.shopId||''),body.startDate,body.endDate,(body.items||[]).map(x=>[String(x.itemId),Number(x.quantity)]).sort((a,b)=>a[0].localeCompare(b[0]))]);
}
export function removePick(picks,id){
 const pick=Array.from(picks).find(x=>x.checked&&String(x.value)===String(id));
 if(!pick)return false;
 pick.checked=false;return true;
}
export function renderRows(q,esc,money,fa){
 const rows=Array.isArray(q?.items)?q.items:[];
 if(!rows.length)return '<div class="empty pb2328CartEmpty" role="status">سبد آفیش خالی است. برای انتخاب تجهیزات به فهرست برگردید.</div>';
 return rows.map(i=>'<article><div><b>'+esc(i.title||'تجهیز')+'</b><small>'+money(i.dailyPrice||0)+' × '+fa(i.requested||1)+' × '+fa(q.rentalDays||0)+' روز</small></div><div class="pb2328CartLineActions"><strong>'+money(i.subtotal||0)+'</strong><button type="button" class="pb2328CartRemove" data-pb2328-remove="'+esc(i.itemId||'')+'" aria-label="حذف '+esc(i.title||'تجهیز')+' از سبد">حذف</button></div></article>').join('');
}
export const style=[
 '#rentalRequestModalV809 .rentalRequestActionsV809{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1.65fr)!important;gap:8px!important;position:sticky;bottom:0;background:white;z-index:2;padding:8px 0 2px}',
 '#rentalRequestModalV809 .rentalRequestActionsV809 .btn{min-height:44px!important;width:100%!important;white-space:normal!important;line-height:1.55!important}',
 '#rentalRequestModalV809 #pb2328CartBack{background:#f5f8ff!important;color:#315efb!important;border:1px solid #d6e0f8!important;font-weight:800!important}',
 '#rentalRequestModalV809 .pb2328CartLineActions{flex:0 0 auto;justify-items:end;gap:6px}',
 '#rentalRequestModalV809 .pb2328CartRemove{border:1px solid #f3c8c8;background:#fff5f5;color:#b42318;border-radius:8px;min-height:34px;padding:4px 12px;font:700 12px/1.5 Vazirmatn,Tahoma,Arial,sans-serif;cursor:pointer}',
 '#rentalRequestModalV809 .pb2328CartRemove:disabled,#rentalRequestModalV809 #pb2328CartBack:disabled{opacity:.5;cursor:default}',
 '#rentalRequestModalV809 .pb2328CartEmpty{text-align:center;padding:18px 8px;line-height:1.8}',
 '@media(max-width:820px){#rentalRequestModalV809 .pb2328CartRemove{min-height:40px;padding-inline:12px}#rentalRequestModalV809 .rentalRequestActionsV809 .btn{font-size:12px!important}#rentalRequestModalV809 .rentalRequestCardV809{overscroll-behavior:contain}}',
 '@media(max-width:340px){#rentalRequestModalV809 .rentalRequestActionsV809{grid-template-columns:1fr!important}}'
].join('\n');
export function patchBook(s){
 if(s.includes('id="pb2328CartStyle"'))return s;
 const a=s.indexOf('function renderRentalRequestV809(q){'),b=s.indexOf("$('#rentalCategoryBtnR68')?.addEventListener",a);
 if(a<0||b<a)throw Error('R2328 quote functions missing');
 let part=s.slice(a,b);
 const helpers=[cartKey,removePick,renderRows].map(f=>f.toString()).join('\n')+'\nlet pb2328QuoteEpoch=0,pb2328Sending=false;\n';
 const rowStart=part.indexOf('if(lines)lines.innerHTML='),rowEnd=part.indexOf(';const total=',rowStart);
 if(rowStart<0||rowEnd<rowStart)throw Error('R2328 cart row renderer');
 part=part.slice(0,rowStart)+'if(lines)lines.innerHTML=renderRows(q,esc,money,fa)'+part.slice(rowEnd);
 part=once(part,"async function openRentalRequestV809(){msg('');","async function openRentalRequestV809(){if(pb2328Sending)return;const epoch=++pb2328QuoteEpoch;msg('');");
 part=once(part,"renderRentalRequestV809(q);if(Number(q.discountAmount||0)>0&&m)","if(epoch!==pb2328QuoteEpoch||pb2328Sending||!modal?.classList.contains('open')||cartKey(body)!==cartKey(requestBody()))return;renderRentalRequestV809(q);if(Number(q.discountAmount||0)>0&&m)");
 part=once(part,"function closeRentalRequestV809(){const modal=","function closeRentalRequestV809(){++pb2328QuoteEpoch;const modal=");
 s=s.slice(0,a)+helpers+part+s.slice(b);
 const submit='<button id="rentalRequestSubmitV809"';
 s=once(s,submit,'<button id="pb2328CartBack" type="button" class="btn secondary">بازگشت به تجهیزات</button>'+submit);
 s=once(s,"$('#rentalRequestCloseV809')?.addEventListener('click',closeRentalRequestV809);$('#rentalRequestBackdropV809')?.addEventListener('click',closeRentalRequestV809);","$('#rentalRequestCloseV809')?.addEventListener('click',pb2328Back);$('#rentalRequestBackdropV809')?.addEventListener('click',pb2328Back);$('#pb2328CartBack')?.addEventListener('click',pb2328Back);$('#rentalRequestLinesV809')?.addEventListener('click',pb2328Remove);");
 s=once(s,"if(b)b.disabled=!e.target.checked","if(b)b.disabled=pb2328Sending||!e.target.checked||!selected().length");
 s=once(s,"$('#rentalRequestSubmitV809')?.addEventListener('click',()=>submitRentalBooking(true));","$('#rentalRequestSubmitV809')?.addEventListener('click',pb2328Send);");
 const funcs=[
 "function pb2328Back(){if(pb2328Sending)return;closeRentalRequestV809();}",
 "function pb2328Remove(e){",
 " if(pb2328Sending)return;const button=e.target.closest?.('[data-pb2328-remove]');if(!button)return;e.preventDefault();",
 " if(!removePick($$('#items .pick'),button.dataset.pb2328Remove))return;",
 " ++pb2328QuoteEpoch;updateRentalCartCountV810();",
 " const consent=$('#rentalRequestConsentV809'),submit=$('#rentalRequestSubmitV809'),m=$('#rentalRequestMsgV809');",
 " if(consent)consent.checked=false;if(submit)submit.disabled=true;if(m)m.innerHTML='';",
 " const body=requestBody();",
 " if(!body.items.length){renderRentalRequestV809(rentalRequestLocalQuoteV809(body));return}",
 " void openRentalRequestV809();",
 "}",
 "async function pb2328Send(){",
 " if(pb2328Sending||!$('#rentalRequestConsentV809')?.checked||!selected().length)return;",
 " pb2328Sending=true;++pb2328QuoteEpoch;",
 " const controls=Array.from(document.querySelectorAll('#rentalRequestModalV809 button,#rentalRequestConsentV809'));",
 " const states=controls.map(el=>[el,el.disabled]);controls.forEach(el=>el.disabled=true);",
 " try{await submitRentalBooking(true)}finally{pb2328Sending=false;for(const [el,disabled] of states)if(el.isConnected)el.disabled=disabled;const submit=$('#rentalRequestSubmitV809');if(submit)submit.disabled=!$('#rentalRequestConsentV809')?.checked||!selected().length;}",
 "}"
 ].join('\n');
 const anchor="$('#rentalCategoryBtnR68')?.addEventListener";
 const pos=s.indexOf(anchor,a);
 if(pos<0)throw Error('R2328 listener anchor');
 s=s.slice(0,pos)+funcs+'\n'+s.slice(pos);
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2328 outer body');
 return s.slice(0,end)+'<style id="pb2328CartStyle">'+style+'</style>'+s.slice(end);
}
export function run(){
 const file='dist/api/equipment-rental-book.html',html=patchBook(fs.readFileSync(file,'utf8'));
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 const bytes=Buffer.from(html);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes));
 console.log('[R2328] editable photographer rental cart, explicit return, stale quote guard and submit lock');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
