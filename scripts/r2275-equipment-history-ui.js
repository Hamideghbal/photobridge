(()=>{
 const e=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n};
 const date=(v,dayOnly=false)=>{
   if(!v)return '—';
   const raw=String(v),d=new Date(dayOnly?raw.slice(0,10)+'T12:00:00+03:30':raw);
   return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',...(dayOnly?{}:{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}).format(d):'—';
 };
 const status={extended:'تمدید شده؛ بدون برگشت فیزیکی',received:'دریافت شده',missing_return:'کسری برگشت',out:'نزد عکاس',unconfirmed_return:'برگشت ثبت نشده'};
 let active=null;
 window.pb2275EquipmentHistory=function(itemId,assetId=''){
  if(active?.isConnected)active.close();
  const dialog=e('dialog','pb2275HistoryDialog');active=dialog;dialog.dir='rtl';
  const head=e('header','pb2275HistoryHead'),heading=e('div'),title=e('h2','','تاریخچه تجهیز'),sub=e('small','','تحویل و دریافت واقعی واحدهای فیزیکی');heading.append(title,sub);
  const close=e('button','','بستن');close.type='button';close.onclick=()=>dialog.close();head.append(heading,close);
  const controls=e('div','pb2275HistoryControls'),label=e('label','','واحد فیزیکی'),select=e('select');select.setAttribute('aria-label','انتخاب واحد فیزیکی');label.append(select);controls.append(label);
  const coverage=e('p','pb2275HistoryNote','سوابق از زمان ثبت تحویل با کد واحد نمایش داده می‌شوند. رزرو بدون تحویل و سوابق قدیمی بدون کد قطعی، به‌عنوان تحویل واقعی نشان داده نمی‌شوند.');
  const result=e('div','pb2275HistoryResults');result.setAttribute('aria-live','polite');
  const footer=e('footer','pb2275HistoryPager'),prev=e('button','','قبلی'),next=e('button','','بعدی'),num=e('span','','صفحه ۱');prev.type=next.type='button';footer.append(prev,num,next);
  dialog.append(head,controls,coverage,result,footer);document.body.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();if(active===dialog)active=null},{once:true});dialog.showModal();
  let selected=String(assetId||''),page=1,token=0;
  async function load(){
   const request=++token;prev.disabled=next.disabled=true;select.disabled=true;result.replaceChildren(e('p','','در حال دریافت تاریخچه…'));
   try{
    const params=new URLSearchParams({page:String(page)});if(selected)params.set('assetId',selected);
    const out=await api('/api/rental/items/'+encodeURIComponent(itemId)+'/history?'+params.toString(),{cache:'no-store'});
    if(!dialog.isConnected||request!==token)return;
    if(out?.coverage!=='recorded_physical_handovers_only'||!Array.isArray(out.rows)||!Array.isArray(out.units))throw Error('history_unavailable');
    title.textContent='تاریخچه '+[out.item?.brand,out.item?.model||out.item?.title].filter(Boolean).join(' ');
    const all=e('option','','همه واحدها');all.value='';select.replaceChildren(all);
    for(const unit of out.units){const option=e('option','','کد '+unit.system_code+(unit.serial_number?' · سریال '+unit.serial_number:'')+(unit.deleted_at?' · حذف‌شده':unit.active?'':' · غیرفعال'));option.value=unit.id;select.append(option)}
    select.value=selected;select.disabled=false;
    result.replaceChildren();
    if(!out.rows.length)result.append(e('p','pb2275HistoryNote','برای این انتخاب هنوز سابقه تحویل ثبت‌شده‌ای وجود ندارد.'));
    for(const row of out.rows){
      const card=e('article','pb2275HistoryRow'),top=e('div','pb2275HistoryRowHead');
      top.append(e('b','',row.photographer_name||'نام ثبت نشده'),e('span','pb2275HistoryStatus',status[row.custody_status]||'نامشخص'));card.append(top);
      const fields=[['کد واحد',row.system_code],['شماره سریال فعلی',row.serial_number||'—'],['بازه آفیش',date(row.rental_start,true)+' تا '+date(row.rental_end,true)],['تحویل واقعی',date(row.handed_out_at)+(row.continuation?' (ادامه تحویل قبلی)':'')],['دریافت واقعی',row.returned_at?date(row.returned_at):row.custody_status==='extended'?'بدون دریافت؛ تمدید آفیش':'ثبت نشده']];
      if(row.extension_transfer_at)fields.push(['زمان ثبت تمدید',date(row.extension_transfer_at)]);
      const details=e('dl','pb2275HistoryFields');
      for(const [k,v] of fields){const field=e('div');field.append(e('dt','',k),e('dd','',v));details.append(field)}
      card.append(details);result.append(card);
    }
    num.textContent='صفحه '+page.toLocaleString('fa-IR');prev.disabled=page<=1;next.disabled=!out.hasMore;result.scrollTop=0;
   }catch(err){
    if(!dialog.isConnected||request!==token)return;
    select.disabled=false;result.replaceChildren(e('p','pb2275HistoryNote','دریافت تاریخچه از سرور انجام نشد. اتصال اینترنت و نسخه جدید فروشگاه را بررسی کنید.'));
    const retry=e('button','','تلاش دوباره');retry.type='button';retry.onclick=load;result.append(retry);prev.disabled=page<=1;
   }
  }
  select.onchange=()=>{selected=select.value;page=1;load()};prev.onclick=()=>{if(page>1){page--;load()}};next.onclick=()=>{page++;load()};load();
 };
})();
