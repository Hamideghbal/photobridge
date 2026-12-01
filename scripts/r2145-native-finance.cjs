'use strict';
function pb2145ConfirmedCorrection(result,target){
 const c=result?.correction;
 if(!c||!c.id||!target||String(c.target_id)!==String(target.id)||c.target_type!=="invoice"||!c.document_number||!c.created_at||!["invoice_increase","invoice_decrease"].includes(c.correction_kind))return null;
 const amount=Number(c.amount);
 if(!Number.isSafeInteger(amount)||amount<=0)return null;
 return {id:c.id,document_type:"correction",number:c.document_number,lab_id:c.lab_id,customer_id:target.customer_id,customer_name:target.customer_name,lab_name:target.lab_name,order_id:null,order_number:target.number,order_status:"correction",items:[],subtotal:0,discount:0,total:c.correction_kind==="invoice_decrease"?-amount:amount,paid_total:0,balance:0,pdf_ready:false,issued_at:c.created_at,completed_at:c.created_at,correction_note:c.note,correction_kind:c.correction_kind,source_invoice_number:target.number,external_accounting_recorded:false};
}

function pb2148ManualRow(result){
 const invoice=result?.invoice;
 if(result?.queued||result?.operationId||!invoice?.id||!invoice.number||!invoice.issued_at||!invoice.customer_id)return null;
 const total=Number(invoice.total),paid=Number(invoice.paid_total??result.payment?.amount??0);
 if(!Number.isFinite(total)||!Number.isFinite(paid))return null;
 return {...invoice,document_type:"invoice",customer_name:invoice.customer_name||result.customer?.name||"",order_status:invoice.order_status||"completed",paid_total:paid,balance:invoice.balance??Math.max(0,total-paid)};
}
function PB2148FinanceSelect({value,onChange,options,placeholder="انتخاب کنید",disabled=false,className="",ariaLabel="",required=false}){
 return e.jsx("select",{className:"pb2148NativeSelect "+className,dir:"rtl",value:String(value??""),disabled,required,"aria-label":ariaLabel||placeholder,onChange:event=>onChange?.(event.target.value),children:(options||[]).map(option=>e.jsx("option",{value:String(option.value??""),disabled:!!option.disabled,children:option.label},String(option.value??"")))});
}
function pb2145MergeConfirmed(rows,pending){
 const list=Array.isArray(rows)?rows:[], ids=new Set(list.map(row=>String(row.id)));
 for(const id of pending.keys())if(ids.has(id))pending.delete(id);
 return [...pending.values(),...list];
}

function pb2145FinanceNotice(message){
 const host=document.querySelector("dialog.pb2145FinanceDialog[open]")||document.body;
 const prior=host.querySelector(":scope > .pb2145FinanceFeedback");if(prior)prior.remove();
 const box=document.createElement("div");box.className="pb2145FinanceFeedback";box.setAttribute("role","status");box.dir="rtl";
 const text=document.createElement("span");text.textContent=String(message);
 const close=document.createElement("button");close.type="button";close.textContent="×";close.setAttribute("aria-label","بستن پیام");close.onclick=()=>box.remove();
 box.append(text,close);host.append(box);
 if(host===document.body)setTimeout(()=>box.remove(),8000);
}

function pb2145RefreshQuietly(refresh,statement){
 void Promise.resolve().then(refresh).then(()=>statement?.()).catch(()=>pb2145FinanceNotice("ثبت انجام شد؛ برای دریافت فهرست به‌روز دوباره تلاش کنید."));
}

