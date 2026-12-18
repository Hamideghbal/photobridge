(function () {
  'use strict';
  if (window.__pb2341RentalViewport) return;
  window.__pb2341RentalViewport = true;
  const topSelectors = '#photographerStoreRoleHeader,#photographerRoleHeaderV710,#pbSharedPhotographerHeader,#pbF37PhotographerHeader,#pb1126DesktopHeader';
  const bottomSelectors = '#photographerStoreBottomNav,.photographerBottomAppNav,.photographerMobileUtilityRail';
  function bounds(height, viewTop, viewBottom, topEdges, bottomEdges) {
    const top = Math.max(0, viewTop, ...topEdges.filter(y => y > viewTop && y < viewBottom));
    const bottom = Math.min(height, viewBottom, ...bottomEdges.filter(y => y > top && y < viewBottom));
    return { top: Math.ceil(top), bottom: Math.max(0, Math.ceil(height - bottom)) };
  }
  const css = `@media(max-width:820px){
html:root body #rentalRequestModalV809.open,html:root body #rentalDateConfirmModalV811.open{position:fixed!important;inset:var(--pb2341-modal-top,0px) 0 var(--pb2341-modal-bottom,0px)!important;height:auto!important;max-height:none!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;padding:8px!important;z-index:2147482901!important;overflow:hidden!important}
html:root body #rentalRequestBackdropV809,html:root body #rentalDateConfirmBackdropV811{position:fixed!important;inset:var(--pb2341-modal-top,0px) 0 var(--pb2341-modal-bottom,0px)!important;z-index:2147482900!important}
html:root body #rentalRequestModalV809 .rentalRequestCardV809,html:root body #rentalDateConfirmModalV811 .rentalDateConfirmCardV811{box-sizing:border-box!important;max-height:100%!important;min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important}
html:root body #rentalRequestModalV809 .rentalRequestCardV809>header,html:root body #rentalDateConfirmModalV811 .rentalDateConfirmCardV811>header{position:sticky!important;top:0!important;z-index:3!important;background:#fff!important;flex-shrink:0!important}
html:root body #rentalRequestModalV809 .rentalRequestCardV809>#rentalRequestLinesV809{min-height:48px!important;flex:0 1 auto!important;overflow-y:auto!important}
}`;
  const visible = (el, win) => {
    if (!el || !el.getClientRects().length) return false;
    const s = win.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0';
  };
  function geometry(doc, win, delta, topEdges, bottomEdges) {
    for (const el of doc.querySelectorAll(topSelectors)) if (visible(el, win)) {
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.top <= Math.max(20, delta + 20) && r.bottom > delta) topEdges.push(r.bottom - delta);
    }
    for (const el of doc.querySelectorAll(bottomSelectors)) if (visible(el, win)) {
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.bottom >= win.innerHeight - 24) bottomEdges.push(r.top - delta);
    }
  }
  let queued = false, observed = new WeakSet(), ro;
  function sync() {
    queued = false;
    const d = document, root = d.documentElement;
    if (!root || !d.body || !d.querySelector('#rentalRequestModalV809,#rentalDateConfirmModalV811')) return;
    if (!d.getElementById('pb2341RentalViewportStyle')) {
      const style = d.createElement('style'); style.id = 'pb2341RentalViewportStyle'; style.textContent = css;
      (d.head || root).append(style);
    }
    if (!d.querySelector('#rentalRequestModalV809.open,#rentalDateConfirmModalV811.open')) return;
    const height = window.innerHeight, vv = window.visualViewport;
    const topEdges = [], bottomEdges = [];
    geometry(d, window, 0, topEdges, bottomEdges);
    try { if (window.parent !== window && window.frameElement) {
      const r = window.frameElement.getBoundingClientRect();
      geometry(window.parent.document, window.parent, r.top, topEdges, bottomEdges);
    } } catch (_) { /* cross-origin parent is not accessible */ }
    const b = bounds(height, vv ? vv.offsetTop : 0, vv ? Math.min(height, vv.offsetTop + vv.height) : height, topEdges, bottomEdges);
    for (const [k,v] of [['--pb2341-modal-top',b.top],['--pb2341-modal-bottom',b.bottom]]) if (root.style.getPropertyValue(k) !== v+'px') root.style.setProperty(k,v+'px');
    if (ro) for (const el of d.querySelectorAll(topSelectors+','+bottomSelectors)) if (!observed.has(el)) { ro.observe(el); observed.add(el); }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(sync); } }
  function start() {
    if (typeof ResizeObserver === 'function') ro = new ResizeObserver(queue);
    new MutationObserver(queue).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-hidden']});
    addEventListener('resize',queue,{passive:true});addEventListener('orientationchange',queue,{passive:true});
    addEventListener('scroll',queue,{passive:true,capture:true});
    window.visualViewport?.addEventListener('resize',queue,{passive:true});window.visualViewport?.addEventListener('scroll',queue,{passive:true});
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true}); else start();
})();
