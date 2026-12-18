(()=>{
 const $=s=>document.querySelector(s);
 let entering='',lastSent='',paintBusy=false;
 const paintEntry=()=>{
  for(const button of document.querySelectorAll('[data-enter-store-r96]')){
   const isBusy=entering!==''&&button.dataset.enterStoreR96===entering;
   if(isBusy){button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='در حال ورود…'}
   else if(button.getAttribute('aria-busy')==='true'){button.disabled=false;button.removeAttribute('aria-busy');button.textContent='ورود به فروشگاه'}
  }
 };
 const originalSelect=selectShop,originalChooser=renderStoreChooserR96;
 selectShop=async function(id,...args){if(entering)return;entering=String(id);paintEntry();try{return await originalSelect.call(this,id,...args)}finally{entering='';paintEntry()}};
 renderStoreChooserR96=function(...args){const result=originalChooser.apply(this,args);paintEntry();return result};
 const arrangeFinance=()=>{
  const root=$('#financePanel'),pane=root?.querySelector('.financePaneV811.active'),summary=root?.querySelector('.financeSummaryV815');
  if(!pane||!summary)return;
  const toolbar=pane.querySelector('.invoiceListToolbarV813,.statementToolbarV813,#pb2331PaymentsToolbar');
  if(toolbar&&toolbar.nextElementSibling!==summary)toolbar.after(summary);
 };
 const originalTab=setFinanceTabV811;
 setFinanceTabV811=function(...args){const result=originalTab.apply(this,args);arrangeFinance();return result};
 const originalFinance=renderFinance;
 renderFinance=function(...args){const result=originalFinance.apply(this,args);arrangeFinance();return result};
 async function paintQueue(){
  const target=$('#bookings'),queue=window.pb2337RentalQueue,id=String(shopId||''),owner=photographerMe?.user?.userId;
  if(!target||!queue||paintBusy)return;paintBusy=true;
  try{
   const rows=await queue.list(id,owner);if(id!==String(shopId||'')||owner!==photographerMe?.user?.userId)return;
   let box=$('#pb2337RentalQueue');if(!box){box=document.createElement('div');box.id='pb2337RentalQueue';target.before(box)}
   const visible=rows.filter(x=>x.state!=='sent'||!allBookings.some(b=>String(b.id)===String(x.serverId)));
   const fingerprint=JSON.stringify(visible.map(x=>[x.id,x.state,x.error]));if(box.dataset.rows!==fingerprint){box.dataset.rows=fingerprint;box.replaceChildren();
    for(const job of visible){const row=document.createElement('div');row.className='pb2337QueueCard';const title=document.createElement('b'),detail=document.createElement('small');
     title.textContent=job.state==='sent'?'ارسال شد؛ در انتظار تأیید فروشگاه':job.state==='attention'?'ارسال نشد؛ نیازمند بررسی':'در انتظار ارسال';
     const jalali=date=>new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Tehran'}).format(new Date(date+'T12:00:00Z'));
     detail.textContent=jalali(job.body.startDate)+' تا '+jalali(job.body.endDate)+' · '+job.body.items.length.toLocaleString('fa-IR')+' قلم'+(job.state==='attention'?(job.error==='equipment_unavailable'?' · موجودی کافی نیست':job.error==='membership_profile_required'?' · اطلاعات عضویت ناقص است':' · دسترسی یا اطلاعات سفارش را بررسی کنید'):'');
     row.append(title,detail);
     if(job.state==='attention'){const note=document.createElement('small');note.textContent='لطفاً هنگام اتصال، وضعیت سفارش را بررسی و در صورت نیاز آفیش جدید ثبت کنید.';row.append(note)}
     box.append(row);
    }
   }
   const sent=rows.filter(x=>x.state==='sent').map(x=>x.id).join('|');if(sent&&sent!==lastSent&&navigator.onLine){lastSent=sent;void loadBookings()}else lastSent=sent;
  }catch{}finally{paintBusy=false}
 }
 window.pb2337QueueBooking=async()=>{
  const body=validRequestBody();if(!body)return;
  if(!$('#rentalRequestConsentV809')?.checked)return;
  const owner=photographerMe?.user?.userId,target=selectedShopRecord();
  const error=$('#rentalRequestMsgV809');
  try{await window.pb2337RentalQueue.enqueue(body,owner,String(target?.name||''))}
  catch{if(error)error.textContent='ذخیره آفلاین انجام نشد. ابتدا یک بار با اینترنت وارد همین فروشگاه شوید یا فضای ذخیره‌سازی را بررسی کنید.';return}
  if(String(shopId)!==String(body.shopId))return;
  closeRentalRequestV809();closeRentalDateConfirmV811();$('#notes').value='';pb2100SetDays([]);window.pb2105ResetCalendar?.();renderItems();openStoreSection('bookingsPanel');
  msg('آفیش روی دستگاه ذخیره شد؛ پس از اتصال اینترنت ارسال و موجودی بررسی می‌شود.',true);void paintQueue();
 };
 window.addEventListener('pb2337RentalQueueChanged',()=>void paintQueue());window.addEventListener('online',()=>void paintQueue());
 setInterval(()=>{if($('#financePanel.mobileActive'))arrangeFinance();if($('#bookingsPanel.mobileActive'))void paintQueue()},1200);
 arrangeFinance();
})();