function PB2145FinanceDialog({title,onClose,children,busy=false,dialogClassName="",contentClassName=""}){
 const ref=x.useRef(null),closeRef=x.useRef(onClose);closeRef.current=onClose;
 x.useLayoutEffect(()=>{
  const dialog=ref.current;if(!dialog)return;
  if(!dialog.open)dialog.showModal();
  const frame=requestAnimationFrame(()=>{if(!dialog.open)return;const field=dialog.querySelector("[data-pb2145-amount]:not(:disabled)")||dialog.querySelector("input:not(:disabled),textarea:not(:disabled)")||dialog.querySelector("button:not(:disabled)");if(field&&(!dialog.contains(document.activeElement)||document.activeElement===dialog||document.activeElement===dialog.querySelector(".modalHead button"))){try{field.focus({preventScroll:true})}catch{field.focus()}}});
  return()=>{cancelAnimationFrame(frame);if(dialog.open)dialog.close()};
 },[]);
 return ra.createPortal(e.jsxs("dialog",{ref,className:"modal card pb1970ModelDialog pb2145FinanceDialog "+dialogClassName,dir:"rtl","aria-label":title,"aria-modal":"true",
  onKeyDown:event=>{if(event.key==="Escape"){if(event.target.closest?.(".pbSelect.open"))event.preventDefault();event.stopPropagation()}},
  onCancel:event=>{event.preventDefault();if(!busy)closeRef.current?.()},
  onMouseDown:event=>{if(!busy&&event.target===event.currentTarget){const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeRef.current?.()}},
  children:[e.jsxs("div",{className:"panelHead modalHead",children:[e.jsx("h2",{children:title}),e.jsx("button",{type:"button",disabled:busy,"aria-label":"بستن",onClick:()=>closeRef.current?.(),children:"×"})]}),e.jsx("div",{className:"modalContent "+contentClassName,children})]}),document.body);
}

function one(s,a,b,label){const count=s.split(a).length-1;if(count!==1)throw Error("[R2145] "+label+" anchor count "+count);return s.replace(a,()=>b)}

