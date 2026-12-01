'use strict';
const {patchManual}=require('./r2145-native-finance.cjs');
function one(s,a,b,label){const n=s.split(a).length-1;if(n!==1)throw Error('[R2150] '+label+' count '+n);return s.replace(a,()=>b)}
function pb2150Outcome(result,key){
 if(result?.queued||result?.operationId)return 'queued';
 return result?.[key]?.id?'confirmed':'unknown';
}
function pb2150Paint(){
 return new Promise(resolve=>{let done=false;const finish=()=>{if(!done){done=true;resolve()}};setTimeout(finish,100);if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>setTimeout(finish,0));});
}
function pb2150Status(label){
 if(document.querySelector('dialog.pb2150FinanceStatus[open]'))return null;
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
 const dialog=make('dialog','pb2150FinanceStatus'),box=make('section','pb2150FinanceStatusBox'),icon=make('span','pb2150FinanceStatusIcon'),title=make('h3',null,'در حال '+label+'…'),detail=make('p',null,'منتظر تأیید سرور هستیم. لطفاً دوباره ثبت نکنید.'),close=make('button',null,'بستن');
 let pending=true,timer;
 dialog.dir='rtl';dialog.setAttribute('aria-label','وضعیت '+label);dialog.setAttribute('aria-busy','true');dialog.dataset.state='pending';
 box.setAttribute('role','status');box.setAttribute('aria-live','polite');icon.setAttribute('aria-hidden','true');close.type='button';close.hidden=true;
 box.append(icon,title,detail,close);dialog.append(box);document.body.append(dialog);
 const dismiss=()=>{if(!pending&&dialog.open)dialog.close()};
 close.onclick=dismiss;dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});dialog.addEventListener('close',()=>{clearTimeout(timer);dialog.remove()},{once:true});
 try{dialog.showModal()}catch(error){dialog.remove();throw error}
 return {finish(state,message){
  if(!pending)return;pending=false;dialog.dataset.state=state;dialog.setAttribute('aria-busy','false');
  icon.textContent=state==='confirmed'?'✓':state==='queued'?'…':'!';
  title.textContent=state==='confirmed'?label+' انجام شد':state==='queued'?'در صف همگام‌سازی':state==='rejected'?'ثبت انجام نشد':'وضعیت ثبت نامشخص است';
  detail.textContent=message;close.hidden=false;close.focus({preventScroll:true});
  if(state==='confirmed')timer=setTimeout(dismiss,3500);
 }};
}
function pb2150Error(error,kind){
 const code=error?.data?.error;
 if(code==='adjustment_exceeds_balance')return {state:'rejected',message:'مبلغ تخفیف بیشتر از مانده بدهی است.'};
 if(['invalid_payment','invalid_adjustment','invalid_manual_invoice','invoice_not_found','customer_not_found','invalid_invoice_items'].includes(code))return {state:'rejected',message:'اطلاعات '+kind+' معتبر نیست؛ فرم را بررسی کنید.'};
 return {state:'unknown',message:'تأیید قطعی دریافت نشد. قبل از ثبت دوباره، فهرست و صف همگام‌سازی را بررسی کنید.'};
}
const helpers=[pb2150Outcome,pb2150Paint,pb2150Status,pb2150Error].map(fn=>fn.toString()).join('\n');
function patch2150Manual(s){
 if(s.includes('/* PB2150 manual progress */'))return s;
 s=patchManual(s);
 const a=s.indexOf('function manual({api,customers=[],refresh,onConfirmed}){'),b=s.indexOf('const escape=',a);
 if(a<0||b<=a)throw Error('[R2150] manual region');
 let p=s.slice(a,b);
 p=one(p,"saving=true;submit.disabled=true;submit.textContent='در حال ثبت…';","const progress=pb2150Status('ثبت فاکتور');if(!progress)return;saving=true;submit.disabled=true;submit.textContent='در حال ثبت…';",'manual progress start');
 p=one(p,"try{const out=await api('/api/lab/invoices/manual'","try{await pb2150Paint();const out=await api('/api/lab/invoices/manual'",'paint before POST');
 const start=p.indexOf("if(!out?.queued&&!out?.operationId&&out?.invoice?.id)"),end=p.indexOf("finally{saving=false;",start);
 if(start<0||end<=start)throw Error('[R2150] manual result');
 p=p.slice(0,start)+"const state=pb2150Outcome(out,'invoice');if(state==='unknown'){progress.finish(state,'پاسخ قطعی ثبت فاکتور دریافت نشد؛ قبل از تکرار فهرست و صف همگام‌سازی را بررسی کنید.');return;}if(state==='confirmed'){try{onConfirmed?.(out)}catch(error){console.warn('[R2150] confirmed invoice render',error)}}progress.finish(state,state==='queued'?'فاکتور در صف همگام‌سازی است؛ دوباره ثبت نکنید.':'فاکتور شماره '+String(out.invoice.number||'')+' ثبت شد.');dialog.close();void Promise.resolve().then(refresh).catch(()=>console.warn('[R2150] invoice list refresh'));}\n  catch(e){const failure=pb2150Error(e,'فاکتور');progress.finish(failure.state,failure.message);}"+p.slice(end);
 return s.slice(0,a)+helpers+'\n'+p+s.slice(b)+'\n/* PB2150 manual progress */\n';
}
function patch2150Ui(s){
 if(s.includes('/* PB2150 finance write progress */'))return s;
 const a=s.indexOf('function ub({role:t,'),b=s.indexOf('}function hb(',a);
 if(a<0||b<=a)throw Error('[R2150] finance region');
 let p=s.slice(a,b+1);
 const spec=[['const oe=async()=>',',ee=async()=>','payment','ثبت پرداخت','/api/lab/finance/payments','JSON.stringify({...He,amount:Je})','ft({customerId:"",invoiceId:"",amount:"",method:"cash",note:""});L(!1);','if(Je<=0||!He.invoiceId&&!He.customerId)return pb2150Validation("عکاسی و مبلغ دریافت را مشخص کن.");','He.amount'],[',Q=async()=>',',ye=async()=>','adjustment','ثبت تخفیف','/api/lab/finance/customer-adjustments','JSON.stringify({customerId:z,amount:Je,note:ot.note})','Ee({amount:"",note:"تخفیف دستی حساب"});v(!1);','if(!z||Je<=0)return pb2150Validation("مبلغ تخفیف را وارد کن.");','ot.amount']];
 for(const [from,to,key,label,route,payload,reset,validate,amount] of spec){
  const i=p.indexOf(from),j=p.indexOf(to,i);if(i<0||j<=i)throw Error('[R2150] '+key+' boundary');
  const old=p.slice(i,j);if(!old.includes(route)||!old.includes(payload))throw Error('[R2150] '+key+' request mismatch');
  const next=from+'{const Je=Math.round(Number('+amount+'||0));'+validate+'const progress=pb2150Status("'+label+'");if(!progress)return;H(!0);try{await pb2150Paint();const result=await Me("'+route+'",{method:"POST",body:'+payload+'});const state=pb2150Outcome(result,"'+key+'");if(state==="unknown"){progress.finish(state,"پاسخ قطعی ثبت دریافت نشد؛ پیش از تکرار، فهرست و صف همگام‌سازی را بررسی کنید.");return;}'+reset+'progress.finish(state,state==="queued"?"در صف همگام‌سازی است؛ دوباره ثبت نکنید.":"'+label+' با موفقیت انجام شد.");void Promise.resolve().then(ce).then(()=>w==="statement"&&z?b(void 0,!0):undefined).catch(()=>console.warn("[R2150] finance refresh"));}catch(error){const failure=pb2150Error(error,"'+label+'");progress.finish(failure.state,failure.message);}finally{H(!1)}}';
  p=p.slice(0,i)+next+p.slice(j);
 }
 // A failed post-write statement refresh must not open an OS alert.
 p=p.replaceAll('alert("دریافت حساب معین انجام نشد.")','pb2150Validation("دریافت حساب معین انجام نشد.")');
 return s.slice(0,a)+p+s.slice(b+1)+'\n'+helpers+'\nfunction pb2150Validation(message){const status=pb2150Status("بررسی اطلاعات");status?.finish("rejected",message)}\n/* PB2150 finance write progress */\n';
}
module.exports={patch2150Manual,patch2150Ui,pb2150Outcome,pb2150Status,pb2150Error};
