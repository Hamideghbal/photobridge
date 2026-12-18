(function () {
  'use strict';
  if (window.__pbBazaarPolicyUi) return;
  window.__pbBazaarPolicyUi = true;
  const pairs = [
    ['pbR100F25MenuBtn','pbR100F25MenuPanel','pbF25MenuIcon','pbF25MenuText'],
    ['pbF37MenuBtn','pbF37MenuPanel','pbF37MenuIcon','pbF37MenuText'],
    ['pbSharedMenuButton','pbSharedPhotographerMenu','pbSharedMenuIcon','pbSharedMenuText']
  ];
  const labels = [['privacy','حریم خصوصی و اطلاعات کاربران','◈'],['report','گزارش محتوای نامناسب','⚑']];
  const post = message => { try { window.PBAndroidPolicyUi.postMessage(message); return true; } catch (_) { return false; } };
  const entryRoute = () => /(?:^|\/)(?:login|register|signup|forgot-password|reset-password)(?:\/|$)/i.test(location.pathname) || new URLSearchParams(location.search).has('logged_out');
  function visible(el) {
    if (!el || !el.getClientRects().length) return false;
    const s = getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0';
  }
  function addLinks(trigger,panel,iconClass,textClass) {
    for (const [action,label,icon] of labels) {
      if (panel.querySelector('[data-pb-bazaar-action="'+action+'"]')) continue;
      const b = document.createElement('button');b.type='button';b.dataset.pbBazaarAction=action;b.setAttribute('role','menuitem');
      b.style.setProperty('font-family','inherit','important');
      const i=document.createElement('span');i.className=iconClass;i.textContent=icon;i.setAttribute('aria-hidden','true');
      const copy=document.createElement('span');copy.className=textClass;const name=document.createElement('b');name.textContent=label;copy.append(name);b.append(i,copy);
      b.addEventListener('click',e=>{if(!e.isTrusted)return;e.preventDefault();e.stopImmediatePropagation();panel.classList.remove('open');trigger.setAttribute('aria-expanded','false');post(action);});
      const logout=panel.querySelector('[data-f37-menu="logout"],[data-pbf25-target="storeLogoutBtn"],[data-menu="logout"],button.danger');
      panel.insertBefore(b,logout&&logout.parentElement===panel?logout:null);
    }
    return labels.every(([a])=>!!panel.querySelector('[data-pb-bazaar-action="'+a+'"]'));
  }
  let queued=false,lastState;
  function sync() {
    queued=false;
    let active=false;
    if (!entryRoute()) for (const [buttonId,panelId,iconClass,textClass] of pairs) {
      const trigger=document.getElementById(buttonId),panel=document.getElementById(panelId);
      if (trigger && panel && visible(trigger)) active=addLinks(trigger,panel,iconClass,textClass)||active;
    }
    const state=active?'menu-ready':'menu-missing';
    // Keep the entry footer as an accessible fallback when the page has no usable account menu.
    if(state!==lastState&&post(state))lastState=state;
  }
  function queue() { if (!queued) {queued=true;requestAnimationFrame(sync);} }
  function start() {
    new MutationObserver(queue).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','aria-expanded']});
    addEventListener('resize',queue,{passive:true});addEventListener('popstate',queue);addEventListener('pageshow',()=>{lastState=undefined;queue();});
    for(const name of ['pushState','replaceState']){const original=history[name];history[name]=function(){const result=original.apply(this,arguments);queue();return result;};}
    sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
