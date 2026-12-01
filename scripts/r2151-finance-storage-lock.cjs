'use strict';
function once(s,a,b,label){const n=s.split(a).length-1;if(n!==1)throw Error('[R2151] '+label+' count '+n);return s.replace(a,()=>b)}
function pb2151Receipt(result,key,customers,invoice){
 if(result?.queued||result?.operationId)return null;
 const row=result?.[key],amount=Number(row?.amount),date=key==='adjustment'?row?.adjusted_at:row?.paid_at;
 if(!row?.id||!row.customer_id||!Number.isFinite(amount)||amount<=0||!date||!Number.isFinite(Date.parse(date)))return null;
 const name=row.customer_name||result.customer?.name||invoice?.customer_name||(customers||[]).find(c=>String(c.id)===String(row.customer_id))?.name||'عکاسی';
 if(key==='payment')return {...row,customer_name:name,invoice_number:row.invoice_number??invoice?.number??null,correction_count:row.correction_count??0};
 return {...row,document_type:'discount',number:row.document_number,customer_name:name,order_status:'discount',total:-amount,discount:amount,subtotal:Number(row.base_amount||0),issued_at:date,completed_at:date,adjustment_note:row.note||'',paid_total:0,balance:0,items:[],pdf_ready:false};
}
function pb2151Merge(rows,pending){const list=Array.isArray(rows)?rows:[],ids=new Set(list.map(row=>String(row.id)));for(const id of pending.keys())if(ids.has(id))pending.delete(id);return [...pending.values(),...list]}
function pb2151Invoice(result){const invoice=result?.invoice;if(result?.queued||result?.operationId||!invoice?.id||!invoice.number||!invoice.issued_at||!invoice.customer_id)return null;const total=Number(invoice.total),paid=Number(invoice.paid_total??result.payment?.amount??0);if(!Number.isFinite(total)||!Number.isFinite(paid))return null;return {...invoice,document_type:'invoice',customer_name:invoice.customer_name||result.customer?.name||'',order_status:invoice.order_status||'completed',paid_total:paid,balance:invoice.balance??Math.max(0,total-paid)}}
function pb2151Insert(rows,row){return [row,...(Array.isArray(rows)?rows:[]).filter(r=>String(r.id)!==String(row.id))]}
function patchFinance(s){
 if(s.includes('/* PB2151 immediate confirmed finance */'))return s;
 const a=s.indexOf('function ub({role:t,'),b=s.indexOf('}function hb(',a);
 if(a<0||b<=a)throw Error('[R2151] finance region');
 let p=s.slice(a,b+1);
 const native=p.includes('pb2145PendingCorrections=x.useRef');
 p=once(p,'[r,o]=x.useState([])','[r,pb2151SetDocuments]=x.useState([]),pb2151PendingDocuments=x.useRef(new Map()),o=value=>pb2151SetDocuments(typeof value==="function"?value:pb2151Merge(value,pb2151PendingDocuments.current))','document state reconciliation');
 p=once(p,'[h,S]=x.useState([])','[h,pb2151SetPayments]=x.useState([]),pb2151PendingPayments=x.useRef(new Map()),S=value=>pb2151SetPayments(typeof value==="function"?value:pb2151Merge(value,pb2151PendingPayments.current))','payment state reconciliation');
 const helper='const pb2151RevealReceipt=(result,key,invoice)=>{const row=pb2151Receipt(result,key,E,invoice);if(!row)return false;if(key==="payment"){pb2151PendingPayments.current.set(String(row.id),row);pb2151SetPayments(rows=>pb2151Insert(rows,row));}else{pb2151PendingDocuments.current.set(String(row.id),row);o(rows=>pb2151Insert(rows,row));}if(typeof pb2051SetReceiptsState==="function")pb2051SetReceiptsState("ready");if(w==="payments"){if(pb1420PaymentCustomer&&String(pb1420PaymentCustomer)!==String(row.customer_id))pb1420SetPaymentCustomer("");if(!pb2060Within({...row,paid_at:row.paid_at||row.issued_at},pb2060PayApplied,$s))pb2060ReceiptRange("","");if(typeof pb2148SetReceiptPage==="function")pb2148SetReceiptPage(1);}const balance=key==="payment"?result.accountBalance:result.adjustment?.balance;if(balance!=null&&Number.isFinite(Number(balance)))C(rows=>rows.map(customer=>String(customer.id)===String(row.customer_id)?{...customer,balance:Number(balance)}:customer));return true;};';
 p=once(p,'const oe=async()=>',helper+'const oe=async()=>','receipt reveal helper');
 for(const [key,start,end,reset] of [['payment','const oe=async()=>',',ee=async()=>','ft({customerId:"",invoiceId:"",amount:"",method:"cash",note:""});L(!1);'],['adjustment',',Q=async()=>',',ye=async()=>','Ee({amount:"",note:"تخفیف دستی حساب"});v(!1);']]){
  const i=p.indexOf(start),j=p.indexOf(end,i);if(i<0||j<=i)throw Error('[R2151] '+key+' boundary');
  let section=p.slice(i,j);
  section=once(section,reset,'if(state==="confirmed"){const row=pb2151Receipt(result,"'+key+'",E,'+(key==='payment'?'r.find(row=>String(row.id)===String(He.invoiceId))':'null')+');if(row){ra.flushSync(()=>pb2151RevealReceipt(result,"'+key+'",'+(key==='payment'?'r.find(row=>String(row.id)===String(He.invoiceId))':'null')+'));}else{await ce();}}'+reset,key+' list before success');
  p=p.slice(0,i)+section+p.slice(j);
 }
 const callback='onConfirmed:result=>ra.flushSync(()=>{const row=pb2151Invoice(result);if(row){pb2151PendingDocuments.current.set(String(row.id),row);o(rows=>pb2151Insert(rows,row));if(l)c("");if(pb1427InvoiceCustomer&&String(pb1427InvoiceCustomer)!==String(row.customer_id))pb1427SetInvoiceCustomer("");const day=$s(row.issued_at);if((_pbInvAppliedFrom&&day<$s(_pbInvAppliedFrom))||(_pbInvAppliedTo&&day>$s(_pbInvAppliedTo)))pb2060InvoiceRange("","");Ie(1);}if(result.payment)pb2151RevealReceipt(result,"payment",result.invoice)})';
 if(native)p=once(p,'onConfirmed:result=>pb2148RevealInvoice(pb2148ManualRow(result))',callback,'native manual invoice commit before success');
 else p=once(p,'window.pb1176Finance?.manual({api:Me,customers:E,refresh:ce})','window.pb1176Finance?.manual({api:Me,customers:E,refresh:ce,'+callback+'})','web manual invoice commit before success');
 return s.slice(0,a)+p+s.slice(b+1)+'\n'+[pb2151Receipt,pb2151Insert,pb2151Merge,pb2151Invoice].map(fn=>fn.toString()).join('\n')+'\n/* PB2151 immediate confirmed finance */\n';
}
function patchStorage(s){
 if(s.includes('/* PB2151 storage lock UI */'))return s;
 s=once(s,'async function pb1451ChooseRaw(){','async function pb1451ChooseRaw(){\n if(window.pbNativeFolder){Uc();const target=await pb2132LiveTarget();if(target.locked)throw Error("مسیر قفل شده است؛ ابتدا قفل را در برنامه ویندوز باز کنید.");}','guard before native picker');
 const a=s.indexOf('function PB1395StoragePanel(){'),b=s.indexOf('\nasync function pb1395GuardRoot',a);
 if(a<0||b<=a)throw Error('[R2151] storage panel');
 let p=s.slice(a,b);
 p=once(p,"setState(value.selected?{...value.state,message:'مسیر جدید ثبت و بازخوانی شد.'}:value.state);","setState(previous=>value.state.identityState==='unverified'?{...previous,...value.state,path:previous?.path,locked:previous?.locked,canManageLock:false}:value.selected?{...value.state,message:'مسیر جدید ثبت و بازخوانی شد.'}:value.state);","retain last known path during offline reads");
 const action=' const toggleLock=async()=>{if(busy)return;setBusy(true);setError("");try{Uc();const target=await pb2132LiveTarget();if(!window.pbNativeFolder||!target.paired||!target.canManageLock)throw Error("فقط برنامه ویندوز ثبت‌شده می‌تواند قفل مسیر را تغییر دهد.");if(!target.locked){if(!root||await root.queryPermission({mode:"readwrite"})!=="granted"||await pb1395FolderId(root)!==target.folderId)throw Error("ابتدا مسیر فعال و دسترسی هارد را تأیید کنید.");}const next=await Me("/api/lab/storage-target",{method:"PUT",body:JSON.stringify({pairFolderId:target.folderId,expectedPairFolderId:target.folderId,expectedPairRevision:target.revision,storageLocked:!target.locked})});if(next?.locked===target.locked||next?.folderId!==target.folderId)throw Error("تغییر قفل توسط سرور تأیید نشد.");setState(next);await refresh();}catch(err){setError(err?.data?.display||err.message)}finally{setBusy(false)}};\n';
 p=once(p," return e.jsxs('section'",action+" return e.jsxs('section'","lock action");
 p=once(p,"root?.displayPath||root?.name||'هنوز پوشه‌ای انتخاب نشده است'","root?.displayPath||root?.name||state?.path||'هنوز پوشه‌ای انتخاب نشده است'","show retained path");
 p=once(p,"disabled:busy,onClick:choose,children:busy?'در حال ثبت…':root?'انتخاب یا یکسان‌سازی مسیر':'انتخاب مسیر'","disabled:busy||Boolean(state?.locked&&window.pbNativeFolder),onClick:choose,children:busy?'در حال ثبت…':state?.locked?'اتصال به همین مسیر':root?'انتخاب یا یکسان‌سازی مسیر':'انتخاب مسیر'","disable locked native picker");
 p=once(p,"e.jsx(PB1386ArchiveSettings,{})","state?.locked&&e.jsx('p',{role:'status',style:{color:'#187449',fontWeight:700},children:'🔒 مسیر ذخیره‌سازی قفل شده است. تغییر مسیر از سایت مجاز نیست.'}),window.pbNativeFolder&&state?.canManageLock&&e.jsx('button',{type:'button',disabled:busy,onClick:toggleLock,children:state.locked?'باز کردن قفل مسیر':'قفل کردن مسیر'}),e.jsx(PB1386ArchiveSettings,{})","lock controls");
 return s.slice(0,a)+p+s.slice(b)+'\n/* PB2151 storage lock UI */\n';
}
module.exports={patchFinance,patchStorage,pb2151Receipt,pb2151Insert};
