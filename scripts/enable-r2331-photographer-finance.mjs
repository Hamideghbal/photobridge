import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2331 anchor '+a.slice(0,100));return s.replace(a,()=>b)};
export function jalaliDisplay(iso){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(iso||'')))return '—';
 return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso+'T12:00:00Z'));
}
export function patchCalendar(s){
 if(s.includes('function jalaliDisplay(iso)'))return s;
 s=once(s,"sm.textContent=rs+(end!==rs?' تا '+end:'')","sm.textContent=jalaliDisplay(rs)+(end!==rs?' تا '+jalaliDisplay(end):'')");
 return once(s,'function openOffice(){',jalaliDisplay.toString()+'\n  function openOffice(){');
}
export function inDateRange(value,from,to){
 const d=String(value||'').slice(0,10);
 return (!from||d>=from)&&(!to||d<=to);
}
export function financeRuntime(){
 const camera=()=>{const s=selectedShopRecord();return ['equipment_rental','equipment_sale','equipment_rental_sale'].includes(String(s?.business_category||''))};
 const ranges={invoices:['',''],payments:['','']};
 let currentShop='';
 window.pb2331FinanceRange=(tab,date)=>!camera()||inDateRange(date,...(ranges[tab]||['','']));
 const originalRender=renderFinance;
 renderFinance=function(...args){
  const key=String(shopId||'');
  if(key!==currentShop){currentShop=key;for(const tab of ['invoices','payments']){ranges[tab]=['',''];for(const part of ['From','To']){const el=document.getElementById('pb2331'+tab+part);if(el)el.value=''}}}
  originalRender(...args);
  const root=document.getElementById('financePanel');if(!root)return;
  root.classList.toggle('pb2331CameraFinance',camera());
  const tab=root.querySelector('[data-finance-tab-v811="payments"]');if(tab)tab.textContent=camera()?'پرداخت‌ها':'دریافتی‌ها';
  const n=root.querySelector('#financeInvoiceCountV813');if(n&&camera())n.setAttribute('aria-live','polite');
 };
 const oldStatement=renderFinanceStatementV812;
 renderFinanceStatementV812=function(...args){
  oldStatement(...args);if(!camera())return;
  const rows=financeStatementFilteredV812(),all=financeData?.entries||[],from=jalaliInputToIso($('#financeStatementFromV812')?.value||'');
  const net=x=>(x.direction==='debit'?1:-1)*Number(x.amount||0);
  const opening=Number(financeData?.summary?.balance||0)-all.reduce((a,x)=>a+net(x),0)+all.filter(x=>from&&String(x.entry_date||x.created_at||'').slice(0,10)<from).reduce((a,x)=>a+net(x),0);
  const debit=rows.filter(x=>x.direction==='debit').reduce((a,x)=>a+Number(x.amount||0),0),credit=rows.filter(x=>x.direction==='credit').reduce((a,x)=>a+Number(x.amount||0),0),balance=opening+debit-credit;
  const metrics=document.getElementById('pb2331StatementMetrics');
  if(metrics)metrics.innerHTML='<span><small>بدهکار در بازه</small><b>'+money(debit)+'</b></span><span><small>بستانکار در بازه</small><b>'+money(credit)+'</b></span><span><small>مانده پایان بازه</small><b>'+money(Math.abs(balance))+(balance>0?' بدهکار':balance<0?' بستانکار':'')+'</b></span>';
 };
 const originalTab=setFinanceTabV811;
 setFinanceTabV811=function(tab){originalTab(tab);const root=document.getElementById('financePanel');if(!root)return;
  root.querySelectorAll('[data-finance-tab-v811]').forEach(b=>b.setAttribute('aria-selected',String(b.classList.contains('active'))));
  root.classList.toggle('pb2331StatementActive',financeActiveTabV811==='statement');
 };
 const control=(tab,label)=>'<label class="pb2331Date">'+label+'<input id="pb2331'+tab+(label==='از تاریخ'?'From':'To')+'" class="jalaliDateInput" readonly inputmode="none" placeholder="'+label+'"></label>';
 const toolbar=(tab)=>'<div class="pb2331Range" data-pb2331-range="'+tab+'">'+control(tab,'از تاریخ')+control(tab,'تا تاریخ')+'<button type="button" class="btn pb2331Apply" data-pb2331-apply="'+tab+'">نمایش بازه</button><button type="button" class="btn secondary" data-pb2331-clear="'+tab+'">نمایش همه</button></div>';
 const inv=document.querySelector('#financePanel .invoiceListToolbarV813');
 if(inv&&!inv.querySelector('.pb2331Range'))inv.insertAdjacentHTML('beforeend',toolbar('invoices'));
 const pay=document.getElementById('financePaymentsV811');
 if(pay&&!document.getElementById('pb2331PaymentsToolbar'))pay.insertAdjacentHTML('beforebegin','<div id="pb2331PaymentsToolbar">'+toolbar('payments')+'</div>');
 const stmt=document.querySelector('#financePanel .statementToolbarV813');
 if(stmt&&!stmt.querySelector('[data-pb2331-statement]')){
  const actions=document.createElement('div');actions.className='pb2331StatementActions';
  actions.innerHTML='<button class="btn" type="button" data-pb2331-statement="show">نمایش حساب</button><button class="btn secondary" type="button" data-pb2331-statement="clear">نمایش همه</button><button class="btn secondary" type="button" data-pb2331-statement="print">چاپ</button>';
  stmt.insertBefore(actions,document.getElementById('financeStatementExcelV812'));stmt.insertAdjacentHTML('afterend','<div id="pb2331StatementMetrics" role="status" aria-live="polite"></div>');
 }
 document.getElementById('financePanel')?.addEventListener('click',e=>{
  if(!camera())return;
  const apply=e.target.closest('[data-pb2331-apply],[data-pb2331-clear]');
  if(apply){const tab=apply.dataset.pb2331Apply||apply.dataset.pb2331Clear,from=document.getElementById('pb2331'+tab+'From'),to=document.getElementById('pb2331'+tab+'To');
   if(apply.dataset.pb2331Clear){from.value=to.value='';ranges[tab]=['','']}
   else{const a=jalaliInputToIso(from.value),b=jalaliInputToIso(to.value);if(a&&b&&b<a){to.setCustomValidity('تاریخ پایان قبل از شروع است.');to.reportValidity();return}to.setCustomValidity('');ranges[tab]=[a,b]}
   renderFinance();return;
  }
  const action=e.target.closest('[data-pb2331-statement]')?.dataset.pb2331Statement;
  if(action==='clear'){$('#financeStatementFromV812').value=$('#financeStatementToV812').value='';renderFinanceStatementV812()}
  if(action==='show')renderFinanceStatementV812();
  if(action==='print'){document.body.classList.add('pb2331PrintStatement');try{window.print()}finally{document.body.classList.remove('pb2331PrintStatement')}}
 });
 const originalDate=onRentalDateChangedV811;
 onRentalDateChangedV811=function(id){if(/^pb2331(?:invoices|payments)(?:From|To)$/.test(id)){document.getElementById(id)?.setCustomValidity('');return}return originalDate(id)};
}
export const style=[
 '#financePanel .pb2331Range,#financePanel .pb2331StatementActions,#financePanel #pb2331StatementMetrics{display:none}',
 'html body #financePanel.pb2331CameraFinance.pb2331StatementActive .financeSummaryV815{display:none!important}',
 'html body #financePanel.pb2331CameraFinance #pb2331StatementMetrics{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid #e0e7f5;border-radius:9px;background:#f7faff;padding:5px 2px;margin:0 0 8px}',
 'html body #financePanel.pb2331CameraFinance #pb2331StatementMetrics>span{display:grid;justify-items:center;gap:3px;padding:3px;border-inline-end:1px solid #e4eaf4;min-width:0;text-align:center}html body #financePanel.pb2331CameraFinance #pb2331StatementMetrics>span:last-child{border:0}html body #financePanel.pb2331CameraFinance #pb2331StatementMetrics small{font-size:10px;color:#667085}html body #financePanel.pb2331CameraFinance #pb2331StatementMetrics b{font-size:12px;color:#344054;overflow-wrap:anywhere}',
 'html body #financePanel.pb2331CameraFinance{font-family:"PB2330 Project",Vazirmatn,Tahoma,sans-serif!important}',
 'html body #financePanel.pb2331CameraFinance *{font-family:inherit!important}',
 'html body #financePanel.pb2331CameraFinance .financeBoxV813{padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;overflow:visible!important}',
 'html body #financePanel.pb2331CameraFinance .financeSectionHeadingV813{display:none!important}',
 'html body #financePanel.pb2331CameraFinance .financeTabsV813{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important;padding:5px!important;margin:0 0 9px!important;position:sticky!important;top:0!important;z-index:18;background:#eaf2ff!important;border:1px solid #d6e6ff!important;border-radius:13px!important;box-shadow:none!important}',
 'html body #financePanel.pb2331CameraFinance .financeTabsV813>button{min-height:38px!important;background:#fff!important;color:#315efb!important;border:1px solid #d6e6ff!important;border-radius:9px!important;font-size:12px!important;font-weight:800!important;box-shadow:none!important}',
 'html body #financePanel.pb2331CameraFinance .financeTabsV813>button.active{background:#315efb!important;color:#fff!important;border-color:#315efb!important}',
 'html body #financePanel.pb2331CameraFinance .financeSummaryV815{gap:6px!important;margin:0 0 9px!important}',
 'html body #financePanel.pb2331CameraFinance .financeSummaryV815 .financeStat{background:#f7faff!important;border:1px solid #e0e7f5!important;border-radius:9px!important}',
 'html body #financePanel.pb2331CameraFinance .invoiceListToolbarV813,html body #financePanel.pb2331CameraFinance #pb2331PaymentsToolbar,html body #financePanel.pb2331CameraFinance .statementToolbarV813{display:flex!important;flex-flow:row wrap!important;align-items:center!important;justify-content:flex-start!important;gap:7px!important;padding:8px 12px!important;margin:0 0 8px!important;background:#fff!important;border:1px solid #e0e8f3!important;border-radius:10px!important;overflow:visible!important;position:sticky!important;top:48px!important;z-index:12}',
 'html body #financePanel.pb2331CameraFinance .invoiceListToolbarV813>div:first-child{display:none!important}',
 'html body #financePanel.pb2331CameraFinance .invoiceListToolbarV813 .financeInvoiceSearchV813{flex:1 1 190px!important;max-width:340px!important;min-width:120px!important;width:auto!important}',
 'html body #financePanel.pb2331CameraFinance .pb2331Range,html body #financePanel.pb2331CameraFinance .pb2331StatementActions{display:flex!important;flex-flow:row wrap!important;gap:6px!important;align-items:center!important;min-width:0!important}',
 'html body #financePanel.pb2331CameraFinance :is(.pb2331Date,.statementToolbarV813 .field){display:flex!important;align-items:center!important;gap:4px!important;flex:0 1 155px!important;min-width:120px!important;font-size:10px!important;white-space:nowrap!important;color:#526078!important}',
 'html body #financePanel.pb2331CameraFinance :is(.pb2331Date,.statementToolbarV813 .field) input{width:100%!important;min-width:0!important;height:33px!important;min-height:33px!important;padding:3px 6px!important;border:1px solid #d3def2!important;border-radius:8px!important;font-size:11px!important}',
 'html body #financePanel.pb2331CameraFinance :is(.pb2331Range,.statementToolbarV813) button{width:auto!important;min-width:0!important;min-height:33px!important;height:33px!important;padding:4px 8px!important;font-size:10.5px!important;white-space:nowrap!important}',
 'html body #financePanel.pb2331CameraFinance .invoiceRowsV813,html body #financePanel.pb2331CameraFinance #financePaymentsV811{background:#fff!important;border:1px solid #e0e7f1!important;border-radius:10px!important;padding:0 10px!important}',
 'html body #financePanel.pb2331CameraFinance .invoiceRowV813{padding:10px 6px!important;gap:8px!important;border-bottom:1px solid #e0e7f1!important;align-items:center!important}',
 'html body #financePanel.pb2331CameraFinance .invoiceRowV813 b,html body #financePanel.pb2331CameraFinance .financePaymentRowV811 b,html body #financePanel.pb2331CameraFinance .financePaymentRowV811 strong{font-size:13px!important;line-height:1.6!important}',
 'html body #financePanel.pb2331CameraFinance .invoiceRowV813 small,html body #financePanel.pb2331CameraFinance .financePaymentRowV811 small{font-size:11px!important;line-height:1.6!important}',
 'html body #financePanel.pb2331CameraFinance .financePaymentRowV811{grid-template-columns:100px minmax(0,1fr) auto!important;padding:10px 6px!important;font-size:12px!important}',
 'html body #financePanel.pb2331CameraFinance #ledger .pb922Paper{width:100%!important;max-width:none!important;margin:8px 0!important}',
 'html body #financePanel.pb2331CameraFinance #ledger table :is(td,th){font-size:12px!important;padding:8px!important}',
 '@media(max-width:820px){html body #financePanel.pb2331CameraFinance .invoiceListToolbarV813,html body #financePanel.pb2331CameraFinance .statementToolbarV813{padding:7px!important;top:46px!important}html body #financePanel.pb2331CameraFinance .pb2331Range{width:100%!important}html body #financePanel.pb2331CameraFinance .pb2331Date{flex:1 1 130px!important}html body #financePanel.pb2331CameraFinance .invoiceRowV813{grid-template-columns:repeat(2,minmax(0,1fr))!important}html body #financePanel.pb2331CameraFinance .invoiceRowV813>div{display:block!important;min-width:0!important;overflow-wrap:anywhere}html body #financePanel.pb2331CameraFinance .invoiceRowV813 .invoiceActionStackV813{display:flex!important;flex-wrap:wrap!important}}',
 '@media print{body.pb2331PrintStatement>*:not(#storePhotographerWorkspace){display:none!important}body.pb2331PrintStatement #storePhotographerWorkspace>*:not(main){display:none!important}body.pb2331PrintStatement #financePanel :is(.financeTabsV813,.financeSummaryV815,.statementToolbarV813,#financeStatementMetaV812){display:none!important}body.pb2331PrintStatement #financePanel #ledger{display:block!important}}'
].join('\n');
export function patchBook(s){
 if(s.includes('id="pb2331FinanceRuntime"'))return s;
 s=once(s,'inv=allInv.filter(x=>!q||','inv=allInv.filter(x=>!window.pb2331FinanceRange||window.pb2331FinanceRange("invoices",x.issued_at)).filter(x=>!q||');
 s=once(s,'if(payRoot)payRoot.innerHTML=payments.length?payments.map(x=>','const shownPayments=payments.filter(x=>!window.pb2331FinanceRange||window.pb2331FinanceRange("payments",x.paid_at||x.entry_date||x.created_at));if(payRoot)payRoot.innerHTML=shownPayments.length?shownPayments.map(x=>');
 const end=s.lastIndexOf('</body>');if(end<0)throw Error('R2331 body');
 return s.slice(0,end)+'<style id="pb2331FinanceStyle">'+style+'</style><script id="pb2331FinanceRuntime">if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{'+inDateRange.toString()+';('+financeRuntime.toString()+')()},{once:true});else{'+inDateRange.toString()+';('+financeRuntime.toString()+')()}</script>'+s.slice(end);
}
function write(file,s){const bytes=Buffer.from(s);fs.writeFileSync(file,bytes);if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(bytes));if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(bytes))}
export function run(){
 const book='dist/api/equipment-rental-book.html',cal='dist/web/photobridge-r63-photographer-store.js';
 const b=patchBook(fs.readFileSync(book,'utf8')).replace(/(photobridge-r63-photographer-store\.js\?[^"'<> \t\r\n]+)/g,u=>u.includes('r2331=1')?u:u+'&r2331=1');
 for(const m of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 const js=patchCalendar(fs.readFileSync(cal,'utf8'));new Function(js);
 write(book,b);write(cal,js);console.log('[R2331] Jalali equipment date label and photographer finance controls, existing store ledger retained');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