// R2051 appends progress state; R2060 inserts its own hooks before [r,o].
function pb2145InjectCorrectionState(fin){
 const anchor='[r,o]=x.useState([]),[pb2051InvoicesReady,pb2051SetInvoicesReady]=x.useState(false)';
 return one(fin,anchor,'pb2145PendingCorrections=x.useRef(new Map()),'+anchor,'confirmed correction state');
}
function pb2145CacheUrl(url){
 const clean=url.replace(/&(?:nativeFinanceForms|financeRepair)=r\d+/g,'');
 // Preserve the R2091 archive adjacency and the existing R2049/R1960/R1897 tail.
 const anchor='&coverColors=180&archiveSelection=r2091';
 return one(clean,anchor,'&financeRepair=r2148&nativeFinanceForms=r2145'+anchor,'native finance cache chain');
}
// R1489 inserts dialogClassName before children. Change only the component
// constructor, retaining that property and R2056's customer picker.
function pb2145PatchPhotographerPrompt(s){
 const a=s.indexOf('function PB1437CustomerPrompt('),b=s.indexOf('/* PB1438 photographer controls */',a);
 if(a<0||b<=a)throw Error('[R2147] customer prompt region missing');
 const prompt=s.slice(a,b);
 if(prompt.includes('e.jsxs(PB2145FinanceDialog,'))return s;
 const from="return e.jsxs(On,{title:'انتخاب عکاسی',onClose,";
 const to="return e.jsxs(PB2145FinanceDialog,{title:'انتخاب عکاسی',onClose,";
 return s.slice(0,a)+one(prompt,from,to,'photographer prompt component')+s.slice(b);
}
function patchNativeFinance(s){
 const marker="/* PB2145 native finance dialogs and confirmed corrections */";
 if(s.includes(marker))return s;
 const a=s.indexOf("function ub({role:t,"),b=s.indexOf("}function hb(",a);
 if(a<0||b<=a)throw Error("[R2145] finance region");
 let fin=s.slice(a,b+1);
 fin=pb2145InjectCorrectionState(fin);
 fin=one(fin,'M=(Je,Ot=!1)=>{F(Je),Dn(my(t,Je),Ot)}','M=(Je,Ot=!1)=>{F(Je);if(t==="lab"&&location.pathname.startsWith("/lab/finance")){const path=my(t,Je);if(location.pathname!==path)history[Ot?"replaceState":"pushState"](null,"",path);return;}Dn(my(t,Je),Ot)}','instant native finance tabs');
 const reveal='const pb2148RevealInvoice=row=>{if(!row?.id)return;pb2145PendingCorrections.current.set(String(row.id),row);o(rows=>[row,...rows.filter(item=>String(item.id)!==String(row.id))]);if(l)c("");if(pb1427InvoiceCustomer&&String(pb1427InvoiceCustomer)!==String(row.customer_id))pb1427SetInvoiceCustomer("");const day=$s(row.issued_at);if((_pbInvAppliedFrom&&day<$s(_pbInvAppliedFrom))||(_pbInvAppliedTo&&day>$s(_pbInvAppliedTo))){_setPbInvFrom("");_setPbInvTo("");_setPbInvAppliedFrom("");_setPbInvAppliedTo("");}Ie(1);};';
 fin=one(fin,'const oe=async()=>',reveal+'const oe=async()=>','confirmed invoice reveal');
 fin=one(fin,'window.pb1176Finance?.manual({api:Me,customers:E,refresh:ce})','window.pb1176Finance?.manual({api:Me,customers:E,refresh:ce,onConfirmed:result=>pb2148RevealInvoice(pb2148ManualRow(result))})','manual invoice React callback');
 fin=one(fin,'if(t==="lab"&&w==="invoices"&&typeof pb160Load==="function")','if(t==="lab"&&w==="invoices"&&!E.length&&!pb2051InvoicesReady&&typeof pb160Load==="function")','skip warm customer fetch');
 fin=one(fin,'x.useEffect(()=>{if(w==="payments")pb1420SetPaymentCustomer("")},[w]);','','retain receipt filter');
 const receiptMemo='const pb2060Receipts=x.useMemo(()=>t==="lab"&&w==="payments"&&(pb2060PayApplied.from||pb2060PayApplied.to)?pb1420Payments.filter(row=>pb2060Within(row,pb2060PayApplied,$s)):pb1420Payments,[pb1420Payments,pb2060PayApplied,t,w]);';
 const paged='const [pb2148ReceiptPage,pb2148SetReceiptPage]=x.useState(1);const pb2148AllReceipts=x.useMemo(()=>t==="lab"&&(pb2060PayApplied.from||pb2060PayApplied.to)?pb1420Payments.filter(row=>pb2060Within(row,pb2060PayApplied,$s)):pb1420Payments,[pb1420Payments,pb2060PayApplied,t]);const pb2148ReceiptPages=Math.max(1,Math.ceil(pb2148AllReceipts.length/20)),pb2148CurrentPage=Math.min(pb2148ReceiptPage,pb2148ReceiptPages);const pb2060Receipts=t==="lab"?pb2148AllReceipts.slice((pb2148CurrentPage-1)*20,pb2148CurrentPage*20):pb2148AllReceipts;x.useEffect(()=>pb2148SetReceiptPage(1),[pb1420PaymentCustomer,pb2060PayApplied]);';
 fin=one(fin,receiptMemo,paged,'bounded native receipt rendering');
 const receiptStart=fin.indexOf('w==="payments"&&e.jsx("div",{className:"card financeListCard pb1420Payments"'),receiptEnd=fin.indexOf(',w==="statement"&&',receiptStart);
 if(receiptStart<0||receiptEnd<0)throw Error('[R2148] receipt panel boundary');
 const pager=',t==="lab"&&w==="payments"&&pb2148ReceiptPages>1&&e.jsxs("div",{className:"pb2148ReceiptPager",children:[e.jsx("button",{type:"button",disabled:pb2148CurrentPage===1,onClick:()=>pb2148SetReceiptPage(pb2148CurrentPage-1),children:"قبلی"}),e.jsx("span",{children:V(pb2148CurrentPage)+" / "+V(pb2148ReceiptPages)}),e.jsx("button",{type:"button",disabled:pb2148CurrentPage===pb2148ReceiptPages,onClick:()=>pb2148SetReceiptPage(pb2148CurrentPage+1),children:"بعدی"})]})';
 fin=fin.slice(0,receiptEnd)+pager+fin.slice(receiptEnd);
 fin=one(fin,"o(Ot.invoices||[]);pb2051SetInvoicesReady(true);","o(pb2145MergeConfirmed(Ot.invoices||[],pb2145PendingCorrections.current));pb2051SetInvoicesReady(true);","native invoice reconciliation");
 fin=one(fin,'B&&e.jsxs(On,{title:"ثبت دریافت از عکاسی",','B&&e.jsxs(PB2145FinanceDialog,{busy:we,title:"ثبت دریافت از عکاسی",',"payment dialog");
 fin=one(fin,'ae&&e.jsxs(On,{title:`ثبت تخفیف حساب','ae&&e.jsxs(PB2145FinanceDialog,{busy:we,title:`ثبت تخفیف حساب',"discount dialog");
 fin=one(fin,'$&&K&&e.jsxs(On,{title:"ثبت اصلاحیه مالی",','$&&K&&e.jsxs(PB2145FinanceDialog,{busy:we,title:"ثبت اصلاحیه مالی",',"correction dialog");
 for(const [state,setter,field] of [["He","ft","amount"],["He","ft","note"],["ot","Ee","amount"],["ot","Ee","note"]]){
  const val=field==="amount"?"Bn("+state+".amount)":state+".note";
  const old=field==="amount"?`value:${val},onChange:Je=>${setter}({...${state},amount:ss(Je.target.value).replace(/\\D/g,"")})`:`value:${val},onChange:Je=>${setter}({...${state},note:Je.target.value})`;
  const replacement=field==="amount"?`"data-pb2145-amount":"1",value:${val},onChange:Je=>{const amount=ss(Je.target.value).replace(/\\D/g,"");${setter}(current=>({...current,amount}))}`:`value:${val},onChange:Je=>{const note=Je.target.value;${setter}(current=>({...current,note}))}`;
  fin=one(fin,old,replacement,state+" "+field);
 }
 const correction='await Me("/api/lab/finance/corrections",{method:"POST",body:JSON.stringify(Ot)}),X(!1),fe(null),await ce(),w==="statement"&&z&&await b(void 0,!0),alert("اصلاحیه ثبت شد و دفتر مالی به‌روزرسانی شد.")';
 const corrected='void 0;const pb2145Result=await Me("/api/lab/finance/corrections",{method:"POST",body:JSON.stringify(Ot)});if(pb2145Result?.queued||pb2145Result?.operationId){X(!1);fe(null);pb2145FinanceNotice("اصلاحیه در صف همگام‌سازی است؛ تا تأیید سرور دوباره ثبت نکنید.");return;}const pb2145Row=K.targetType==="invoice"?pb2145ConfirmedCorrection(pb2145Result,K.target):null;if(pb2145Row){pb2148RevealInvoice(pb2145Row);}X(!1);fe(null);pb2145RefreshQuietly(ce,()=>w==="statement"&&z?b(void 0,!0):undefined);pb2145FinanceNotice(pb2145Result?.correction?.id?"اصلاحیه ثبت شد.":"پاسخ قطعی اصلاحیه دریافت نشد؛ قبل از تکرار فهرست را بررسی کنید.")';
 fin=one(fin,correction,corrected,"confirmed correction commit");
 // Non-blocking notification and post-write refresh; existing POST payloads stay unchanged.
 const pay='L(!1),await ce(),w==="statement"&&await b(void 0,!0),alert("دریافت ثبت شد و حساب معین به‌روزرسانی شد.")';
 const disc='v(!1),await ce(),await b(void 0,!0),alert("تخفیف ثبت شد و حساب معین به‌روزرسانی شد.")';
 fin=one(fin,pay,'L(!1),pb2145RefreshQuietly(ce,()=>w==="statement"?b(void 0,!0):undefined),alert("دریافت ثبت شد.")',"payment post-write refresh");
 fin=one(fin,disc,'v(!1),pb2145RefreshQuietly(ce,()=>w==="statement"?b(void 0,!0):undefined),alert("تخفیف ثبت شد.")',"discount post-write refresh");
 // Do not call a blocking Electron JS dialog while financial fields are active.
 fin=fin.replace(/\balert\(/g,"pb2145FinanceNotice(");
 s=s.slice(0,a)+fin+s.slice(b+1);
 const sa=s.indexOf("function wn("),sb=s.indexOf("}function ql(",sa);
 if(sa<0||sb<=sa)throw Error("[R2145] dropdown region");
 let select=s.slice(sa,sb+1);
 select=one(select,"return e.jsxs(\"div\",{className:\"pbSelect ","if(/pb2050CustomerPicker|pb891FinanceSelect|pb891SearchableCustomerSelect|pb891SearchableInvoiceSelect/.test(l)||c.includes(\"pb891FinanceSelectMenu\"))return e.jsx(PB2148FinanceSelect,{value:t,onChange:a,options:s,placeholder:r,disabled:o,className:l,ariaLabel:m,required:g});return e.jsxs(\"div\",{className:\"pbSelect ","native financial picker");
 select=one(select,"}),document.body)]})}","}),A.current?.closest('dialog.pb2145FinanceDialog')||document.body)]})}","dropdown portal inside active native modal");
 s=s.slice(0,sa)+select+s.slice(sb+1);
 s=pb2145PatchPhotographerPrompt(s);
 return s+"\n"+[pb2145ConfirmedCorrection,pb2148ManualRow,pb2145MergeConfirmed,pb2145FinanceNotice,pb2145RefreshQuietly,PB2145FinanceDialog,PB2148FinanceSelect].map(f=>f.toString()).join("\n")+"\n"+marker+"\n";
}

function patchManual(s){
 const marker="/* PB2145 native manual invoice interaction */";
 if(s.includes(marker))return s;
 const a=s.indexOf("function manual({api,customers=[],refresh}){"),b=s.indexOf("const escape=",a);
 if(a<0||b<=a)throw Error("[R2145] manual invoice region");
 let p=s.slice(a,b);
 p=one(p,"function manual({api,customers=[],refresh}){","function manual({api,customers=[],refresh,onConfirmed}){","manual confirmed callback parameter");
 p=one(p,"const dialog=node('dialog','pb1176Backdrop');","const dialog=node('dialog','pb1176Backdrop');let confirmation=null;let saving=false;","manual confirmation state");
 const notice="function notice(message){const host=dialog.open?box:document.body;const prior=host.querySelector(':scope > .pb2145FinanceFeedback');if(prior)prior.remove();const n=node('div','pb2145FinanceFeedback',String(message));n.setAttribute('role','status');host.append(n);if(host===document.body)setTimeout(()=>n.remove(),8000);}";
 p=one(p,"const data=[];","const data=[];"+notice+"dialog.addEventListener('input',()=>{if(!saving&&confirmation){confirmation=null;submit.textContent='ثبت فاکتور و سند حسابداری'}});dialog.addEventListener('change',()=>{if(!saving&&confirmation){confirmation=null;submit.textContent='ثبت فاکتور و سند حسابداری'}});dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault()});","manual inline feedback");
 p=one(p,"submit.onclick=async()=>{","submit.onclick=async()=>{if(saving)return;","manual submit guard");
 p=one(p,"if(!confirm('فاکتور به مبلغ '+money(subtotal)+' تومان ثبت شود؟'))return;","","remove blocking confirmation");
 p=one(p,"submit.disabled=true;submit.textContent='در حال ثبت…';","const fingerprint=JSON.stringify(payload);if(confirmation!==fingerprint){confirmation=fingerprint;notice('فاکتور به مبلغ '+money(subtotal)+' تومان؛ برای ثبت نهایی دوباره دکمه تأیید را بزنید.');submit.textContent='تأیید نهایی و ثبت فاکتور';return;}saving=true;submit.disabled=true;submit.textContent='در حال ثبت…';","manual same-payload confirmation");
 p=one(p,"dialog.close();await refresh();alert('فاکتور شماره '+String(out.invoice?.number||'')+' ثبت و در حسابداری منظور شد.');","if(!out?.queued&&!out?.operationId&&out?.invoice?.id){try{onConfirmed?.(out)}catch(error){console.warn('[R2148] confirmed invoice render',error)}}dialog.close();void Promise.resolve().then(refresh).catch(()=>notice('فهرست فاکتورها نیاز به بازخوانی دارد.'));notice(out?.queued||out?.operationId?'فاکتور در صف همگام‌سازی است؛ دوباره ثبت نکنید.':out?.invoice?.id?'فاکتور شماره '+String(out.invoice.number||'')+' ثبت شد.':'پاسخ قطعی ثبت دریافت نشد؛ پیش از تکرار فهرست را بررسی کنید.');","manual confirmed feedback");
 p=one(p,"finally{submit.disabled=false;submit.textContent='ثبت فاکتور و سند حسابداری'}","finally{saving=false;confirmation=null;submit.disabled=false;submit.textContent='ثبت فاکتور و سند حسابداری'}","manual release submit");
 p=p.replace(/\balert\(/g,"notice(");
 p=p.replaceAll("()=>dialog.close()","()=>{if(!saving)dialog.close()}").replace("if(ev.target===dialog)dialog.close()","if(ev.target===dialog&&!saving)dialog.close()");
 return s.slice(0,a)+p+s.slice(b)+"\n"+marker+"\n";
}
module.exports={patchNativeFinance,patchManual,pb2148ManualRow,pb2145ConfirmedCorrection,pb2145MergeConfirmed,pb2145InjectCorrectionState,pb2145CacheUrl,pb2145PatchPhotographerPrompt};
