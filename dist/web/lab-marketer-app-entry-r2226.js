(()=>{'use strict';
 let queued=false;
 function sync(){
  queued=false;
  if(!/^\/lab(?:\/login)?\/?$/.test(location.pathname))return;
  // Native Lab host has an admin-only session and must not be used for marketer login.
  if(window.pbNativeStorage||window.__PB_LAB_DESKTOP_OVERLAY__)return;
  const form=document.querySelector('#root .unifiedLoginPage form.unifiedLoginCard');
  if(!form||form.querySelector('[data-marketer-login-entry]'))return;
  const link=document.createElement('a');link.dataset.marketerLoginEntry='';
  link.href='/lab/marketer';link.textContent='ورود به حساب بازاریاب';
  link.style.cssText='display:flex;justify-content:center;align-items:center;min-height:38px;margin-top:8px;padding:6px 12px;border:1px solid #cbd9f1;border-radius:9px;color:#315efb;background:#f2f6ff;font:700 12px Vazirmatn,Tahoma,sans-serif;text-decoration:none';
  form.append(link);
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(sync)}}
 new MutationObserver(schedule).observe(document.documentElement,{subtree:true,childList:true});
 addEventListener('popstate',schedule);addEventListener('pageshow',schedule);schedule();
})();