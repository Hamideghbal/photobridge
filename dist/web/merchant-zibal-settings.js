(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const owner=$('owner'),merchant=$('merchant'),enabled=$('enabled'),save=$('save');
 $('callbackUrl').textContent=location.origin+'/api/payments/zibal/merchant/callback';
 const errors={merchant_required:'کد پذیرندهٔ زیبال را وارد کنید.',invalid_merchant:'کد پذیرنده معتبر نیست.'};
 const notice=message=>{$('notice').textContent=message;};
 const setBusy=busy=>{for(const element of [owner,merchant,enabled,save])element.disabled=busy;};
 const settingPath=()=>'/api/admin/merchant-zibal/'+owner.value;
 async function api(path,options){
  const response=await fetch(path,options);
  const body=await response.json();
  if(!response.ok)throw Error(errors[body.error]||'عملیات انجام نشد.');
  return body;
 }
 function paint(settings){
  enabled.checked=settings.enabled;
  merchant.value='';
  $('credential').textContent=settings.configured?'کد پذیرنده ذخیره شده است. برای تغییر، کد جدید را وارد کنید.':'کد پذیرنده هنوز ثبت نشده است.';
  const reviews=$('reviews');
  reviews.replaceChildren();
  for(const payment of settings.reviews||[]){
   const item=document.createElement('li');
   item.textContent='شناسه سفارش '+payment.target_id+' · '+Number(payment.amount).toLocaleString('fa-IR')+' تومان · شناسه زیبال '+payment.track_id;
   reviews.append(item);
  }
  $('reviewPanel').hidden=!reviews.childElementCount;
 }
 async function load(){
  setBusy(true);
  notice('');
  try{paint(await api(settingPath()));setBusy(false);}
  catch(error){notice(error.message);owner.disabled=false;}
 }
 owner.onchange=load;
 $('settings').onsubmit=async event=>{
  event.preventDefault();
  setBusy(true);
  try{
   await api(settingPath(),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({enabled:enabled.checked,merchant:merchant.value})});
   paint(await api(settingPath()));
   notice('تنظیمات ذخیره شد.');
  }catch(error){notice(error.message);}
  finally{setBusy(false);}
 };
 (async()=>{
  try{
   const [shops,labs]=await Promise.all([api('/api/admin/equipment-rental/overview'),api('/api/admin/labs')]);
   for(const [kind,label,rows]of [['shop','فروشگاه‌ها',shops.shops],['lab','لابراتوارها',labs.labs]]){
    const group=document.createElement('optgroup');
    group.label=label;
    for(const item of rows)group.append(new Option(item.name,kind+'/'+item.id));
    owner.append(group);
   }
   if(owner.value)await load();
   else notice('مجموعه‌ای برای تنظیم درگاه وجود ندارد.');
  }catch(error){notice(error.message);}
 })();
})();
