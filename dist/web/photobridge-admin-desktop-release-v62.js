/* PhotoBridge R62 — platform-admin uploader for the Store Windows installer.
   Uses the same Object Storage upload model as training videos, so web deploys stay lean. */
(()=>{
  'use strict';
  if(!location.pathname.startsWith('/admin')) return;
  const VERSION='R2192';
  let selectedExe=null, selectedJson=null, selectedManifest=null, uploading=false;
  const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const exeVersion=name=>/^PhotoBridge-Store(?:-R\d+)?-Setup-(\d{1,5}\.\d{1,5}\.\d{1,5})-x64\.exe$/i.exec(name||'')?.[1]||'';
  const samePair=(m,f)=>!!m&&!!f&&m.protocol===1&&m.channel==='store'&&m.version===exeVersion(f.name)&&m.size===f.size&&/^[a-f0-9]{64}$/.test(m.sha256||'')&&typeof m.signature==='string';
  let rendering=false, queued=false;
  const $=(q,r=document)=>r.querySelector(q);
  const token=()=>{try{return sessionStorage.getItem('lablink_test_session')||''}catch{return ''}};
  const headers=(json=true)=>{const t=token();return {...(json?{'content-type':'application/json'}:{}), 'x-photobridge-portal':'admin', ...(t?{authorization:`Bearer ${t}`}:{})}};
  async function api(path,opts={}){
    const r=await fetch(path,{credentials:'include',cache:'no-store',...opts,headers:{...headers(opts.body!==undefined),...(opts.headers||{})}});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){const e=new Error(d.error||'request_failed');e.data=d;e.status=r.status;throw e}
    return d;
  }
  function uploadFile(url,file,onProgress){
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();xhr.open('PUT',url);xhr.withCredentials=url.startsWith('/');
      if(url.startsWith('/')){const t=token();if(t)xhr.setRequestHeader('authorization',`Bearer ${t}`)}
      if(file.type)xhr.setRequestHeader('content-type',file.type);
      xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress?.(Math.max(1,Math.min(100,Math.round(e.loaded/e.total*100))))};
      xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(new Error('upload_failed'));
      xhr.onerror=()=>reject(new Error('upload_failed'));xhr.send(file);
    });
  }
  const fa=n=>Number(n||0).toLocaleString('fa-IR');
  const bytes=n=>{n=Number(n||0);if(!n)return '—';if(n<1024*1024)return `${fa(Math.round(n/1024))} کیلوبایت`;return `${Number(n/1024/1024).toLocaleString('fa-IR',{maximumFractionDigits:1})} مگابایت`};
  const date=v=>{if(!v)return '—';try{return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tehran'}).format(new Date(v))}catch{return '—'}};
  function installStyle(){
    if($('#pbR62DesktopStyle'))return;
    const s=document.createElement('style');s.id='pbR62DesktopStyle';s.textContent=`
      .pbR62DesktopRelease{direction:rtl;margin:18px 0 4px;padding:18px;border:1px solid #e5e7eb;border-radius:18px;background:#fff;box-shadow:0 7px 24px rgba(15,23,42,.055);font-family:inherit}
      .pbR62DesktopHead{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;margin-bottom:14px}.pbR62DesktopHead h3{margin:2px 0 5px;font-size:16px;color:#111827}.pbR62DesktopHead p{margin:0;color:#667085;font-size:11px;line-height:1.9}.pbR62DesktopBadge{white-space:nowrap;border:1px solid #dbeafe;background:#eff6ff;color:#1d4ed8;border-radius:999px;padding:6px 10px;font-size:10px;font-weight:800}
      .pbR62DesktopCurrent{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:13px}.pbR62DesktopStat{border:1px solid #edf0f4;background:#f8fafc;border-radius:12px;padding:9px 10px;min-width:0}.pbR62DesktopStat small{display:block;color:#98a2b3;font-size:9px;margin-bottom:4px}.pbR62DesktopStat b{display:block;color:#1f2937;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pbR62DesktopUpload{display:grid;grid-template-columns:minmax(160px,1fr) minmax(160px,1fr) 105px auto;gap:9px;align-items:end}.pbR62DesktopField{display:flex;flex-direction:column;gap:5px}.pbR62DesktopField>span{font-size:9px;color:#667085;font-weight:700}.pbR62DesktopFile{height:38px;border:1px solid #d0d5dd;border-radius:10px;padding:7px 9px;background:#fff;font:inherit;font-size:10px;max-width:100%}.pbR62DesktopVersion{height:38px;border:1px solid #d0d5dd;border-radius:10px;padding:0 10px;font:inherit;font-size:11px;direction:ltr;text-align:center;background:#fff}.pbR62DesktopButton{height:38px;border:0;border-radius:10px;padding:0 16px;background:#2563eb;color:#fff;font:inherit;font-size:10px;font-weight:800;cursor:pointer;white-space:nowrap}.pbR62DesktopButton:disabled{opacity:.48;cursor:not-allowed}
      .pbR62DesktopProgress{display:none;height:8px;background:#edf2f7;border-radius:99px;overflow:hidden;margin-top:12px;position:relative}.pbR62DesktopProgress.active{display:block}.pbR62DesktopProgress i{display:block;height:100%;width:0;background:#2563eb;border-radius:inherit;transition:width .12s linear}.pbR62DesktopProgress span{position:absolute;inset:0;display:grid;place-items:center;font-size:7px;color:#111827;font-weight:800}
      .pbR62DesktopMessage{margin-top:10px;padding:9px 11px;border-radius:10px;background:#f8fafc;color:#475467;font-size:10px;line-height:1.8}.pbR62DesktopMessage.ok{background:#ecfdf3;color:#067647}.pbR62DesktopMessage.err{background:#fef3f2;color:#b42318}.pbR62DesktopWarn{margin-top:10px;padding:10px 12px;border:1px solid #fedf89;background:#fffaeb;color:#93370d;border-radius:10px;font-size:10px;line-height:1.8}
      @media(max-width:760px){.pbR62DesktopRelease{padding:14px}.pbR62DesktopHead{display:block}.pbR62DesktopBadge{display:inline-block;margin-top:8px}.pbR62DesktopCurrent{grid-template-columns:1fr 1fr}.pbR62DesktopUpload{grid-template-columns:1fr}.pbR62DesktopButton{width:100%}}
    `;document.head.append(s);
  }
  function shell(panel){
    let box=$('.pbR62DesktopRelease',panel);if(box)return box;
    installStyle();box=document.createElement('section');box.className='pbR62DesktopRelease';box.dataset.version=VERSION;
    const anchor=$('.pb567WorkflowGuideManager',panel)||$('.adminGuideHead',panel);
    anchor?.insertAdjacentElement('afterend',box);if(!box.isConnected)panel.append(box);return box;
  }
  async function render(force=false){
    if(rendering||uploading)return;const panel=$('.adminGuidePanel');if(!panel)return;if(!$('.adminGuideHead',panel))return;
    const box=shell(panel);if(!force&&box.dataset.rendered==='1')return;rendering=true;box.dataset.rendered='1';box.innerHTML='<div class="pbR62DesktopMessage">در حال دریافت نسخه برنامه ویندوز…</div>';
    try{
      const d=await api('/api/admin/store-desktop-release'),r=d.release||null;
      box.innerHTML=`
        <div class="pbR62DesktopHead"><div><h3>برنامه ویندوز فروشگاه تجهیزات</h3><p>نسخه نصب‌شونده را از همین‌جا بارگذاری یا جایگزین کن. بعد از آپلود، دکمه «نصب برنامه» در فروشگاه خودکار از همین فایل استفاده می‌کند و دیگر لازم نیست Installer داخل ZIP دیپلوی سایت باشد.</p></div><span class="pbR62DesktopBadge">مدیریت Installer</span></div>
        <div class="pbR62DesktopCurrent">
          <div class="pbR62DesktopStat"><small>نسخه فعال</small><b dir="ltr">${escapeHtml(r?.version||'ثبت نشده')}</b></div>
          <div class="pbR62DesktopStat"><small>فایل</small><b title="${escapeHtml(r?.name||'')}">${escapeHtml(r?.name||'—')}</b></div>
          <div class="pbR62DesktopStat"><small>حجم</small><b>${bytes(r?.bytes)}</b></div>
          <div class="pbR62DesktopStat"><small>آخرین بارگذاری</small><b>${date(r?.uploadedAt)}</b></div>
        </div>
        <div class="pbR62DesktopUpload">
          <label class="pbR62DesktopField"><span>فایل نصب ویندوز (.exe)</span><input class="pbR62DesktopFile" data-file type="file" accept=".exe,application/x-msdownload,application/vnd.microsoft.portable-executable,application/octet-stream"></label>
          <label class="pbR62DesktopField"><span>فایل امضای فروشگاه (.json)</span><input class="pbR62DesktopFile" data-manifest type="file" accept=".json,application/json"></label>
          <label class="pbR62DesktopField"><span>نسخه فایل جدید</span><input class="pbR62DesktopVersion" data-version value="" placeholder="—" readonly></label>
          <button class="pbR62DesktopButton" data-upload type="button" ${d.storageAvailable?'':'disabled'}>${r?'جایگزینی برنامه':'بارگذاری برنامه'}</button>
        </div>
        <div class="pbR62DesktopProgress"><i></i><span></span></div>
        <div class="pbR62DesktopMessage" data-status>آماده بارگذاری برنامه.</div>
        <div class="pbR62DesktopMessage" data-selected></div><div class="pbR62DesktopMessage">فقط EXE فروشگاه و JSON امضاشده همان نسخه را انتخاب کن. نسخه فعال قبلی جدا نمایش داده می‌شود. انتشار فعلاً برای دانلود و نصب دستی است؛ آپدیت خودکار تا تأیید سازگاری فعال نمی‌شود.</div>
        ${d.storageAvailable?'':'<div class="pbR62DesktopWarn">Object Storage فعال نیست. برای بارگذاری Installer، همان فضای ذخیره‌سازی که ویدیوهای آموزشی استفاده می‌کنند باید فعال باشد.</div>'}`;
      const fileInput=$('[data-file]',box),jsonInput=$('[data-manifest]',box),verInput=$('[data-version]',box),btn=$('[data-upload]',box),prog=$('.pbR62DesktopProgress',box),bar=$('i',prog),pct=$('span',prog),msg=$('[data-status]',box);
      function showSelection(){verInput.value=selectedExe?exeVersion(selectedExe.name):(selectedManifest?.version||'');$('[data-selected]',box).textContent='EXE: '+(selectedExe?.name||'انتخاب نشده')+' | JSON: '+(selectedJson?.name||'انتخاب نشده');btn.disabled=!d.storageAvailable||!samePair(selectedManifest,selectedExe)||uploading;}
      showSelection();
      fileInput.addEventListener('change',()=>{const f=fileInput.files?.[0];if(!f)return;selectedExe=exeVersion(f.name)?f:null;showSelection();setMessage(box,!selectedExe?'فقط EXE نام‌گذاری‌شده فروشگاه تجهیزات را انتخاب کنید.':selectedManifest&&!samePair(selectedManifest,selectedExe)?'نسخه یا حجم JSON با EXE مطابقت ندارد.':'فایل EXE انتخاب شد.','');});
      jsonInput.addEventListener('change',async()=>{const f=jsonInput.files?.[0];if(!f)return;selectedJson=f;selectedManifest=null;showSelection();try{if(!/\.json$/i.test(f.name)||f.size>16384)throw Error();const m=JSON.parse(await f.text());if(selectedJson!==f)return;if(m.protocol!==1||m.channel!=='store'||!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(m.version)||!Number.isSafeInteger(m.size)||m.size<=0||!/^[a-f0-9]{64}$/.test(m.sha256||'')||typeof m.signature!=='string')throw Error();selectedManifest=m;showSelection();setMessage(box,selectedExe&&!samePair(m,selectedExe)?'نسخه یا حجم JSON با EXE مطابقت ندارد.':'فایل JSON فروشگاه انتخاب شد.','');}catch{if(selectedJson!==f)return;selectedJson=null;selectedManifest=null;showSelection();setMessage(box,'JSON امضاشده فروشگاه معتبر نیست. فایل لابراتوار یا گزارش ساخت را انتخاب نکنید.','err');}});
      btn?.addEventListener('click',async()=>{
        const file=selectedExe,updateManifest=selectedManifest,version=exeVersion(file?.name);if(uploading)return;if(!samePair(updateManifest,file))return setMessage(box,'ابتدا EXE و JSON امضاشده همان نسخه فروشگاه را انتخاب کن.','err');
        if(!file)return setMessage(box,'اول فایل EXE برنامه را انتخاب کن.','err');
        if(!/\.exe$/i.test(file.name))return setMessage(box,'فایل برنامه باید با پسوند EXE باشد.','err');
        if(!/^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][A-Za-z0-9._-]+)?$/.test(version))return setMessage(box,'شماره نسخه را مثل 1.0.0 وارد کن.','err');
        uploading=true;btn.disabled=true;fileInput.disabled=true;jsonInput.disabled=true;verInput.disabled=true;prog.classList.add('active');bar.style.width='0%';pct.textContent='۰٪';setMessage(box,'در حال آماده‌سازی آپلود…','');
        try{
          const start=await api('/api/admin/store-desktop-release/upload',{method:'POST',body:JSON.stringify({name:file.name,version,contentType:file.type||'application/octet-stream',bytes:file.size})});
          await uploadFile(start.uploadUrl,file,n=>{bar.style.width=`${n}%`;pct.textContent=`${fa(n)}٪`;setMessage(box,`در حال آپلود برنامه · ${fa(n)}٪`,'')});
          await api('/api/admin/store-desktop-release/upload/complete',{method:'POST',body:JSON.stringify({uploadId:start.uploadId,updateManifest})});
          selectedExe=selectedJson=selectedManifest=null;setMessage(box,'فایل نصب و امضای فروشگاه تأیید شدند و دانلود دستی سایت فعال شد.','ok');setTimeout(()=>render(true),650);
        }catch(e){const c=e?.data?.error;setMessage(box,c==='upload_not_configured'?'فضای Object Storage برای آپلود برنامه فعال نیست.':c==='installer_type_not_allowed'?'فقط فایل EXE برنامه ویندوز قابل بارگذاری است.':c==='file_too_large'?'حجم فایل بیشتر از حد مجاز است.':c==='invalid_version'?'شماره نسخه معتبر نیست.':c==='invalid_store_update_manifest_or_installer'?'امضای JSON یا هش فایل EXE مطابقت ندارد. فایل‌های همان خروجی بیلدر را انتخاب کن.':c==='store_installer_version_mismatch'?'نام فایل EXE با نسخه فروشگاه مطابقت ندارد.':'آپلود برنامه انجام نشد. دوباره تلاش کن.','err')}
        finally{uploading=false;fileInput.disabled=false;jsonInput.disabled=false;verInput.disabled=false;showSelection();prog.classList.remove('active');if(!box.isConnected)queue()}
      });
    }catch(e){box.innerHTML='<div class="pbR62DesktopMessage err">دریافت وضعیت برنامه ویندوز انجام نشد. <button type="button" data-retry>تلاش دوباره</button></div>'; $('[data-retry]',box)?.addEventListener('click',()=>render(true))}
    finally{rendering=false}
  }
  function setMessage(box,text,kind=''){let m=$('[data-status]',box);if(!m){m=document.createElement('div');m.className='pbR62DesktopMessage';m.dataset.status='1';box.append(m)}m.className='pbR62DesktopMessage'+(kind?` ${kind}`:'');m.textContent=text}
  function queue(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;render()})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',queue,{once:true});else queue();
  const root=$('#root')||document.body;new MutationObserver(queue).observe(root,{childList:true,subtree:true});
  document.addEventListener('click',e=>{if(e.target.closest?.('.adminTabs button'))setTimeout(queue,80)},true);
})();
