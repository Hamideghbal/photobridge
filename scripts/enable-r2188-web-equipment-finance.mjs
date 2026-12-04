import fs from 'node:fs';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const portal='dist/api/equipment-rental-portal.html';
const runtime='dist/web/photobridge-r2186-equipment-finance.js';
const css='scripts/r2188-web-finance.css';
const button=(id,label,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+label+'</button>';
const range=(key,label,selected=false)=>'<button type="button" data-r2186-range="'+key+'"'+(selected?' class="pb2186Selected"':'')+'>'+label+'</button>';
const field=(id,label)=>'<label class="pb2188Date"><input id="'+id+'" class="jalaliDateInput" readonly inputmode="none" placeholder="'+label+'" aria-label="'+label+'"></label>';
const picker=(id,label)=>'<select id="'+id+'" aria-label="'+label+'"><option value="">'+label+'</option></select>';
export function toolbar(){
 return '<div id="pb2188WebBar" role="toolbar" aria-label="فیلترهای مالی" hidden><div data-pb1442-mode="payments" hidden><div class="pb2188Filters">'+picker('pb2188PaymentCustomer','همه عکاسی‌ها')+field('pb2186ReceiptFrom','از تاریخ')+field('pb2186ReceiptTo','تا تاریخ')+range('range','نمایش بازه')+range('today','امروز')+range('all','نمایش همه',true)+'</div><div class="pb2186Left">'+button('pb2186Payment','＋ ثبت پرداخت')+button('pb2186Discount','＋ ثبت تخفیف')+'</div></div><div data-pb1442-mode="ledger" hidden><div class="pb2188Filters">'+picker('pb2188LedgerCustomer','انتخاب عکاسی')+field('pb2188LedgerFrom','از تاریخ')+field('pb2188LedgerTo','تا تاریخ')+range('range','نمایش بازه',true)+range('all','نمایش همه')+range('month','نمایش ماه آخر')+'</div><div class="pb2186Left">'+button('pb2186Summary','نمایش خلاصه','pb2186Selected')+button('pb2186Details','نمایش با جزئیات')+button('pb2186Print','چاپ','pb2186Primary')+'</div></div></div>';
}
export function webRuntime(s){
 const old=' const bar=q(\'#pb1442StoreBar\')',a=s.indexOf(old),b=s.indexOf('\nfunction schedule()',a);
 if(a<0||b<a)throw Error('R2188 mount anchor missing');
 const code=String.raw`
 const bar=q('#pb2188WebBar'),root=q('#accounting'),payments=q('#accounting [data-pb842-pane="payments"]'),ledger=q('#accounting [data-pb842-pane="ledger"]');
 if(!bar||!root||!payments||!ledger)return;
 const on=!!(root.classList.contains('active')&&document.body.classList.contains('rentalAppReady'));
 const mode=on&&!payments.hidden&&payments.classList.contains('active')?'payments':on&&!ledger.hidden&&ledger.classList.contains('active')?'ledger':'';
 const shown=!!mode;
 for(const name of ['pb2188WebActive','pb2186Equipment'])if(document.body.classList.contains(name)!==shown)document.body.classList.toggle(name,shown);
 if(bar.hidden===shown)bar.hidden=!shown;
 all('[data-pb1442-mode]',bar).forEach(n=>{const hidden=n.dataset.pb1442Mode!==mode;if(n.hidden!==hidden)n.hidden=hidden});
 if(!shown){was='';return}
 if(!q('#pb2186Receipts')){const host=document.createElement('div');host.id='pb2186Receipts';payments.append(host)}
 if(!q('#pb2186Statement')){const host=document.createElement('div');host.id='pb2186Statement';ledger.append(host)}
 for(const [id,isAll] of [['pb2188PaymentCustomer',true],['pb2188LedgerCustomer',false]]){
  const sel=q('#'+id);if(!sel)continue;
  const val=sel.value,html=options(val,isAll).replace('انتخاب عکاس</option>','انتخاب عکاسی</option>');
  if(sel.dataset.pb2188Options!==html){sel.innerHTML=html;sel.dataset.pb2188Options=html;if([...sel.options].some(o=>o.value===val))sel.value=val}
 }
 if(!bar.dataset.pb2188Dates){bar.dataset.pb2188Dates='1';const end=today(),start=jalaliInputToIso(isoToJalaliInput(end).replace(/[^/]+$/,'۰۱'))||pbR17AddIsoDays(end,-30);ledgerRange={from:start,to:end,mode:'range'};setDate('pb2188LedgerFrom',start);setDate('pb2188LedgerTo',end)}
 const hasPerson=!!q('#pb2188LedgerCustomer')?.value;
 for(const id of ['pb2186Summary','pb2186Details','pb2186Print']){const el=q('#'+id);if(el&&el.disabled===hasPerson)el.disabled=!hasPerson}
 const visible=n=>n&&n.getClientRects().length&&getComputedStyle(n).display!=='none'&&!n.classList.contains('hidden');
 const edge=Math.ceil(Math.max(0,...all('body>header.top,#rentalDesktopPrimaryNav,#rentalHeaderFilterHost').filter(visible).map(n=>n.getBoundingClientRect().bottom)));
 const top=edge>0&&edge<innerHeight-60?edge:148,space=Math.ceil(bar.getBoundingClientRect().height)+8;
 if(bar.style.getPropertyValue('--pb2188-top')!==top+'px')bar.style.setProperty('--pb2188-top',top+'px');
 if(root.style.getPropertyValue('--pb2188-space')!==space+'px')root.style.setProperty('--pb2188-space',space+'px');
 if(mode!==was||lastData!==accountingData){const changed=lastData!==accountingData;lastData=accountingData;was=mode;if(mode==='payments')void loadReceipts();if(mode==='ledger')void loadLedger(changed)}
}
`;
 s=s.slice(0,a)+code+s.slice(b);
 s=s.replaceAll('pb1442PaymentCustomer','pb2188PaymentCustomer').replaceAll('accountingLedgerPhotographer','pb2188LedgerCustomer').replaceAll('pb856AccountingFrom','pb2188LedgerFrom').replaceAll('pb856AccountingTo','pb2188LedgerTo');
 s=s.replace("if(!active()){if(document.body.classList.contains('pb2186Equipment'))document.body.classList.remove('pb2186Equipment');was='';return}","if(!active()){for(const name of ['pb2186Equipment','pb2188WebActive'])if(document.body.classList.contains(name))document.body.classList.remove(name);const bar=q('#pb2188WebBar');if(bar&&!bar.hidden)bar.hidden=true;was='';return}");
 // Only active web finance should render; do not intercept legacy invoice or frame views.
 s=s.replace("if(!uid){++ledgerToken;ledgerCache=null;ledgerKey='';h.innerHTML='<div class=\"pb2186Empty\">برای مشاهده حساب معین، عکاس را انتخاب کنید.</div>';return}","if(!uid){++ledgerToken;ledgerCache=null;ledgerKey='';if(h.innerHTML)h.innerHTML='';return}");
 s=s.replace("host=q('[data-pb1442-mode=\"'+which+'\"]')", "host=q('#pb2188WebBar [data-pb1442-mode=\"'+which+'\"]')");
 s=s.replace("window.addEventListener('pageshow',schedule);","window.addEventListener('pageshow',schedule);window.addEventListener('resize',schedule);");
 s=s.replace("if(e.target.id==='pb2188LedgerCustomer')void loadLedger()","if(e.target.id==='pb2188LedgerCustomer'){schedule();void loadLedger()}");
 // Invoice rows may lack photographer_id: resolve using the authoritative mobile as in R2180.
 s=s.replace("String(x.photographer_id)===id","String(x.photographer_id||people().find(p=>p.mobile&&p.mobile===x.photographer_mobile)?.user_id||'')===id");
 return s;
}
export function patchWeb(html,js,style){
 if(html.includes('id="pb2188WebBar"'))return html;
 const shell='<div class="box pb856FinanceShell">';
 if(html.split(shell).length!==2)throw Error('R2188 accounting shell anchor missing');
 const script=/<script id="pb2187EquipmentFinanceRuntime">[\s\S]*?<\/script>/;
 if(!script.test(html))throw Error('R2188 original runtime missing');
 // Remove the duplicate external runtime for the website only; leave desktop files untouched.
 html=html.replace(/<script defer src="\/photobridge-r2186-equipment-finance\.js\?v=r2186&r2187"><\/script>/,'');
 const code=webRuntime(js);
 if(/<\/script/i.test(code)||/<\/style/i.test(style))throw Error('R2188 invalid inline payload');
 return html.replace(shell,()=>shell+toolbar()).replace(script,()=>'<style id="pb2188WebFinanceStyle">'+style+'</style><script id="pb2187EquipmentFinanceRuntime">'+code+'</script>');
}
export function run(){
 const html=patchWeb(fs.readFileSync(portal,'utf8'),fs.readFileSync(runtime,'utf8'),fs.readFileSync(css,'utf8'));
 const bytes=Buffer.from(html);fs.writeFileSync(portal,bytes);
 if(fs.existsSync(portal+'.gz'))fs.writeFileSync(portal+'.gz',gzipSync(bytes));
 if(fs.existsSync(portal+'.br'))fs.writeFileSync(portal+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
 console.log('[R2188] Website finance toolbar directly embedded after desktop bundle preparation.');
}
