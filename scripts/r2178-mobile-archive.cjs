'use strict';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2178 anchor '+a);return s.replace(a,()=>b)}
function section(s,a,b,fn){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('R2178 section '+a);return s.slice(0,i)+fn(s.slice(i,j))+s.slice(j)}
function patchServer(s,server){if(s.includes('/* PB2178 remote archive */'))return s;return once(s,'const labArchiveRecover =',server+'\n        /* PB2178 remote archive */\n        const labArchiveRecover =')}
function patchUi(s,client){
 if(s.includes('/* PB2178 mobile archive */'))return s;
 s=section(s,'function Nj(','function _j(',p=>{
  p=once(p,'E.flatMap(ae=>ae.items);','if(pb2178Phone()){for(const group of E){group.items=group.items.filter(([key])=>!pb2178TariffSection(key));if(group.key==="finance"){group.label="مالی";group.hint="اعتبار و پرداخت"}}}E.flatMap(ae=>ae.items);');
  p=once(p,'const ae=dy();return','const ae=dy();if(pb2178Phone()&&pb2178TariffSection(ae))return "payment";return');
  return p;
 });
 s=section(s,'function Qj(','function Zj(',p=>{
  // R1436 has already separated the customer QR page from the tariff page.
  p=once(p,'pricingOnly&&e.jsxs("section",{className:"card panel pricingSettingsCard labPrintPricingCard walkinPricingCard"','pricingOnly&&!pb2178Phone()&&e.jsxs("section",{className:"card panel pricingSettingsCard labPrintPricingCard walkinPricingCard"');
  p=once(p,'if(pb1777Catalog.pb2173Status||pb2167Papers.status!=="ready")return','if(pricingOnly&&!pb2178Phone()&&(pb1777Catalog.pb2173Status||pb2167Papers.status!=="ready"))return');
  return p;
 });
 s=section(s,'function hb(','function ',p=>{
  p=once(p,'const result=await pb1451RecoverOrder(detail,K,y.trim(),value=>S(value));','if(pb2178Phone()){await pb2178Queue(detail,K,y.trim(),"reprint");await pb1452ArchiveNotice("درخواست روی سرور ثبت شد. سیستم اصلی پس از اتصال، فایل‌ها را در مسیر ثبت‌شده آماده می‌کند. وضعیت را در آرشیو ببینید.",{title:"درخواست چاپ مجدد",tone:"success"});return;}const result=await pb1451RecoverOrder(detail,K,y.trim(),value=>S(value));');
  p=once(p,'else await pb1451RecoveryError(error);','else if(error?.data?.error==="remote_archive_primary_required")await pb1452ArchiveNotice("ابتدا سیستم اصلی و مسیر ذخیره‌سازی را در برنامه ویندوز فعال کنید.",{title:"سیستم اصلی در دسترس نیست",tone:"warning"});else await pb1451RecoveryError(error);');
  p=once(p,'e.jsxs("div",{className:"archiveLayout",children:[','t==="lab"&&e.jsx(PB2178ArchiveJobs,{}),e.jsxs("div",{className:"archiveLayout",children:[');
  return p;
 });
 s=once(s,"e.jsx('button',{type:'button',disabled:busy,onClick:refresh,children:'بازخوانی آرشیو'})","e.jsx('button',{type:'button',className:'pbActionButton secondary pb2178ArchiveRefresh',disabled:busy,onClick:refresh,children:busy?'در حال بازخوانی…':'بازخوانی آرشیو'})");
 s=section(s,'function pb2153MountArchivePhotos(','function PB2153InlineArchive(',p=>{
  p=once(p,'const sync=()=>{','let pb2178RestoreButton=null;const sync=()=>{if(pb2178RestoreButton)pb2178RestoreButton.disabled=busy||!selected.size||!catalog;');
  p=once(p,'foot.append(confirm,invoice);', 'foot.append(confirm,invoice);if(pb2178Phone()){const restore=button("بازخوانی فایل‌های انتخابی روی سیستم اصلی","pb2178Restore",async()=>{if(closed||busy||!selected.size)return;busy=true;sync();try{await pb2178Queue({...detail,pb2091Selection:[...selected.values()]},false,null,"restore");status.textContent="درخواست بازخوانی در صف سیستم اصلی ثبت شد."}catch(error){status.textContent=error?.data?.error==="remote_archive_primary_required"?"ابتدا سیستم اصلی و مسیر ذخیره را در ویندوز فعال کنید.":"ثبت درخواست تأیید نشد؛ اتصال را بررسی کنید."}finally{busy=false;sync()}});pb2178RestoreButton=restore;restore.disabled=busy||!selected.size||!catalog;foot.append(restore)}');
  p=once(p,"if(ai()){","if(!pb2178Phone()&&ai()){");
  p=once(p,"else void pb1451OpenArchiveFile(detail,file).catch(()=>pb1452ArchiveNotice('نسخه کامل عکس در دسترس نیست.'))","else if(pb2178Phone()){const src=img.getAttribute('src');if(src){const preview=document.createElement('dialog');preview.className='pb1452ArchiveDialog';const photo=document.createElement('img');photo.src=src;photo.style.maxWidth='100%';const close=button('بستن','',()=>{preview.close();preview.remove()});preview.append(photo,close);document.body.append(preview);preview.showModal();preview.addEventListener('close',()=>preview.remove(),{once:true})}}else void pb1451OpenArchiveFile(detail,file).catch(()=>pb1452ArchiveNotice('نسخه کامل عکس در دسترس نیست.'))");
  return p;
 });
 return s+'\n'+client+'\n/* PB2178 mobile archive */\n';
}
module.exports={patchServer,patchUi};
