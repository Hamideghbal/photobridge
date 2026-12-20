(()=>{
 'use strict';
 const w=window,d=document;
 if(w!==w.top||w.__pb2357AppActivity)return;
 w.__pb2357AppActivity=true;
 const ua=navigator.userAgent||'';
 const android=/\bAndroid\b/i.test(ua);
 const windows=/\bWindows\b/i.test(ua)||/\bPhotoBridgePhotographerDesktop\//i.test(ua);
 const photoRoute=()=>/^\/photographer(?:\/|$)/.test(location.pathname);
 const adminRoute=()=>/^\/admin(?:\/|$)/.test(location.pathname);
 const nativePlatform=()=>{
  if(windows&&/\bPhotoBridgePhotographerDesktop\/[\d.]+(?:\s|$)/i.test(ua))return 'windows';
  if(android&&(w.PBAndroidTransfer||w.PBAndroidPolicyUi||w.pbAndroidOfflineShell))return 'android';
  return '';
 };
 const impersonating=()=>{try{return !!(sessionStorage.lablink_test_session||sessionStorage.photobridge_admin_impersonation)}catch{return false}};
 const send=(platform,event)=>fetch('/api/customer/app-activity',{
  method:'POST',credentials:'same-origin',cache:'no-store',keepalive:true,
  headers:{'content-type':'application/json','x-photobridge-portal':'photographer'},
  body:JSON.stringify({platform,event,nativeBridge:event==='used'&&platform==='android'})
 });
 let lastOk=-Infinity,lastAttempt=-Infinity,sending=false,epoch=0;
 async function observeUsage(){
  const platform=nativePlatform(),now=Date.now();
  if(!photoRoute()||!platform||impersonating()||d.hidden||navigator.onLine===false||sending||now-lastOk<15*60000||now-lastAttempt<30000)return;
  sending=true;lastAttempt=now;const generation=epoch;
  try {const response=await send(platform,'used');if(response.ok&&epoch===generation)lastOk=Date.now();}
  catch{}finally{sending=false;if(epoch!==generation)setTimeout(observeUsage,100);}
 }
 // Window capture runs before the existing Bazaar document capture listener.
 // Never delay navigation or treat clicking an installer as successful installation.
 const androidControls='.pbR1726InstallAction,.mobileHeaderInstall,.pb710InstallButton,.pbMobileInstallHomeAction,.pbMobileInstallMenuButton,#storeInstallBtn';
 function observeDownload(e){
  if(!photoRoute()||nativePlatform()||impersonating()||!e.isTrusted)return;
  const target=e.target;
  const href=target?.closest?.('a[href]')?.href;
  let url;try{if(href)url=new URL(href,location.href)}catch{}
  let platform='';
  if(windows&&url?.origin===location.origin&&/^\/api\/public\/photographer-(?:desktop-release|legacy-(?:ia32|x64))\/download$/.test(url.pathname))platform='windows';
  if(android&&(url?.hostname==='cafebazaar.ir'&&url.pathname==='/app/ir.photobridge.preview'||target?.closest?.(androidControls)))platform='android';
  if(platform)void send(platform,'download_requested').catch(()=>{});
 }
 w.addEventListener('click',observeDownload,true);
 for(const event of ['pageshow','popstate','focus','online'])w.addEventListener(event,observeUsage);
 d.addEventListener('visibilitychange',observeUsage);
 let identity;
 w.addEventListener('photobridge-auth-session-changed',event=>{
  const next=event.detail?.userId||event.detail?.id||event.detail?.mobile||'';
  if(next!==identity){identity=next;epoch++;lastOk=-Infinity;lastAttempt=-Infinity}
  setTimeout(observeUsage,100);
 });
 setInterval(observeUsage,30000);
 observeUsage();

 // Independent report in the existing admin Photographer tab. All rows are
 // bound by server user id, never by position in a separately sorted React table.
 const make=(tag,text,cls)=>{const el=d.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
 function stateOf(item){return item?.last_used_at?'used':item?.download_requested_at?'requested':'unknown'}
 const labels={used:'استفاده ثبت شده',requested:'درخواست دانلود',unknown:'ثبت نشده'};
 const fmt=new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Tehran'});
 function time(value){if(!value)return '—';try{return fmt.format(new Date(value))}catch{return '—'}}
 let panel=null,data=[],loading=false,loaded=false,requestGeneration=0,paintTimer=0,offset=0;
 let filters,search,tableBody,progress,summary,pager,openButton,content,refresh;
 const limit=50;
 function statusCell(activity,platform){
  const td=make('td'),state=stateOf(activity);
  td.append(make('span',labels[state],'pb2357Badge '+state));
  if(activity?.last_used_at){
   td.append(make('small','اولین استفاده: '+time(activity.first_used_at)));
   td.append(make('small','آخرین استفاده: '+time(activity.last_used_at)));
   if(activity.last_version)td.append(make('small','نسخه: '+activity.last_version));
   else if(platform==='android')td.append(make('small','نسخه: ثبت نشده'));
  }
  if(activity?.download_requested_at)td.append(make('small','لینک دانلود: '+time(activity.download_requested_at)));
  return td;
 }
 function counts(rows,platform){
  return rows.reduce((acc,row)=>{acc[stateOf(row[platform])]++;return acc},{used:0,requested:0,unknown:0});
 }
 function normalize(value){return String(value??'').toLowerCase().replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/ي/g,'ی').replace(/ك/g,'ک').trim()}
 function paint(){
  if(!panel||!loaded)return;
  const term=normalize(search.value);
  const rows=data.filter(row=>(!term||normalize(row.name).includes(term)||normalize(row.mobile).includes(term))&&
   ['android','windows'].every(p=>!filters[p].value||filters[p].value===stateOf(row[p])));
  offset=Math.min(offset,Math.max(0,Math.floor((rows.length-1)/limit)*limit));
  tableBody.replaceChildren();
  for(const row of rows.slice(offset,offset+limit)){
   const tr=make('tr'),identity=make('td');
   identity.append(make('strong',row.name||'بدون نام'),make('small',row.mobile||'—'));
   if(!row.active)identity.append(make('small','حساب غیرفعال'));
   tr.append(identity,statusCell(row.android,'android'),statusCell(row.windows,'windows'));tableBody.append(tr);
  }
  if(!rows.length){const tr=make('tr'),td=make('td','موردی پیدا نشد.');td.colSpan=3;tr.append(td);tableBody.append(tr)}
  const ac=counts(data,'android'),wc=counts(data,'windows');
  const percent=n=>data.length?Math.round(n*100/data.length):0;
  summary.replaceChildren(
   make('span','کل عکاسان: '+data.length.toLocaleString('fa-IR')),
   make('span','اندروید: '+ac.used.toLocaleString('fa-IR')+' نفر ('+percent(ac.used).toLocaleString('fa-IR')+'٪)'),
   make('span','ویندوز: '+wc.used.toLocaleString('fa-IR')+' نفر ('+percent(wc.used).toLocaleString('fa-IR')+'٪)'));
  progress.textContent='نمایش '+(rows.length?offset+1:0).toLocaleString('fa-IR')+' تا '+Math.min(rows.length,offset+limit).toLocaleString('fa-IR')+' از '+rows.length.toLocaleString('fa-IR');
  pager[0].disabled=offset===0;pager[1].disabled=offset+limit>=rows.length;
 }
 async function load(){
  if(loading||!panel?.isConnected)return;
  loading=true;refresh.disabled=true;const generation=++requestGeneration;
  progress.textContent='در حال دریافت اطلاعات…';
  try{
   const r=await fetch('/api/admin/photographer-app-activity',{credentials:'same-origin',cache:'no-store',headers:{'x-photobridge-portal':'admin'}});
   if(!r.ok)throw Error('load');
   const j=await r.json();if(!Array.isArray(j.photographers))throw Error('invalid');
   if(generation!==requestGeneration||!panel?.isConnected)return;
   data=j.photographers;loaded=true;paint();
  }catch{if(generation===requestGeneration&&panel?.isConnected){loaded=false;data=[];tableBody.replaceChildren();summary.replaceChildren();progress.textContent='دریافت وضعیت اپلیکیشن‌ها انجام نشد. دوباره تلاش کنید.'}}
  finally{if(generation===requestGeneration&&panel){loading=false;refresh.disabled=false}}
 }
 function control(label,platform){
  const wrapper=make('label',label),select=make('select');
  for(const [value,name] of [['','همه'],...Object.entries(labels)]){const option=make('option',name);option.value=value;select.append(option)}
  select.addEventListener('change',()=>{offset=0;paint()});
  filters[platform]=select;wrapper.append(select);return wrapper;
 }
 function mount(host){
  panel=make('section',null,'pb2357Panel');panel.dir='rtl';panel.id='pb2357AdminAppActivity';
  const heading=make('div',null,'pb2357Header');
  openButton=make('button','وضعیت اپلیکیشن‌ها','pb2357Open');openButton.type='button';openButton.setAttribute('aria-expanded','false');
  heading.append(openButton,make('span','اندروید و ویندوز عکاسان','pb2357Hint'));
  content=make('div',null,'pb2357Content');content.hidden=true;content.id='pb2357ActivityContent';openButton.setAttribute('aria-controls',content.id);
  openButton.addEventListener('click',()=>{content.hidden=!content.hidden;openButton.setAttribute('aria-expanded',String(!content.hidden));if(!content.hidden)void load()});
  summary=make('div',null,'pb2357Summary');
  const toolbar=make('div',null,'pb2357Toolbar');filters={};
  const searchLabel=make('label','جست‌وجو');search=make('input');search.type='search';search.placeholder='نام یا شماره موبایل';search.addEventListener('input',()=>{offset=0;paint()});searchLabel.append(search);
  refresh=make('button','به‌روزرسانی');refresh.type='button';refresh.addEventListener('click',()=>void load());
  toolbar.append(searchLabel,control('اندروید','android'),control('ویندوز','windows'),refresh);
  const scroll=make('div',null,'pb2357Scroll'),table=make('table'),thead=make('thead'),hr=make('tr');
  for(const title of ['عکاسی','اندروید','ویندوز']){const th=make('th',title);th.scope='col';hr.append(th)}
  thead.append(hr);tableBody=make('tbody');table.append(thead,tableBody);scroll.append(table);
  const foot=make('div',null,'pb2357Footer');progress=make('span');progress.setAttribute('role','status');pager=[make('button','قبلی'),make('button','بعدی')];
  pager.forEach((button,i)=>{button.type='button';button.disabled=true;button.addEventListener('click',()=>{offset=Math.max(0,offset+(i?limit:-limit));paint()})});
  foot.append(progress,...pager);
  content.append(summary,make('p','«ثبت نشده» به معنی نصب نشدن نیست. درخواست دانلود نشان‌دهنده کلیک روی لینک است و استفاده ثبت‌شده یعنی اپلیکیشن به حساب کاربر متصل شده است. اطلاعات از زمان فعال شدن این قابلیت جمع‌آوری می‌شود.','pb2357Hint'),toolbar,scroll,foot);
  panel.append(heading,content);host.before(panel);
 }
 function unmount(){
  if(!panel)return;
  ++requestGeneration;panel.remove();panel=null;data=[];loaded=false;loading=false;offset=0;
 }
 function sync(){
  paintTimer=0;
  const host=adminRoute()?d.querySelector('.adminPhotographersTable'):null;
  if(!host){unmount();return}
  if(panel?.isConnected&&panel.nextElementSibling===host)return;
  unmount();mount(host);
 }
 function schedule(){if(!paintTimer)paintTimer=setTimeout(sync,80)}
 let adminObserver=null;
 function adminLifecycle(){
  if(!adminRoute()){if(adminObserver){adminObserver.disconnect();adminObserver=null;unmount()}return}
  if(!adminObserver&&d.body){
   adminObserver=new MutationObserver(schedule);adminObserver.observe(d.body,{childList:true,subtree:true});schedule();
  }
 }
 for(const e of ['popstate','pageshow'])w.addEventListener(e,adminLifecycle);
 w.addEventListener('photobridge-auth-session-changed',()=>{if(adminRoute()){unmount();schedule()}});
 // Covers a route entered through SPA pushState. Only observe DOM inside admin.
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',adminLifecycle,{once:true});else adminLifecycle();
 setInterval(adminLifecycle,3000);
})();
