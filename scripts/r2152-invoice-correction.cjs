'use strict';
const {pb2145ConfirmedCorrection}=require('./r2145-native-finance.cjs');
function once(s,a,b,label){const n=s.split(a).length-1;if(n!==1)throw Error('[R2152] '+label+' count '+n);return s.replace(a,()=>b)}
function pb2152CorrectionRow(result,target){
 if(result?.queued||result?.operationId||!target?.customer_id)return null;
 return pb2145ConfirmedCorrection(result,target);
}
async function pb2152Submit({target,form,status,paint,post,reveal,close,refresh,failure}){
 if(!form.note?.trim())return failure('validation','دلیل اصلاح را وارد کنید.');
 const amount=Number(form.amount),direction=form.direction;
 if(!Number.isSafeInteger(amount)||amount<=0||!['increase','decrease'].includes(direction))return failure('validation','مبلغ اصلاحیه معتبر نیست.');
 const progress=status('ثبت اصلاحیه فاکتور');
 if(!progress)return;
 try{
  await paint();
  const result=await post({targetType:'invoice',targetId:target.id,note:form.note.trim(),direction,amount});
  if(result?.queued||result?.operationId){close();progress.finish('queued','اصلاحیه در صف همگام‌سازی است؛ دوباره ثبت نکنید.');return;}
  if(!result?.correction?.id){progress.finish('unknown','پاسخ قطعی ثبت اصلاحیه دریافت نشد؛ قبل از تکرار فهرست را بررسی کنید.');return;}
  const row=pb2152CorrectionRow(result,target);
  let visible=false;
  try{if(row){reveal(row,result);visible=true;}}catch(error){console.warn('[R2152] confirmed correction render',error);}
  close();
  progress.finish('confirmed',visible?'اصلاحیه فاکتور شماره '+String(row.number)+' ثبت شد.':'اصلاحیه ثبت شد؛ فهرست نیاز به بازخوانی دارد. دوباره ثبت نکنید.');
  void Promise.resolve().then(refresh).catch(()=>console.warn('[R2152] correction list refresh'));
 }catch(error){
  const code=error?.data?.error;
  if(['invalid_correction','invalid_correction_amount','invoice_not_found'].includes(code))progress.finish('rejected',code==='invoice_not_found'?'فاکتور پیدا نشد.':'مبلغ یا اطلاعات اصلاحیه معتبر نیست.');
  else progress.finish('unknown','تأیید قطعی دریافت نشد؛ پیش از ثبت مجدد، فهرست و صف همگام‌سازی را بررسی کنید.');
 }
}
function patch2152(s){
 if(s.includes('/* PB2152 confirmed invoice correction */'))return s;
 const a=s.indexOf('function ub({role:t,'),b=s.indexOf('}function hb(',a);
 if(a<0||b<=a)throw Error('[R2152] finance region');
 let p=s.slice(a,b+1);
 if(!p.includes('pb2151PendingDocuments=x.useRef(new Map())'))throw Error('[R2152] confirmed finance state missing');
 const branch='Be=async()=>{if(K?.targetType==="invoice"){if(we)return;H(!0);try{await pb2152Submit({target:K.target,form:be,status:pb2150Status,paint:pb2150Paint,post:payload=>Me("/api/lab/finance/corrections",{method:"POST",body:JSON.stringify(payload)}),reveal:(row,result)=>ra.flushSync(()=>{pb2151PendingDocuments.current.set(String(row.id),row);o(rows=>pb2151Insert(rows,row));if(l)c("");if(pb1427InvoiceCustomer&&String(pb1427InvoiceCustomer)!==String(row.customer_id))pb1427SetInvoiceCustomer("");const day=$s(row.issued_at);if((_pbInvAppliedFrom&&day<$s(_pbInvAppliedFrom))||(_pbInvAppliedTo&&day>$s(_pbInvAppliedTo)))pb2060InvoiceRange("","");Ie(1);if(typeof pb2051SetInvoicesReady==="function")pb2051SetInvoicesReady(true);if(result.accountBalance!=null&&Number.isFinite(Number(result.accountBalance)))C(rows=>rows.map(customer=>String(customer.id)===String(row.customer_id)?{...customer,balance:Number(result.accountBalance)}:customer));}),close:()=>{X(!1);fe(null)},refresh:async()=>{await ce();if(w==="statement"&&z)await b(void 0,!0)},failure:(_,message)=>pb2150Validation(message)});}finally{H(!1)}return;}';
 p=once(p,'Be=async()=>{',branch,'invoice correction handler');
 // Browser lacks the native helper; give the correction row builder a distinct name.
 const builder=pb2145ConfirmedCorrection.toString().replace('function pb2145ConfirmedCorrection','function pb2152BuildCorrection');
 const row=pb2152CorrectionRow.toString().replace('pb2145ConfirmedCorrection(result,target)','pb2152BuildCorrection(result,target)');
 return s.slice(0,a)+p+s.slice(b+1)+'\n'+builder+'\n'+row+'\n'+pb2152Submit.toString()+'\n/* PB2152 confirmed invoice correction */\n';
}
module.exports={patch2152,pb2152CorrectionRow,pb2152Submit};
