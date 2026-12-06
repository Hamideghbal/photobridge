(()=>{
 const fetch=window.__PB_DESKTOP_FETCH__||window.fetch.bind(window);
 if(window.__PB_DESKTOP_OVERLAY_101__)return;window.__PB_DESKTOP_OVERLAY_101__=true;
 const style=document.createElement('style');style.textContent=`
 /* R1830: remove only the camera Windows app's blue header wash. Keep the selected-tab underline. */
 body.rentalAppReady.pb1830CameraDesktop::before{display:none!important;content:none!important;background:none!important}
 /* The Windows camera store uses a flat white header; remove legacy washes,
    gradients and shadows without disabling the active button's underline. */
 html body.rentalAppReady.pb1830CameraDesktop::before,
 html body.rentalAppReady.pb1830CameraDesktop header.top::before,
 html body.rentalAppReady.pb1830CameraDesktop header.top::after,
 html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav::before,
 html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav::after{
  display:none!important;content:none!important;background:none!important;box-shadow:none!important;filter:none!important
 }
 html body.rentalAppReady.pb1830CameraDesktop header.top,
 html body.rentalAppReady.pb1830CameraDesktop #rentalHeaderFilterHost,
 html body.rentalAppReady.pb1830CameraDesktop #rentalHeaderFilterHost.rentalHeaderFilterHost.pb848ContextActive{
  background:#fff!important;box-shadow:none!important;filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important
 }
 html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav{
  background:transparent!important;box-shadow:none!important;filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important
 }
 body:not(.rentalAppReady) #rentalHeaderFilterHost{display:none!important}
 #desktopState{position:absolute;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:clamp(230px,32vw,450px);max-width:calc(100% - 570px);display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:3px 8px;color:#475467;direction:rtl;font:11px/1.5 Vazirmatn,Tahoma,sans-serif;z-index:8;background:transparent;border:0;box-shadow:none;padding:0}
 #desktopState[hidden]{display:none!important}#desktopState button{all:unset;cursor:pointer;font:inherit;color:#315efb;white-space:nowrap}#desktopState button:focus-visible{outline:2px solid #315efb;outline-offset:3px;border-radius:3px}#desktopState button:disabled{opacity:.55;cursor:wait}#desktopState button[hidden]{display:none}
 #desktopState>span:before{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:#98a2b3;margin-inline-end:5px}#desktopState[data-state=online]>span:before{background:#12b76a}#desktopState[data-state=error]>span:before{background:#f04438}#desktopState[data-state=pending]>span:before{background:#f79009}#desktopSyncDetail{flex-basis:100%;font-size:9px;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#667085}

 body.pbStoreFrameOwner #rentalDesktopPrimaryNav [data-rental-desktop-tab="items"],
 body.pbStoreFrameOwner #rentalDesktopPrimaryNav [data-rental-desktop-tab="bookings"],
 body.pbStoreFrameOwner #rentalDesktopPrimaryNav [data-rental-desktop-tab="photographers"],
 body.pbStoreFrameOwner #rentalMobileBottomNav [data-rental-bottom-tab="items"],
 body.pbStoreFrameOwner #rentalMobileBottomNav [data-rental-bottom-tab="bookings"],
 body.pbStoreFrameOwner #rentalMobileBottomNav [data-rental-bottom-tab="photographers"],
 body.pbStoreFrameOwner #rentalMobileDrawer [data-rental-tab="photographers"],
 body.pbStoreFrameOwner #tabs [data-tab="items"],
 body.pbStoreFrameOwner #tabs [data-tab="bookings"],
 body.pbStoreFrameOwner #tabs [data-tab="photographers"],
 body.pbStoreFrameOwner #pb848BookingHeaderTabs,
 body.pbStoreFrameOwner #rentalHeaderFilterHost [data-pb848-context-tab="photographers"],
 body.pbStoreFrameOwner #pbR100F9StaffSettings,
 body.pbStoreFrameOwner #settings .box:has(#rentalAgentStatus),
 body.pbStoreFrameOwner #rentalAgentTokenWrap,
 body.pbStoreFrameOwner .dashboardCards .stat:has(#statItems),
 body.pbStoreFrameOwner .dashboardCards .stat:has(#statPhotographers),
 body.pbStoreNoRental #rentalDesktopPrimaryNav [data-rental-desktop-tab="items"],
 body.pbStoreNoRental #rentalMobileBottomNav [data-rental-bottom-tab="items"],
 body.pbStoreNoRental #tabs [data-tab="items"],
 body.pbStoreNoSale #rentalDesktopPrimaryNav [data-rental-desktop-tab="sales"],
 body.pbStoreNoSale #rentalMobileBottomNav [data-rental-bottom-tab="sales"],
 body.pbStoreNoSale #tabs [data-tab="sales"]{display:none!important}
 body.pbStoreAccountTransition #app,body.pbStoreAccountTransition #rentalDesktopPrimaryNav,
 body.pbStoreAccountTransition #rentalMobileBottomNav{visibility:hidden!important;pointer-events:none!important}
 #desktopConflicts{position:fixed;inset:12%;z-index:2147483645;background:white;border:1px solid #d0d5dd;border-radius:15px;padding:25px;overflow:auto;direction:rtl;font:13px/2 Vazirmatn,Tahoma}#desktopConflicts[hidden]{display:none}#desktopConflicts pre{white-space:pre-wrap;direction:ltr;font-size:11px}#desktopConflicts button{font:inherit;border:0;border-radius:7px;background:#eef2ff;color:#315efb;margin:4px;padding:5px 10px}
 @media(max-width:1050px){#desktopState{max-width:calc(100% - 500px);font-size:10px}}
 /* A shared status badge for the Windows equipment tabs. */
 #pbStoreStatusHome{display:flex;justify-content:center;padding:6px 12px}
 #pbStoreStatusHome[hidden]{display:none}
 #pbStoreStatusHome>#desktopState{
  position:static;inset:auto;transform:none;width:auto;max-width:100%;
  border-radius:999px;background:#eef3f8;padding:4px 12px;font-size:11px;
 }
 #pbStoreStatusHome #desktopSyncAction,#pbStoreStatusHome #desktopSyncDetail{display:none!important}
 #pbStoreStatusHome #desktopState[data-state=online]{background:#e8f6f0;color:#175c46}
 @media(min-width:851px){
  html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav .pbR100F96MovingIndicator,
  html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav .pb921MainIndicator{display:none!important}
  html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav button[data-rental-desktop-tab].active{
   position:relative!important
  }
  html body.rentalAppReady.pb1830CameraDesktop #rentalDesktopPrimaryNav button[data-rental-desktop-tab].active::after{
   content:""!important;display:block!important;position:absolute!important;
   left:7px!important;right:7px!important;top:auto!important;bottom:2px!important;
   height:2px!important;border-radius:3px!important;background:#315efb!important;
   transform:none!important;pointer-events:none!important
  }
 }

 `;document.head.append(style);
 const bar=document.createElement('div');bar.id='desktopState';bar.hidden=true;bar.innerHTML='<span role="status" aria-live="polite"></span><button type="button" id="desktopSyncAction">↻ همگام‌سازی</button><button type="button" hidden>نیازمند بررسی</button><button type="button" hidden>ورود مجدد</button><small id="desktopSyncDetail"></small>';
 const headerHome=document.querySelector('header.top')||document.body;headerHome.append(bar);
 const statusHome=document.createElement('div');statusHome.id='pbStoreStatusHome';statusHome.hidden=true;
 const appRoot=document.getElementById('app');
 function placeSyncControls(camera){
  const home=camera&&appRoot?statusHome:headerHome;
  if(home===statusHome&&!statusHome.isConnected)appRoot.prepend(statusHome);
  if(bar.parentElement!==home)home.append(bar);
  statusHome.hidden=home!==statusHome||bar.hidden;
 }
 const panel=document.createElement('section');panel.id='desktopConflicts';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','بررسی همگام‌سازی');document.body.append(panel);let state=null,manual=false,reading=false,lastRevision=null,refreshPending=false,painting=false,logoutBusy=false,financePending=false,lastAppliedOverview=null;
 const messages={internet_offline:'اینترنت قطع است',login_required:'برای اتصال به سرور دوباره وارد شوید',server_desktop_update_required:'نسخهٔ سرور با همگام‌سازی برنامه سازگار نیست',invalid_server_response:'پاسخ سرور معتبر نیست',snapshot_account_mismatch:'حساب سرور با حساب این برنامه یکسان نیست',operation_id_reused:'شناسهٔ عملیات نیازمند بررسی است',server_error:'سرور با خطا پاسخ داد'};
 const statusClock=new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const time=value=>{try{return statusClock.format(new Date(value))}catch{return'—'}};
 function paintCompactStatus(hidden){
  if(statusHome.hidden!==hidden)statusHome.hidden=hidden;
  const online=navigator.onLine!==false&&state.online&&!['internet_offline','local_connection_failed','login_required'].includes(state.error);
  const appVersion=state.appVersion||navigator.userAgent.match(/(?:PhotoBridge[ _-]Store|photobridge-store-desktop)\/(\d+\.\d+\.\d+)(?:\s|$)/i)?.[1];
  const version=/^\d+\.\d+\.\d+$/.test(appVersion||'')?appVersion:null;
  const revision=String(window.__PB_STORE_UI_REVISION__||'').match(/r\d+/)?.[0];
  const label=['PhotoBridge Store'+(version?' '+version:''),!version&&revision?'رابط '+revision:'',online?'آنلاین':'آفلاین'].filter(Boolean).join(' · ');
  if(bar.firstElementChild.textContent!==label)bar.firstElementChild.textContent=label;
  if(bar.hasAttribute('title'))bar.removeAttribute('title');
  const status=online?'online':'error',conflictsHidden=!state.conflicts?.length,loginHidden=state.error!=='login_required';
  if(bar.dataset.state!==status)bar.dataset.state=status;
  if(bar.children[2].hidden!==conflictsHidden)bar.children[2].hidden=conflictsHidden;
  if(bar.children[3].hidden!==loginHidden)bar.children[3].hidden=loginHidden;
 }
 function paint(){if(!state)return;const hidden=!state.signedIn||!document.body.classList.contains('rentalAppReady');if(bar.hidden!==hidden)bar.hidden=hidden;if(bar.parentElement===statusHome){paintCompactStatus(hidden);return}let status='online',label='متصل به سرور',detail=state.lastSync?'آخرین دریافت: '+time(state.lastSync):'هنوز اطلاعات سرور دریافت نشده است';
  if(state.syncing||manual){status='pending';label=state.phase==='download'?'دریافت اطلاعات از سرور…':'ارسال تغییرات به سرور…';detail='تغییرات محلی در صف: '+Number(state.pending||0).toLocaleString('fa-IR')}
  else if(navigator.onLine===false||state.error==='internet_offline'){status='error';label='اینترنت قطع است';detail='اطلاعات محلی محفوظ است؛ پس از اتصال همگام‌سازی انجام می‌شود'}
  else if(state.error){status='error';label=messages[state.error]||(state.online?'ارسال تغییرات کامل نشد':'سرور در دسترس نیست');detail=state.report?.pulled?'اطلاعات سرور دریافت شد؛ تغییرات ارسال‌نشده محفوظ‌اند':'اطلاعات محلی محفوظ است؛ برای تلاش دوباره «همگام‌سازی» را بزنید'}
  else if(state.conflicts?.length){status='pending';label='همگام‌سازی نیازمند بررسی';detail=state.conflicts.length.toLocaleString('fa-IR')+' اختلاف با اطلاعات سرور؛ تغییرات محلی محفوظ است'}
  else if(!state.online){status='pending';label='در حال بررسی ارتباط با سرور';}
  else if(state.pending){status='pending';label='تغییرات آمادهٔ ارسال';detail=state.pending.toLocaleString('fa-IR')+' تغییر محلی در صف'}
  else if(state.report?.ok){detail='ارسال '+Number(state.report.sent||0).toLocaleString('fa-IR')+' تغییر · دریافت اطلاعات سرور · '+time(state.report.finishedAt)}
  if(window.__PB_STORE_UI_REVISION__&&pb1829Camera(getOverview()?.shop))detail+=' · رابط '+(String(window.__PB_STORE_UI_REVISION__).match(/r\d+/)?.[0]||window.__PB_STORE_UI_REVISION__);if(refreshPending)detail+=' · نمایش پس از بستن فرم';if(bar.children[0].textContent!==label)bar.children[0].textContent=label;if(bar.children[4].textContent!==detail)bar.children[4].textContent=detail;if(bar.dataset.state!==status)bar.dataset.state=status;const title=label+' — '+detail;if(bar.title!==title)bar.title=title;const disabled=!!(manual||state.syncing),conflictsHidden=!state.conflicts?.length;if(bar.children[1].disabled!==disabled)bar.children[1].disabled=disabled;if(bar.children[2].hidden!==conflictsHidden)bar.children[2].hidden=conflictsHidden;const conflictLabel=(state.conflicts?.length||0).toLocaleString('fa-IR')+' مورد نیازمند بررسی';if(bar.children[2].textContent!==conflictLabel)bar.children[2].textContent=conflictLabel;const loginHidden=state.error!=='login_required';if(bar.children[3].hidden!==loginHidden)bar.children[3].hidden=loginHidden;
 }
 function formOpen(){
  const field=document.activeElement;
  if(!nativeCamera())return /^(INPUT|TEXTAREA|SELECT)$/.test(field?.tagName)||[...document.querySelectorAll('[role="dialog"],[id*="Modal"],[id*="modal"]')].some(el=>el!==panel&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
  if(field?.matches('textarea,input:not([type=button]):not([type=submit]),select,[contenteditable=true]')&&field.closest('form'))return true;
  return [...document.querySelectorAll('dialog[open],[role="dialog"],[aria-modal="true"],.modalBackdrop,.modal-backdrop')].some(el=>el!==panel&&!el.hidden&&!el.closest('[hidden],.hidden,[aria-hidden="true"]')&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
 }

 // The same native executable serves both shop types. The snapshot's shop id and
 // business category, not a remembered tab or the previous user's DOM, choose the UI.
 let lastAccountId=null,lastBusinessMode='',lastBusinessUiKey='';
 const frameCategory=category=>['frame','chassis','frame_chassis'].includes(String(category||''));
 const getOverview=()=>typeof data!=='undefined'?data:null;
 function setText(selector,value){const el=document.querySelector(selector);if(el&&el.textContent!==value)el.textContent=value}
 function applyBusinessMode(force=false){
  const snapshot=getOverview(),shop=snapshot?.shop,accountId=String(state?.shopId||'');
  const currentId=String(shop?.id||'');
  if(!state?.signedIn||!accountId||!currentId){
   document.body.classList.remove('pb1830CameraDesktop','pbStoreFrameOwner','pbStoreNoRental','pbStoreNoSale','pbStoreAccountTransition');
   lastBusinessUiKey='';placeSyncControls(false);return;
  }
  if(accountId!==currentId){
   // A new native account is active but the old HTML still contains the last
   // shop's private inventory. Never render that stale account while refreshing.
   document.body.classList.add('pbStoreAccountTransition');
   refreshPending=true;return;
  }
  if(document.body.classList.contains('pbStoreAccountTransition'))document.body.classList.remove('pbStoreAccountTransition');
  const frame=frameCategory(shop.business_category),rental=!frame&&shop.rental_enabled!==false,sale=shop.sale_enabled!==false;
  const uiKey=JSON.stringify([accountId,frame,rental,sale,shop.name,document.querySelector('#app .panel.active')?.id]);
  if(!force&&uiKey===lastBusinessUiKey&&bar.parentElement===(frame||!appRoot?headerHome:statusHome)&&document.body.classList.contains('pb1830CameraDesktop')===!frame&&document.body.classList.contains('pbStoreNoRental')===!rental&&document.body.classList.contains('pbStoreNoSale')===!sale)return;
  lastBusinessUiKey=uiKey;
  document.body.classList.toggle('pbStoreFrameOwner',frame);
  document.body.classList.toggle('pb1830CameraDesktop',!frame);
  placeSyncControls(!frame);paint();
  document.body.classList.toggle('pbStoreNoRental',!rental);
  document.body.classList.toggle('pbStoreNoSale',!sale);
  const label=frame?'فروش و تولید قاب و شاسی':'فروشگاه تجهیزات عکاسی و فیلم‌برداری';
  const name=String(shop.name||'فروشگاه').trim();
  setText('#rentalShopIdentityBar .pb829ShopIdentityName>span',label);
  setText('#pb836TopShopName',label+' · '+name);
  setText('#pb851MobileShopName',(frame?'فروشگاه قاب و شاسی ':'فروشگاه تجهیزات ')+name);
  setText('#rentalDesktopPrimaryNav [data-rental-desktop-tab="sales"]',frame?'قاب و شاسی':'فروش تجهیزات');
  setText('#rentalMobileBottomNav [data-rental-bottom-tab="sales"] span',frame?'قاب و شاسی':'فروش تجهیزات');
  const add=document.querySelector('#rentalDesktopAddItemAction');
  if(add&&frame&&add.textContent!=='＋ افزودن قاب / شاسی'&&add.offsetParent!==null)add.textContent='＋ افزودن قاب / شاسی';
  // In a frame store, a stale /rental/equipment or /rental/bookings route is
  // never a valid destination. Do not let it resurrect a hidden rental panel.
  const active=document.querySelector('#app .panel.active')?.id;
  if(active&&((!rental&&['items','bookings'].includes(active))||(frame&&active==='photographers')||(!sale&&active==='sales'))){
   const fallback=sale?'sales':rental?'items':'settings';
   if(typeof selectRentalTab==='function')selectRentalTab(fallback,{push:false,reloadExtra:false});
  }
  lastAccountId=accountId;lastBusinessMode=frame?'frame':'equipment';
 }
 // R1829: camera-store desktop updates keep the visible list and its viewport stable.
 // Lab and frame/chassis shop refresh behavior is deliberately unchanged.
 const pb1829Camera=shop=>!!shop&&['equipment_rental','equipment_sale','equipment_rental_sale',''].includes(String(shop.business_category||''));
 const scrolledElements=new Set();
 document.addEventListener('scroll',event=>{
  const el=event.target;
  if(el instanceof Element&&appRoot?.contains(el)){if(el.scrollTop||el.scrollLeft)scrolledElements.add(el);else scrolledElements.delete(el)}
 },true);
 function pb1829CaptureScroll(){
  const root=document.getElementById('app'),items=[];
  if(root)for(const el of [root,...scrolledElements]){
   if(!root.contains(el)||(!el.scrollTop&&!el.scrollLeft)){scrolledElements.delete(el);continue;}
   const path=[];let node=el;
   for(;node&&node!==root;node=node.parentElement){
    const parent=node.parentElement;if(!parent)break;
    path.unshift(Array.prototype.indexOf.call(parent.children,node));
   }
   if(node===root)items.push({id:el.id,path,top:el.scrollTop,left:el.scrollLeft});
  }
  return {items,x:window.scrollX,y:window.scrollY,tab:root?.querySelector('.panel.active')?.id||''};
 }
 function pb1829RestoreScroll(saved){
  const root=document.getElementById('app');
  if(!root||root.querySelector('.panel.active')?.id!==saved?.tab)return;
  for(const item of saved.items){
   let el=item.path.reduce((node,index)=>node?.children?.[index],root);
   if(item.id&&el?.id!==item.id)el=document.getElementById(item.id);
   if(!el||!root.contains(el))continue;
   el.scrollTop=item.top;el.scrollLeft=item.left;
  }
  if(window.scrollX!==saved.x||window.scrollY!==saved.y)window.scrollTo(saved.x,saved.y);
 }
 // Compare JSON data by value, not object key insertion order. Arrays retain order.
 function sameSnapshot(a,b){
  if(a===b)return true;
  if(typeof a==='string'&&typeof b==='string'&&a.startsWith('/api/album-asset')&&b.startsWith('/api/album-asset')){
   const identity=window.pbStoreSignedAssetIdentity?.(a);
   return Boolean(identity)&&identity===window.pbStoreSignedAssetIdentity?.(b);
  }
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&sameSnapshot(a[k],b[k]));
 }
 const nativeCamera=()=>pb1829Camera(getOverview()?.shop);
 const contentSnapshot=next=>{const out={...next};for(const k of ['lastSync','lastSyncAt','syncedAt','serverTime','generatedAt','receivedAt','revision'])delete out[k];return out};
 const activeFinance=()=>document.querySelector('#app .panel.active')?.id==='accounting';
 let lastAppliedDataRef=null;
 const previousOverview=next=>lastAppliedOverview&&lastAppliedDataRef===data&&String(lastAppliedOverview.shop?.id)===String(next?.shop?.id)?lastAppliedOverview:data;
 // Background sync must not recreate already-rendered product cards/images when
 // their inputs are unchanged. Keep all other panels and header updates current.
 function renderNativeOverview(next){
  const before=previousOverview(next),kept=new Set();
  const sameShop=String(before?.shop?.id||'')===String(next?.shop?.id||'');
  if(sameShop&&typeof pb842RenderedTabs!=='undefined'&&typeof pb842RenderTabContent==='function'){
   const sameKeys=keys=>keys.every(key=>sameSnapshot(before?.[key],next?.[key]));
   if(pb842RenderedTabs.has('items')&&document.querySelector('#itemsList')?.childElementCount&&sameKeys(['catalog','items','assets']))kept.add('items');
   if(pb842RenderedTabs.has('sales')&&document.querySelector('#saleItemsList')?.childElementCount&&sameKeys(['shop','catalog','saleItems','saleOrders','salesWallet','assets']))kept.add('sales');
   if(pb842RenderedTabs.has('bookings')&&sameKeys(['shop','catalog','bookings','items','assets','photographers','shortages','returnShortages','bookingItems','handoverSerials']))kept.add('bookings');
   if(pb842RenderedTabs.has('photographers')&&sameKeys(['shop','photographers','collaborationRequests','photographerInvites','bookings']))kept.add('photographers');
   if(pb842RenderedTabs.has('subscription')&&sameKeys(['shop','subscription']))kept.add('subscription');
   if(pb842RenderedTabs.has('settings')&&sameKeys(['shop','catalog','items','saleItems']))kept.add('settings');
   if(pb842RenderedTabs.has('accounting')&&sameKeys(['shop','photographers']))kept.add('accounting');
   const active=document.querySelector('#app .panel.active')?.id;
   // Unrelated changes do not require global render(), catalogue selectors,
   // or layout observers. Invalidate affected hidden tabs until next visit.
   if(pb842RenderedTabs.has(active)&&sameKeys(['shop','catalog','subscription','salesWallet'])&&typeof fa==='function'){
    const notificationsChanged=!sameKeys(['bookings','saleOrders','collaborationRequests']);
    data=next;
    for(const tab of [...pb842RenderedTabs])if(!kept.has(tab))pb842RenderedTabs.delete(tab);
    const count=(key,filter)=>(next[key]||[]).filter(filter).length;
    setText('#statItems',fa(count('items',x=>x.active)));
    setText('#statBookings',fa(count('bookings',x=>['pending_approval','reserved','picked_up'].includes(x.status))));
    setText('#statPhotographers',fa(count('photographers',x=>x.active)));
    setText('#statSalesItems',fa(count('saleItems',x=>x.active&&Number(x.stock_total||0)>0)));
    setText('#statSaleOrders',fa(count('saleOrders',x=>['pending','confirmed'].includes(x.status))));
    if(!kept.has(active))pb842RenderTabContent(active);
    if(notificationsChanged&&typeof pb850RenderNotifications==='function')pb850RenderNotifications();
    return;
   }
  }
  data=next;
  if(!kept.size){render();return}
  const original=pb842RenderTabContent;
  pb842RenderTabContent=function(tab,...args){
   if(kept.has(tab)){pb842RenderedTabs.add(tab);return}
   return original.call(this,tab,...args);
  };
  try{render();for(const tab of kept)pb842RenderedTabs.add(tab)}
  finally{pb842RenderTabContent=original}
 }
 async function refreshPage(){
  if(!refreshPending||painting||!state?.signedIn||!document.body.classList.contains('rentalAppReady')||formOpen())return;
  painting=true;refreshPending=false;const requestedFinance=financePending;financePending=false;let applied=false;
  try{
   const r=await fetch('/api/rental/overview');if(!r.ok)return;
   const next=await r.json();
   if(!state?.signedIn||formOpen()){return}
   if(state?.shopId&&String(next?.shop?.id||'')!==String(state.shopId)){document.body.classList.add('pbStoreAccountTransition');return}
   if(typeof data!=='undefined'&&typeof render==='function'){
    const camera=pb1829Camera(next?.shop)&&pb1829Camera(data?.shop);
    // Compare against a detached server snapshot as renderers may enrich the live data object.
    const before=previousOverview(next);
    const changed=!camera||!sameSnapshot(contentSnapshot(before),contentSnapshot(next));
    // Clone only when accepting a new snapshot, before renderers can mutate it.
    const accepted=camera&&(changed||!lastAppliedOverview)?JSON.parse(JSON.stringify(next)):lastAppliedOverview;
    if(changed){
     const scroll=camera?pb1829CaptureScroll():null;
     if(camera){
      const stockChanged=['items','assets','bookings','bookingItems','shortages'].some(k=>!sameSnapshot(before?.[k],next?.[k]));
      renderNativeOverview(next);
      if(stockChanged)window.dispatchEvent(new Event('pb:store-stock-changed'));
     }else{data=next;render()}
     if(scroll){
      pb1829RestoreScroll(scroll);
      requestAnimationFrame(()=>{if(state?.shopId&&String(state.shopId)===String(next?.shop?.id))pb1829RestoreScroll(scroll)});
     }
    }
    if(camera&&!changed)data=next;
    lastAppliedOverview=camera?accepted:null;lastAppliedDataRef=camera?data:null;
    applyBusinessMode(changed);
    if(changed)paintNativeLive();
    if(activeFinance()&&typeof loadAccounting==='function'&&(!camera||requestedFinance||changed)){
     // Financial changes may exist only in the accounting endpoint. Keep its normal
     // fetch on a real revision, but do not rebuild identical accounting markup.
     if(camera&&typeof renderAccounting==='function'&&typeof api==='function'&&typeof accountingData!=='undefined'){
      // Do not call the legacy loadAccounting wrappers for background reads:
      // they independently force the ledger to reload even on identical replies.
      const previousAccounting=accountingData,owner=String(next?.shop?.id||'');
      try{
       const latest=await api('/api/rental/accounting');
       if(activeFinance()&&!formOpen()&&String(getOverview()?.shop?.id||'')===owner&&accountingData===previousAccounting&&!sameSnapshot(contentSnapshot(previousAccounting),contentSnapshot(latest))){
        accountingData=latest;renderAccounting();window.pb2186?.schedule();
       }
      }catch{ /* keep the existing finance view on background errors */ }
     }else await loadAccounting();
    }
   }
   applied=true;
  }catch{}finally{if(!applied){refreshPending=true;financePending=financePending||requestedFinance}painting=false;paint()}
 }
 // Identical live counters must not rewrite header text/notification nodes every poll.
 const livePaint=window.updateRentalLiveUi;let previousLive=null;
 if(typeof livePaint==='function')window.updateRentalLiveUi=function(snapshot){
  if(!nativeCamera())return livePaint.apply(this,arguments);
  const visible={...snapshot};delete visible.version;
  const id=String(getOverview()?.shop?.id||'');
  if(previousLive?.id===id&&sameSnapshot(previousLive.visible,visible)&&!document.getElementById('rentalLiveStrip')?.classList.contains('liveError'))return;
  previousLive={id,visible};return livePaint.apply(this,arguments);
 };
 // The native engine already polls the server and owns new-booking alerts.
 // Its local live endpoint rebuilds the entire overview just to count bookings.
 let nativeLiveStopped=false;
 function paintNativeLive(){
  if(typeof window.updateRentalLiveUi!=='function'||!state?.signedIn||!nativeCamera())return;
  if(!nativeLiveStopped){window.stopRentalLiveWatch?.();nativeLiveStopped=true}
  const rows=getOverview()?.bookings||[];
  window.updateRentalLiveUi({pendingCount:rows.filter(row=>row.status==='pending_approval').length,
   activeCount:rows.filter(row=>['reserved','picked_up'].includes(row.status)).length});
 }
 const startLive=window.startRentalLiveWatch,fetchLive=window.fetchRentalLive;
 if(typeof startLive==='function')window.startRentalLiveWatch=function(...args){
  if(nativeCamera()){paintNativeLive();return}
  nativeLiveStopped=false;
  return startLive.apply(this,args);
 };
 if(typeof fetchLive==='function')window.fetchRentalLive=function(...args){
  if(nativeCamera())return;
  return fetchLive.apply(this,args);
 };
 async function refresh(){if(reading)return;reading=true;try{const r=await fetch('/desktop/status',{cache:'no-store'});if(!r.ok)throw Error();state=await r.json();if(state.signedIn&&state.revision!==lastRevision){if(state.revision>0||lastRevision!==null){refreshPending=true;financePending=true}lastRevision=state.revision}if(state.signedIn&&state.shopId&&lastAccountId&&String(state.shopId)!==lastAccountId){refreshPending=true;document.body.classList.add('pbStoreAccountTransition')}paint();await refreshPage();applyBusinessMode();if(state?.signedIn&&nativeCamera()&&!nativeLiveStopped)paintNativeLive()}catch{if(state&&bar.parentElement===statusHome){state.online=false;paint()}else{bar.hidden=false;bar.dataset.state='error';bar.children[0].textContent='ارتباط با پایگاه محلی قطع شد';bar.children[4].textContent='برنامه را دوباره باز کنید'}}finally{reading=false}}
 async function synchronize(){if(manual)return;manual=true;paint();try{const r=await fetch('/desktop/sync',{method:'POST'});const report=await r.json();if(report.pulled){refreshPending=true;financePending=true}}catch{if(state)state.error=navigator.onLine===false?'internet_offline':'local_connection_failed'}finally{manual=false;await refresh();await refreshPage();paint()}}
 async function logout(){if(logoutBusy)return;logoutBusy=true;try{const r=await fetch('/api/auth/logout',{method:'POST'});const out=await r.json();if(!r.ok)throw Error(out.message||'خروج انجام نشد؛ دوباره تلاش کنید.');panel.hidden=true;refreshPending=false;financePending=false;nativeLiveStopped=false;lastAppliedOverview=null;lastAppliedDataRef=null;lastRevision=null;lastAccountId=null;lastBusinessMode='';lastBusinessUiKey='';bar.hidden=true;document.body.classList.remove('pb1830CameraDesktop','pbStoreFrameOwner','pbStoreNoRental','pbStoreNoSale','pbStoreAccountTransition');history.replaceState({},'','/equipment-rental/portal');if(typeof showLogin==='function')showLogin();document.querySelector('#rentalHeaderFilterHost')?.style.setProperty('display','none','important');if(typeof data!=='undefined')data=null;if(typeof accountingData!=='undefined')accountingData=null;if(typeof smsData!=='undefined')smsData=null;document.querySelector('#loginForm input[type="password"]')?.setAttribute('value','');const password=document.querySelector('#loginForm input[type="password"]');if(password)password.value='';if(typeof message==='function')message('#loginMsg',out.pendingSaved?'از حساب خارج شدید. '+out.pendingSaved.toLocaleString('fa-IR')+' عملیات ارسال‌نشده محفوظ است؛ برای ارسال با همین حساب وارد شوید.':'از حساب خارج شدید.',true);state=null;location.reload();}catch(e){window.storeNotice?.(e.message,'خروج از حساب')}finally{logoutBusy=false}}
 window.rentalLogout=logout;document.addEventListener('click',e=>{if(e.target.closest?.('#logout,#rentalMobileLogout')){e.preventDefault();e.stopImmediatePropagation();void logout()}},true);
 bar.children[1].onclick=synchronize;bar.children[3].onclick=()=>{window.showLogin?.();bar.hidden=true};
bar.children[2].onclick=()=>{panel.replaceChildren();const close=document.createElement('button');close.textContent='بستن';close.onclick=()=>panel.hidden=true;panel.append(close);for(const x of state.conflicts){const h=document.createElement('h3');h.textContent='عملیات محلی نیازمند بررسی است';const text=document.createElement('p');text.textContent='اطلاعات محلی حفظ شده است. علت: '+({record_changed_on_server:'این رکورد روی سرور یا موبایل تغییر کرده است.',booking_price_changed:'مبلغ آفیش با قیمت فعلی سرور یکسان نیست.',invalid_rental_transition:'وضعیت آفیش روی سرور تغییر کرده است.'}[x.error.error]||x.error.error);const pre=document.createElement('pre');pre.textContent=JSON.stringify(x.operation,null,2);const save=document.createElement('button');save.textContent='دانلود نسخه عملیات';save.onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(x,null,2)],{type:'application/json'}));a.href=url;a.download='PhotoBridge-conflict-'+x.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};const discard=document.createElement('button');discard.textContent='پذیرش اطلاعات سرور';discard.onclick=async()=>{if(!await window.pb920Confirm('این عملیات و تغییرات محلی وابسته به آن کنار گذاشته شوند و اطلاعات سرور پذیرفته شود؟ نسخهٔ عملیات در تاریخچهٔ محلی باقی می‌ماند.'))return;const r=await fetch('/desktop/discard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.id,cascade:true})});if(r.ok){panel.hidden=true;location.reload()}else window.storeNotice?.('عملیات وابسته دارد؛ ابتدا آن‌ها را بررسی کن.','همگام‌سازی')};const retry=document.createElement('button');retry.textContent=x.error.error==='booking_price_changed'?'پذیرش مبلغ سرور: '+x.error.serverTotal+' تومان':'اعمال تغییر محلی روی نسخه سرور';retry.hidden=!['booking_price_changed','record_changed_on_server'].includes(x.error.error);retry.onclick=async()=>{if(!await window.pb920Confirm(retry.textContent+'؟ این تصمیم ثبت خواهد شد.'))return;const r=await fetch('/desktop/resolve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.id})});if(r.ok){panel.hidden=true;location.reload()}};panel.append(h,text,pre,save,retry,discard)}panel.hidden=false}; const manualScript=document.createElement('script');manualScript.src='/frame-orders-ui.js';manualScript.async=true;document.body.appendChild(manualScript);
 window.addEventListener('online',()=>void synchronize());window.addEventListener('offline',()=>{if(state){state.error='internet_offline';paint()}});document.addEventListener('focusout',()=>setTimeout(()=>void refreshPage(),0));refresh();setInterval(refresh,1500);
})();
