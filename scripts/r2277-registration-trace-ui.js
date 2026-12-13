(()=>{
 const input=document.getElementById('pb2276RentalSearch');
 const summary=document.getElementById('pb2278RegistrationResult');
 const add=(parent,tag,text)=>{
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
 };
 const key=value=>pb2276SearchKey(value).replace(/\s+/g,'');
 const model=row=>row.model||row.current_title;
 const mismatch=row=>!!(row.registered_title&&model(row)&&key(row.registered_title)!==key(model(row)));
 const codes=row=>Array.isArray(row.asset_codes)?row.asset_codes.map(String):[];
 const lookup=async(q,signal)=>{
  const out=await api('/api/rental/inventory-registration-trace?q='+encodeURIComponent(q),{cache:'no-store',signal});
  const rows=out.rows||[];
  // A full unit code takes priority over titles. Prefer model hits to incidental partial QR matches.
  const exact=rows.filter(row=>codes(row).includes(q));
  const titles=rows.filter(row=>key(row.registered_title).includes(q));
  return {...out,rows:exact.length?exact:titles.length?titles:rows};
 };

 // A short focal length can also match unrelated QR digits on current cards.
 // Keep historical hits separate so they never inflate the inventory count.
 let timer,request;
 window.pb2278SearchHistory=function(value,visible){
  clearTimeout(timer);
  request?.abort();
  summary.hidden=true;
  summary.replaceChildren();
  const q=key(value);
  if(q.length<2||data?.staffMode||!data?.shop||visible&&!/\d/.test(q))return;
  const shop=data.shop.id;
  const controller=request=new AbortController();
  timer=setTimeout(async()=>{
   try{
    const out=await lookup(q,controller.signal);
    if(controller.signal.aborted||shop!==data?.shop?.id||key(input.value)!==q)return;
    const rows=out.rows||[];
    const conflict=rows.find(mismatch);
    if(visible&&!conflict)return;
    if(!rows.length){
     summary.textContent='در سوابق ثبت هم نتیجه‌ای پیدا نشد. اگر کد گرفته‌اید، همان کد را جست‌وجو کنید و دوباره ثبت نکنید.';
    }else{
     const row=conflict||rows[0];
     add(summary,'strong',conflict?'مدل ثبت‌شده با کارت فعلی تفاوت دارد.':'سابقهٔ ثبت پیدا شد.');
     add(summary,'span','هنگام ثبت «'+(row.registered_title||'—')+'» · کارت فعلی «'+(model(row)||'—')+'»');
     if(codes(row).length)add(summary,'span','کد واحد '+(codes(row).includes(q)?q:codes(row)[0]));
     const button=add(summary,'button','مشاهدهٔ ثبت‌ها و کدها');
     button.type='button';
     button.className='mini';
     button.onclick=()=>window.pb2277RegistrationTrace();
    }
   }catch(e){
    if(controller.signal.aborted||shop!==data?.shop?.id||key(input.value)!==q||visible)return;
    summary.textContent='بررسی سوابق ثبت انجام نشد. برای تلاش مجدد «پیگیری ثبت‌های قبلی» را بزنید.';
   }
   summary.hidden=false;
  },450);
 };

 window.pb2277RegistrationTrace=async function(code,overlay){
  const query=String(code??input.value).trim();
  if(key(query).length<2){input.focus();storeNotice('نام مدل یا کد QR را برای پیگیری وارد کنید.','پیگیری ثبت تجهیز');return}
  const d=document.createElement('dialog');
  d.dir='rtl';
  d.style.cssText='width:min(720px,92vw);max-height:85vh;overflow:auto;border:1px solid #ccd6e5;border-radius:12px;padding:16px;background:white;color:#24364b';
  add(d,'h3','پیگیری ثبت‌های قبلی «'+query+'»');
  const close=add(d,'button','بستن');
  close.type='button';
  close.onclick=()=>d.close();
  const body=add(d,'div','در حال دریافت گزارش ثبت…');
  document.body.append(d);
  d.addEventListener('close',()=>d.remove(),{once:true});
  d.showModal();
  try{
   const out=await lookup(key(query));
   if(!d.isConnected)return;
   body.replaceChildren();
   const rows=code?(out.rows||[]).filter(row=>codes(row).includes(String(code))):out.rows;
   if(!rows?.length){add(body,'p','در گزارش ثبت این فروشگاه نتیجه‌ای پیدا نشد. ممکن است ثبت قدیمی فاقد گزارش باشد. دوباره ثبت نکنید.');return}
   add(body,'p','این گزارش صرفاً خواندنی است و موجودی یا کد QR را تغییر نمی‌دهد.');
   for(const row of rows){
    const card=add(body,'section','');
    card.style.cssText='border-top:1px solid #dde5ef;padding:12px 0';
    if(mismatch(row))add(card,'p','مدل ثبت‌شده با کارت فعلی تفاوت دارد. تا بررسی موجودی، دوباره ثبت نکنید و واحد را حذف نکنید.').style.color='#92400e';
    add(card,'b','عنوان هنگام ثبت «'+String(row.registered_title||'—')+'»');
    add(card,'p','کارت فعلی «'+[categoryLabel(row.category),row.brand,model(row)].filter(Boolean).join(' · ')+'»');
    add(card,'p','تعداد ثبت‌شده '+String(row.added_qty||'—')+' | موجودی فعلی کارت '+String(row.stock_total??'—'));
    add(card,'p','کدهای ثبت '+(codes(row).join('، ')||'—'));
    if(row.deleted_at||row.demo_hidden)add(card,'p',row.deleted_at?'کارت فعلی حذف شده است.':'کارت فعلی با پیشوند آزمایشی از فهرست پنهان شده است.');
    else if(!overlay){
     const b=add(card,'button','نمایش کارت فعلی در فهرست');
     b.type='button';
     b.onclick=()=>{
      d.close();
      if(!pb2274SelectSavedRental({itemId:row.item_id})){storeNotice('کارت در فهرست فعلی نیست. گزارش ثبت را بررسی کنید.','پیگیری تجهیز');return}
      window.pb2278RevealRental(row.item_id);
     };
    }
   }
   if(out.hasMore)add(body,'p','فقط ۱۰۰ ثبت آخر نمایش داده شد. عبارت دقیق‌تری وارد کنید.');
  }catch(e){if(d.isConnected)body.textContent='گزارش دریافت نشد. اتصال و نسخه سرور را بررسی کنید.'}
 };

 window.pb2278RevealRental=function(itemId){
  requestAnimationFrame(()=>{
   const card=[...document.querySelectorAll('#itemsList [data-pb2205-card]')].find(el=>el.dataset.pb2205Card===String(itemId));
   if(!card||card.hidden||!card.getClientRects().length)return;
   card.scrollIntoView({block:'center',behavior:'instant'});
   card.classList.add('pb2278Saved');
   setTimeout(()=>card.classList.remove('pb2278Saved'),4500);
  });
 };
})();
