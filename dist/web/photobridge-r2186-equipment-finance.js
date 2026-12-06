/* R2186 equipment receipts / statement: uses the existing shop ledger, never Lab financial data. */
(()=>{
'use strict';if(window.pb2186)return;
const q=(s,r=document)=>r.querySelector(s),all=(s,r=document)=>[...r.querySelectorAll(s)];
const equipmentCategory=shop=>!!shop&&['equipment_rental','equipment_sale','equipment_rental_sale',''].includes(String(shop.business_category||'').trim().toLowerCase());
const active=()=>typeof data!=='undefined'&&!data?.staffMode&&equipmentCategory(data?.shop);
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const num=v=>Number(v||0),cash=v=>num(v).toLocaleString('fa-IR'),balance=v=>num(v)===0?'تسویه':cash(Math.abs(num(v)))+(num(v)>0?' بدهکار':' بستانکار');
const methods={cash:'نقدی',card:'کارت‌خوان',cheque:'چک',transfer:'کارت‌به‌کارت / انتقال بانکی',other:'سایر'};
const date=(v)=>{if(!v)return '—';const s=String(v).slice(0,10);return typeof isoToJalaliInput==='function'?isoToJalaliInput(s)||'—':s};
const people=()=>{const m=new Map();for(const p of [...(data?.photographers||[]),...(accountingData?.balances||[])])if(p.user_id&&p.active!==false)m.set(String(p.user_id),{...m.get(String(p.user_id)),...p});return [...m.values()]};
const getPerson=id=>people().find(p=>String(p.user_id)===String(id));
const options=(id,allPeople=false)=>(allPeople?'<option value="">همه عکاسی‌ها</option>':'<option value="">انتخاب عکاس</option>')+people().map(p=>'<option value="'+esc(p.user_id)+'"'+(String(p.user_id)===String(id)?' selected':'')+'>'+esc(p.name||p.mobile||'عکاس')+'</option>').join('');
function invoiceOutstanding(invoice){
 const linked=(accountingData?.entries||[]).filter(entry=>
  invoice.manual_invoice ? entry.manual_invoice_id===invoice.id : invoice.booking_id&&entry.booking_id===invoice.booking_id
 );
 const sum=predicate=>linked.reduce((total,entry)=>total+(predicate(entry)?num(entry.amount):0),0);
 const paid=invoice.invoice_paid_amount??sum(entry=>entry.entry_type==='payment');
 const discounted=invoice.invoice_discount_amount??sum(entry=>entry.entry_type==='adjustment_credit'&&String(entry.description||'').startsWith('تخفیف فاکتور'));
 return Math.max(0,num(invoice.total_amount)-num(paid)-num(discounted));
}
const btn=(id,label,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+label+'</button>';
const day=id=>{const el=q('#'+id);return el?.value?jalaliInputToIso(el.value):''};
const today=()=>pbR17TehranIsoDate();
function setDate(id,iso){const n=q('#'+id);if(n)n.value=iso?isoToJalaliInput(iso):''}
function markActive(host,mode){all('[data-r2186-range]',host).forEach(b=>b.classList.toggle('pb2186Selected',b.dataset.r2186Range===mode))}
let receiptRows=[],receiptToken=0,receiptKey='',receiptMore=false,receiptRange={from:'',to:'',mode:'all'},ledgerRange={from:'',to:'',mode:'all'},details=false,was='',scheduled=false,lastData=null;
const receiptHost=()=>q('#pb2186Receipts');
// A new JSON object is not a new financial record. Keep the existing table visible
// while a background request runs, and do not write identical markup twice.
const painted=new WeakMap();
function writeStable(h,html){if(!h)return;const old=painted.get(h);if(old?.html===html&&old.first===h.firstChild)return;h.innerHTML=html;painted.set(h,{html,first:h.firstChild})}
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'}
function financeSignature(d){return canonical([d?.entries||[],d?.invoices||[],d?.balances||[],d?.summary||{}])}
let lastFinanceSignature='',receiptPending=null;
const pb2214ReceiptSortKeys={photographer:'عکاس / شرح',day:'تاریخ',method:'روش دریافت',amount:'مبلغ'};
let pb2214ReceiptSort={key:'day',dir:'desc'};
function pb2214ReceiptHeader(){return Object.entries(pb2214ReceiptSortKeys).map(([key,label])=>{const selected=pb2214ReceiptSort.key===key,dir=pb2214ReceiptSort.dir;return '<th scope="col" aria-sort="'+(selected?(dir==='asc'?'ascending':'descending'):'none')+'"><button type="button" data-pb2214-receipt-sort="'+key+'">'+label+' <span aria-hidden="true">'+(selected?(dir==='asc'?'↑':'↓'):'↕')+'</span></button></th>'}).join('')+'<th scope="col">عملیات</th>'}
function receiptMarkup(rows){return '<div class="pb2186TableWrap"><table class="pb2186ReceiptTable"><thead><tr>'+pb2214ReceiptHeader()+'</tr></thead><tbody>'+rows.map(r=>'<tr><td><b>'+esc(r.photographer_name||r.photographer_mobile||'بدون عکاس')+'</b><small>'+esc(r.description||'—')+'</small></td><td>'+esc(date(r.receipt_day||r.entry_date))+'</td><td>'+esc(r.receipt_correction_of?'اصلاحیه':r.entry_type==='adjustment_credit'?'تخفیف':methods[r.payment_method]||'—')+'</td><td><b>'+(r.receipt_correction_of&&r.direction==='debit'?'− ':'')+cash(r.amount)+'</b></td><td><button type="button" class="pb2186Mark '+(r.external_accounting_recorded?'pb2186Recorded':'')+'" data-r2186-mark="'+esc(r.id)+'">'+(r.external_accounting_recorded?'ثبت‌شده در حسابداری':'ثبت در حسابداری')+'</button>'+(r.entry_type==='payment'&&!r.booking_id&&!r.manual_invoice_id?(r.corrected?'<small>اصلاحیه ثبت شده</small>':' <button type="button" class="pb2186Correction" data-r2186-correct="'+esc(r.id)+'">اصلاحیه</button>'):'')+'</td></tr>').join('')+(rows.length?'':'<tr><td colspan="5" class="pb2186Empty">دریافتی یا تخفیفی در این بازه ثبت نشده است.</td></tr>')+'</tbody></table></div>'}
function renderReceipts(){const h=receiptHost();if(!h)return;const previous=h.querySelector('.pb2186TableWrap'),top=previous?.scrollTop||0,left=previous?.scrollLeft||0;writeStable(h,receiptMarkup(receiptRows)+(receiptMore?'<button type="button" id="pb2186More">نمایش موارد بیشتر</button>':''));const next=h.querySelector('.pb2186TableWrap');if(next&&next!==previous){next.scrollTop=top;next.scrollLeft=left}}
async function loadReceipts(append=false,background=false){
 const h=receiptHost(),sel=q('#pb1442PaymentCustomer');if(!h||!sel||!active())return;
 const query=new URLSearchParams({photographerId:sel.value,from:receiptRange.from,to:receiptRange.to,sort:pb2214ReceiptSort.key,sortDir:pb2214ReceiptSort.dir});
 const key=query.toString();if(append&&key!==receiptKey)return;
 if(background&&receiptPending?.key===key)return receiptPending.promise;
 const token=++receiptToken,owner=shopKey,keep=!append&&receiptKey===key&&!!h.querySelector('table');
 // Refresh the already loaded range rather than losing paginated rows.
 const priorCount=keep?receiptRows.length:0;
 query.set('offset',String(append?receiptRows.length:0));
 if(!append&&!keep){receiptRows=[];receiptMore=false;writeStable(h,'<div class="pb2186Empty" role="status">در حال دریافت اطلاعات…</div>')}else if(append)q('#pb2186More')?.setAttribute('disabled','');
 const promise=(async()=>{try{let r=await api('/api/rental/accounting/receipts?'+query);let rows=r.entries||[];const current=()=>token===receiptToken&&active()&&owner===shopKey&&owner===String(data.shop.id||'');if(!current())return;
 // The server returns fixed pages of 100; preserve the user's expanded list.
 while(keep&&r.hasMore&&rows.length<priorCount&&rows.length){query.set('offset',String(rows.length));r=await api('/api/rental/accounting/receipts?'+query);if(!current())return;if(!r.entries?.length)break;rows=[...rows,...r.entries]}
 receiptKey=key;receiptRows=append?[...receiptRows,...rows]:rows;receiptMore=!!r.hasMore;renderReceipts();q('#pb2186More')?.removeAttribute('disabled')}
 catch(e){if(token===receiptToken&&!keep&&!append)writeStable(h,'<div class="pb2186Empty" role="alert">دریافت اطلاعات انجام نشد. <button type="button" id="pb2186Retry">تلاش مجدد</button></div>');if(token===receiptToken)q('#pb2186More')?.removeAttribute('disabled')}
 finally{if(receiptPending?.token===token)receiptPending=null}})();
 receiptPending={key,token,promise};return promise;
}
function selectRange(which,mode){
 const isLedger=which==='ledger',host=q('[data-pb1442-mode="'+which+'"]'),fromId=isLedger?'pb856AccountingFrom':'pb2186ReceiptFrom',toId=isLedger?'pb856AccountingTo':'pb2186ReceiptTo';
 let from='',to='';
 if(mode==='range'){from=day(fromId);to=day(toId);if((q('#'+fromId)?.value&&!from)||(q('#'+toId)?.value&&!to)||from&&to&&from>to){storeNotice('بازه تاریخ معتبر نیست.','فیلتر تاریخ');return}}
 if(mode==='today')from=to=today();
 if(mode==='month'){to=today();from=pbR17AddIsoDays(to,-30)}
 if(mode!=='range'){setDate(fromId,from);setDate(toId,to)}
 markActive(host,mode);
 if(isLedger){ledgerRange={from,to,mode};void loadLedger(true)}else{receiptRange={from,to,mode};void loadReceipts()}
}
function entryTitle(r){
 if(r.entry_type==='booking_charge')return 'صدور فاکتور / آفیش';
 if(r.entry_type==='booking_reversal')return 'برگشت مبلغ آفیش';
 if(r.entry_type==='payment')return 'دریافت / پرداخت مشتری';
 if(r.entry_type==='opening_debt')return 'مانده اولیه';
 if(r.entry_type==='adjustment_credit'&&String(r.description||'').startsWith('تخفیف'))return 'تخفیف / تعدیل حساب مشتری';
 return r.direction==='debit'?'بدهکار / تعدیل حساب':'بستانکار / تعدیل حساب';
}
function documentNo(r,invoices){
 const inv=invoices.find(x=>r.manual_invoice_id&&String(x.id)===String(r.manual_invoice_id)||r.booking_id&&String(x.booking_id)===String(r.booking_id));
 return inv?.invoice_number?'#'+inv.invoice_number:r.id?'#'+String(r.id).slice(0,8).toUpperCase():'—';
}
function statementModel(cache){
 let running=num(cache.openingBalance),debit=0,credit=0;
 const rows=(cache.rows||[]).map(r=>{const amount=num(r.amount);if(r.direction==='debit'){debit+=amount;running+=amount}else{credit+=amount;running-=amount}return {...r,running}});
 return {opening:num(cache.openingBalance),debit,credit,ending:running,rows:rows.reverse()};
}
function statementHtml(cache,person,invoices,brand,showDetails){
 const m=statementModel(cache);
 const cards=[['مانده اول دوره',balance(m.opening)],['جمع بدهکار',cash(m.debit)],['جمع بستانکار',cash(m.credit)],['مانده پایان دوره',balance(m.ending)]];
 let table=m.rows.map((r,i)=>{
  const row='<tr><td>'+cash(i+1)+'</td><td>'+esc(date(r.entry_date))+'</td><td><b>'+esc(entryTitle(r))+'</b><small>'+esc(r.description||'')+'</small></td><td>'+esc(documentNo(r,invoices))+'</td><td>'+(r.direction==='debit'?cash(r.amount):'—')+'</td><td>'+(r.direction==='credit'?cash(r.amount):'—')+'</td><td class="'+(r.running>0?'pb2186Debt':r.running<0?'pb2186Credit':'')+'">'+esc(balance(r.running))+'</td></tr>';
  const items=Array.isArray(r.items)?r.items:[];
  return row+(showDetails&&r.entry_type==='booking_charge'&&items.length?items.map(x=>'<tr class="pb2186Detail"><td></td><td></td><td>'+esc(x.title||'تجهیز')+' · '+cash(x.quantity)+' عدد</td><td colspan="4">مبلغ قلم: '+cash(x.subtotal)+'</td></tr>').join(''):'');
 }).join('');
 return '<article class="pb2186StatementPaper"><header class="pb2186StatementHead"><div><b class="pb2186Brand">'+esc(brand||'PhotoBridge')+'</b><h2>حساب معین</h2></div><div><small>طرف حساب</small><b>'+esc(person?.name||person?.mobile||'عکاس')+'</b><small dir="ltr">'+esc(person?.mobile||'')+'</small></div></header><div class="pb2186Cards">'+cards.map(([label,value])=>'<div><small>'+label+'</small><b>'+esc(value)+'</b></div>').join('')+'</div><div class="pb2186TableWrap"><table class="pb2186StatementTable"><thead><tr><th>ردیف</th><th>تاریخ</th><th>شرح</th><th>شماره سند</th><th>بدهکار</th><th>بستانکار</th><th>باقیمانده</th></tr></thead><tbody>'+(table||'<tr><td colspan="7" class="pb2186Empty">در این بازه گردش حسابی وجود ندارد.</td></tr>')+'</tbody></table></div></article>';
}
let ledgerToken=0,ledgerCache=null,ledgerKey='',ledgerPending=null;
function ledgerRender(){const h=q('#pb2186Statement');if(!h||!ledgerCache)return;writeStable(h,statementHtml(ledgerCache,getPerson(ledgerCache.uid),accountingData?.invoices||[],data?.shop?.name,details))}
async function loadLedger(force=false){
 const sel=q('#accountingLedgerPhotographer'),h=q('#pb2186Statement');if(!sel||!h||!active())return;
 const uid=sel.value,query=new URLSearchParams({photographerId:uid,from:ledgerRange.from,to:ledgerRange.to}),key=query.toString();
 if(!uid){++ledgerToken;ledgerCache=null;ledgerKey='';writeStable(h,'<div class="pb2186Empty">برای مشاهده حساب معین، عکاس را انتخاب کنید.</div>');return}
 if(!force&&ledgerKey===key&&ledgerCache){ledgerRender();return}
 if(ledgerPending?.key===key)return ledgerPending.promise;
 const token=++ledgerToken,owner=shopKey,keep=ledgerKey===key&&!!ledgerCache;
 if(!keep){ledgerCache=null;writeStable(h,'<div class="pb2186Empty">در حال دریافت حساب معین…</div>')}
 const promise=(async()=>{try{const r=await api('/api/rental/accounting/ledger?'+query);if(token!==ledgerToken||!active()||owner!==shopKey||owner!==String(data.shop.id||''))return;ledgerCache={uid,rows:r.entries||[],openingBalance:r.openingBalance};ledgerKey=key;if(ledgerCache.rows.length>=5000){ledgerCache=null;ledgerKey='';h.innerHTML='<p class="pb2186Empty">برای مشاهده مانده دقیق و جلوگیری از گزارش ناقص، بازه تاریخ کوتاه‌تری انتخاب کنید.</p>';return}ledgerRender()}
 catch(e){if(token===ledgerToken&&!keep)writeStable(h,'<div class="pb2186Empty" role="alert">دریافت حساب معین انجام نشد. <button type="button" id="pb2186LedgerRetry">تلاش مجدد</button></div>')}finally{if(ledgerPending?.token===token)ledgerPending=null}})();
 ledgerPending={key,token,promise};return promise;
}
function printStatement(){if(!ledgerCache||ledgerCache.rows.length>=5000)return storeNotice('ابتدا حساب معین کامل را دریافت کنید.','چاپ');const old=q('#pb2186PrintFrame');old?.remove();const frame=document.createElement('iframe');frame.id='pb2186PrintFrame';frame.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';frame.onload=()=>{const w=frame.contentWindow;w.document.fonts.ready.then(()=>{w.focus();w.print()})};frame.srcdoc='<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8"><style>body{font:12px Tahoma,sans-serif;color:#142039;margin:15mm}header{display:flex;justify-content:space-between;border-bottom:2px solid #142039;padding:10px 0}header div{display:grid;gap:4px}small{display:block;color:#637083}.pb2186Cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}.pb2186Cards>div{border:1px solid #ddd;padding:8px;border-radius:8px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;text-align:center;padding:6px}th{background:#edf1f7}td:nth-child(3){text-align:right}tr{break-inside:avoid}thead{display:table-header-group}</style></head><body>'+statementHtml(ledgerCache,getPerson(ledgerCache.uid),accountingData?.invoices||[],data?.shop?.name,details)+'</body></html>';document.body.append(frame)}
function openCorrection(row){
 const d=document.createElement('dialog');d.className='pb2186EntryDialog';
 d.innerHTML='<header><b>ثبت اصلاحیه مالی</b><button type="button" data-close aria-label="بستن">×</button></header><form><label>مبلغ صحیح (تومان)<input name="amount" inputmode="numeric" required value="'+cash(row.amount)+'"></label><label>دلیل اصلاحیه<input name="reason" required></label><p role="status"></p><footer><button type="submit" class="pb2186Selected">ثبت اصلاحیه</button></footer></form>';
 document.body.append(d);const form=q('form',d),status=q('[role=status]',d),submit=q('[type=submit]',d);let busy=false;
 q('[data-close]',d).onclick=()=>{if(!busy)d.close()};d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;const amount=Number(normalizeDigits(form.elements.amount.value).replace(/[,\u066c\s]/g,'')),reason=form.elements.reason.value.trim();
 if(!form.elements.amount.value.trim()||!Number.isSafeInteger(amount)||amount<0||amount===num(row.amount)||!reason){status.textContent='مبلغ صحیح و علت اصلاحیه را وارد کنید.';return}
 busy=true;submit.disabled=true;status.textContent='در حال ثبت اصلاحیه…';
 try{await api('/api/rental/accounting/receipts/'+encodeURIComponent(row.id)+'/correction',{method:'POST',body:JSON.stringify({amount,reason})});d.close();void loadReceipts();try{await loadAccounting()}catch{}}
 catch(err){status.textContent=err?.error==='receipt_already_corrected'?'برای این دریافت قبلاً اصلاحیه ثبت شده است.':'ثبت اصلاحیه تأیید نشد.';if(err?.error==='receipt_already_corrected')void loadReceipts()}
 finally{busy=false;submit.disabled=false}
 };d.showModal();
}
function openEntry(kind){
 const uid=q('#pb1442PaymentCustomer')?.value||'';
 const discount=kind==='discount';
 const d=document.createElement('dialog');
 d.className='pb2186EntryDialog pb2189FinanceDialog';
 d.setAttribute('aria-labelledby','pb2189DialogTitle');
 const title=discount?'ثبت تخفیف حساب':'ثبت دریافت از عکاسی';
 d.innerHTML=`
   <header>
     <h2 id="pb2189DialogTitle">${title}</h2>
     <button type="button" data-close aria-label="بستن">×</button>
   </header>
   <form>
     <label class="pb2189Customer">عکاسی<select name="person" required>${options(uid)}</select></label>
     ${discount?'':'<label>فاکتور (اختیاری)<select name="invoice"></select></label>'}
     <label>${discount?'مبلغ تخفیف':'مبلغ'}<input name="amount" inputmode="numeric" required></label>
     ${discount?'':'<label>روش دریافت<select name="method">'+Object.entries(methods).map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></label>'}
     <label>تاریخ<input name="entryDate" inputmode="numeric" value="${esc(isoToJalaliInput(today()))}"></label>
     <label class="pb2189Note">${discount?'شرح تخفیف':'یادداشت'}<input name="note" placeholder="${discount?'شرح تخفیف':'شماره پیگیری، توضیح پرداخت…'}"></label>
     ${discount?'':'<p>مبلغ مازاد بر بدهی به‌عنوان بستانکاری در حساب عکاسی ثبت می‌شود.</p>'}
     <p role="status"></p>
     <footer>
       <button type="button" data-cancel>انصراف</button>
       <button type="submit" class="pb2186Selected">${discount?'ثبت تخفیف':'ثبت دریافت'}</button>
     </footer>
   </form>`;
 document.body.append(d);
 const form=q('form',d),f=form.elements;let busy=false,requestId=crypto.randomUUID?.();if(!requestId&&crypto.getRandomValues){const a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');requestId=h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)}
 const availableInvoices=()=>(accountingData?.invoices||[]).filter(invoice=>String(invoice.photographer_id)===f.person.value);
 const selectedInvoice=()=>availableInvoices().find(invoice=>String(invoice.id)===f.invoice?.value);
 if(!discount){
  function refreshInvoices(){
   f.invoice.innerHTML='<option value="">پرداخت علی‌الحساب / بدون اتصال به فاکتور</option>'+
    availableInvoices().map(invoice=>'<option value="'+esc(invoice.id)+'">'+esc(invoice.invoice_number||'فاکتور')+' · مانده '+cash(invoiceOutstanding(invoice))+'</option>').join('');
  }
  let autoFilled=false;
  f.amount.addEventListener('input',()=>{autoFilled=false});
  f.invoice.addEventListener('change',()=>{
   const invoice=selectedInvoice();
   if(invoice){
    f.amount.value=cash(invoiceOutstanding(invoice));
    autoFilled=true;
   }else if(autoFilled){
    f.amount.value='';
    autoFilled=false;
   }
  });
  f.person.addEventListener('change',()=>{
   if(autoFilled)f.amount.value='';
   autoFilled=false;
   refreshInvoices();
  });
  refreshInvoices();
 }
 for(const button of all('[data-close],[data-cancel]',d))button.onclick=()=>{if(!busy)d.close()};
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});
 form.onsubmit=async e=>{
  e.preventDefault();
  if(busy)return;
  const amount=Number(normalizeDigits(f.amount.value).replace(/[,\u066c\s]/g,''));
  const entryDate=jalaliInputToIso(f.entryDate.value),inv=selectedInvoice();
  const status=q('[role=status]',d),submit=q('[type=submit]',d);
  if(!f.person.value||!Number.isSafeInteger(amount)||amount<=0||!entryDate||f.invoice?.value&&!inv){
   status.textContent='عکاسی، مبلغ و تاریخ را بررسی کنید.';
   return;
  }
  if(inv?.manual_invoice&&!requestId){status.textContent='ثبت امن این سند در این مرورگر در دسترس نیست.';return}
  if(inv?.manual_invoice&&entryDate!==today()){status.textContent='برای فاکتور دستی، تاریخ دریافت باید امروز باشد.';return}
  busy=true;
  submit.disabled=true;
  status.textContent='در حال ثبت…';
  try{
   const note=f.note.value.trim();
   if(inv?.manual_invoice){
    await api('/api/rental/accounting/manual-invoices/'+encodeURIComponent(inv.id)+'/settle',{
     method:'POST',body:JSON.stringify({requestId,kind,amount,method:f.method.value,note})
    });
   }else if(discount){
    // Both the web ledger and the desktop sync already support account credits.
    await api('/api/rental/accounting/entries',{
     method:'POST',body:JSON.stringify({photographerId:f.person.value,kind:'credit',amount,entryDate,note:'تخفیف حساب'+(note?' · '+note:'')})
    });
   }else{
    const path=inv?'/api/rental/accounting/invoice-payment':'/api/rental/accounting/entries';
    await api(path,{
     method:'POST',body:JSON.stringify({photographerId:f.person.value,invoiceId:f.invoice.value,kind,amount,entryDate,paymentMethod:f.method.value,note})
    });
   }
   status.textContent='ثبت شد.';
   d.close();
   void loadReceipts();
   try{await loadAccounting()}catch{}
  }catch(err){
   status.textContent=err?.error==='online_connection_required'?'برای ثبت دریافت روی فاکتور، اتصال به سرور لازم است.':'ثبت تأیید نشد؛ پیش از تلاش دوباره، لیست دریافتی‌ها را بررسی کنید.';
   if(err?.status&&err.status<500||err?.error==='online_connection_required')submit.disabled=false;
  }
  finally{busy=false}
 };d.showModal();
}
let shopKey='';
function mount(){
 scheduled=false;const nextShop=active()?String(data.shop.id||''):'';
 if(nextShop!==shopKey){pb2214ReceiptSort={key:'day',dir:'desc'};shopKey=nextShop;++receiptToken;++ledgerToken;receiptRows=[];receiptKey='';receiptMore=false;receiptPending=null;ledgerCache=null;ledgerKey='';ledgerPending=null;was='';lastData=null;lastFinanceSignature='';if(receiptHost())receiptHost().innerHTML='';if(q('#pb2186Statement'))q('#pb2186Statement').innerHTML='';if(q('#pb1442PaymentCustomer'))q('#pb1442PaymentCustomer').value='';if(q('#accountingLedgerPhotographer'))q('#accountingLedgerPhotographer').value='';all('.pb2186EntryDialog').forEach(d=>d.close());q('#pb2186PrintFrame')?.remove()}
 if(!active()){if(document.body.classList.contains('pb2186Equipment'))document.body.classList.remove('pb2186Equipment');was='';return}
 const bar=q('#pb1442StoreBar'),payments=q('#accounting [data-pb842-pane="payments"]'),ledger=q('#accounting [data-pb842-pane="ledger"]');if(!bar||!payments||!ledger)return;
 if(!document.body.classList.contains('pb2186Equipment'))document.body.classList.add('pb2186Equipment');
 const p=q('[data-pb1442-mode="payments"]',bar),l=q('[data-pb1442-mode="ledger"]',bar),i=q('[data-pb1442-mode="invoices"]',bar);
 if(!p||!l)return;
 window.pb2186EnhanceFinanceSelect?.(q('#pb1442PaymentCustomer',p),{searchable:true,placeholder:'جستجو یا انتخاب عکاسی'});
 if(!q('#pb2186Receipts')){
  const host=document.createElement('div');host.id='pb2186Receipts';payments.append(host);
 }
 if(!q('#pb2186Payment',p)){
  p.insertAdjacentHTML('beforeend','<input id="pb2186ReceiptFrom" class="jalaliDateInput" readonly inputmode="none" placeholder="از تاریخ" aria-label="از تاریخ"><input id="pb2186ReceiptTo" class="jalaliDateInput" readonly inputmode="none" placeholder="تا تاریخ" aria-label="تا تاریخ"><button type="button" data-r2186-range="range">نمایش بازه</button><button type="button" data-r2186-range="today">امروز</button><button type="button" data-r2186-range="all" class="pb2186Selected">نمایش همه</button><div class="pb2186Left">'+btn('pb2186Payment','＋ ثبت دریافت')+btn('pb2186Discount','＋ ثبت تخفیف')+'</div>');
 }
 if(!q('#pb2186Statement')){
  const host=document.createElement('div');host.id='pb2186Statement';ledger.append(host);
 }
 const toolbar=q('.pb856StatementToolbar',l);
 if(toolbar&&!q('#pb2186Print',toolbar)){
  toolbar.insertAdjacentHTML('beforeend','<button type="button" data-r2186-range="range">نمایش بازه</button><button type="button" data-r2186-range="today">امروز</button><button type="button" data-r2186-range="all">نمایش همه</button><button type="button" data-r2186-range="month">نمایش ماه آخر</button><div class="pb2186Left">'+btn('pb2186Summary','نمایش خلاصه','pb2186Selected')+btn('pb2186Details','نمایش با جزئیات')+btn('pb2186Print','چاپ','pb2186Primary')+'</div>');
  for(const [field,label] of [['#pb856AccountingFrom','از تاریخ'],['#pb856AccountingTo','تا تاریخ']]){
   const input=q(field,toolbar);
   input.placeholder=label;
   input.setAttribute('aria-label',label);
  }
  const to=today();
  const from=jalaliInputToIso(isoToJalaliInput(to).replace(/[^/]+$/,'۱'))||to;
  ledgerRange={from,to,mode:'range'};
  setDate('pb856AccountingFrom',from);
  setDate('pb856AccountingTo',to);
  markActive(l,'range');
 }
 const sel=q('#accountingLedgerPhotographer');if(sel&&people().length){const val=sel.value,html=options(val);if(sel.dataset.pb2186People!==html){sel.innerHTML=html;sel.dataset.pb2186People=html}}
 const mode=bar.hidden||!document.body.classList.contains('pb1442StoreFinance')?'':!p.hidden&&!payments.hidden?'payments':!l.hidden&&!ledger.hidden?'ledger':i&&!i.hidden?'invoices':'';
 if(mode)bar.dataset.equipmentFinanceView=mode;
 else delete bar.dataset.equipmentFinanceView;
 let changed=false;if(lastData!==accountingData){lastData=accountingData;const signature=financeSignature(accountingData);changed=signature!==lastFinanceSignature;lastFinanceSignature=signature}
 const entered=mode!==was;was=mode;
 if(entered||changed){if(mode==='payments')void loadReceipts(false,true);if(mode==='ledger')void loadLedger(changed)}
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(mount)}}
document.addEventListener('click',async e=>{
 if(!active()||shopKey!==String(data.shop.id||''))return;const b=e.target.closest('button');if(!b)return;
 if(b.matches('[data-pb2214-receipt-sort]')){
  const key=b.dataset.pb2214ReceiptSort;if(!Object.hasOwn(pb2214ReceiptSortKeys,key))return;
  const oldWrap=receiptHost()?.querySelector('.pb2186TableWrap'),left=oldWrap?.scrollLeft||0;
  pb2214ReceiptSort={key,dir:pb2214ReceiptSort.key===key&&pb2214ReceiptSort.dir==='asc'?'desc':'asc'};
  void loadReceipts().then(()=>{const wrap=receiptHost()?.querySelector('.pb2186TableWrap');if(wrap){wrap.scrollLeft=left;wrap.querySelector('[data-pb2214-receipt-sort="'+key+'"]')?.focus({preventScroll:true})}});return;
 }
 if(b.matches('[data-r2186-range]')){selectRange(b.closest('[data-pb1442-mode]').dataset.pb1442Mode,b.dataset.r2186Range);return}
 if(b.id==='pb2186Payment'||b.id==='pb2186Discount'){openEntry(b.id==='pb2186Discount'?'discount':'payment');return}
 if(b.id==='pb2186More'||b.id==='pb2186Retry'){void loadReceipts(b.id==='pb2186More');return}
 if(b.id==='pb2186LedgerRetry'){void loadLedger(true);return}
 if(b.id==='pb2186Summary'||b.id==='pb2186Details'){details=b.id==='pb2186Details';q('#pb2186Summary').classList.toggle('pb2186Selected',!details);q('#pb2186Details').classList.toggle('pb2186Selected',details);ledgerRender();return}
 if(b.id==='pb2186Print'){printStatement();return}
 if(b.dataset.r2186Correct){const row=receiptRows.find(r=>String(r.id)===b.dataset.r2186Correct);if(row&&!row.corrected&&!row.booking_id&&!row.manual_invoice_id)openCorrection(row);return}
 if(b.dataset.r2186Mark){const row=receiptRows.find(r=>String(r.id)===b.dataset.r2186Mark);if(!row||b.disabled)return;if(!await window.pb920Confirm(row.external_accounting_recorded?'وضعیت ثبت در حسابداری برداشته شود؟':'این دریافت در حسابداری ثبت شده است؟',{title:'ثبت در حسابداری'}))return;b.disabled=true;try{const out=await api('/api/rental/accounting/receipts/'+encodeURIComponent(row.id)+'/mark',{method:'POST',body:JSON.stringify({recorded:!row.external_accounting_recorded})});row.external_accounting_recorded=out.recorded;renderReceipts()}catch{b.disabled=false;storeNotice('ثبت وضعیت انجام نشد.','حسابداری')}}
});
document.addEventListener('change',e=>{if(!active())return;if(e.target.id==='pb1442PaymentCustomer')void loadReceipts();if(e.target.id==='accountingLedgerPhotographer')void loadLedger()});
function start(){if(window.pb2186Mounted)return;window.pb2186Mounted=true;new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'&&r.target===document.body||r.target.closest?.('#accounting,#pb856FinanceHeaderContext')&&!r.target.closest?.('#pb2186Receipts,#pb2186Statement')))schedule()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden']});document.addEventListener('click',schedule,true);window.addEventListener('pageshow',schedule);schedule()}
window.pb2186={active,equipmentCategory,schedule,loadLedger,statementModel,statementHtml,receiptMarkup};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
