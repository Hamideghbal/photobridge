/* R2227: measure each visible finance list independently, without repainting rows. */
(()=>{'use strict';
 if(window.pb2227FinanceTables)return;window.pb2227FinanceTables=true;
 const tableHosts='#accountingBalances,.pb1442Overview,[data-pb842-pane="debtors"],#pb2186Receipts,#pb2186Statement';
 const active=()=>document.body.classList.contains('pb2186Equipment')&&document.body.classList.contains('pb1442StoreFinance')&&document.querySelector('#accounting.panel.active');
 let frame=0,observer,observed=[];
 const visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).display!=='none'&&!e.closest('[hidden]');
 function sync(){
  frame=0;const root=active();if(!root)return;
  // Dashboard and statement markup may be recreated by their existing renderers.
  // Reuse existing wrappers; create only a missing scroll wrapper around an actual table.
  for(const host of root.querySelectorAll(tableHosts)){
   for(const table of host.querySelectorAll('table')){
    if(!table.tHead||table.closest('dialog')||!visible(table))continue;
    let wrap=table.parentElement;
    if(!wrap.matches('.tableWrap,.pb2186TableWrap,[data-pb2227-table-scroll]')){
     wrap=document.createElement('div');table.before(wrap);wrap.append(table);
    }
    if(!wrap.hasAttribute('data-pb2227-table-scroll'))wrap.setAttribute('data-pb2227-table-scroll','');
   }
  }
  const lists=[...root.querySelectorAll('#pb855FinanceInvoices,.pb2186TableWrap,[data-pb2227-table-scroll]')].filter(visible);
  const height=Math.min(innerHeight,window.visualViewport?.height||innerHeight);
  for(const el of lists){
   const reserve=el.closest('#pb2186Receipts')&&visible(root.querySelector('#pb2186More'))?62:24;
   const top=Math.max(0,el.getBoundingClientRect().top);
   const max=Math.max(140,Math.floor(height-top-reserve))+'px';
   if(el.style.getPropertyValue('--pb2227-list-height')!==max)el.style.setProperty('--pb2227-list-height',max);
  }
  const watch=[...document.querySelectorAll('body>header.top,#rentalDesktopPrimaryNav,#rentalHeaderFilterHost,#pb1442StoreBar,.pb2186StatementHead,.pb2186Cards,.pb1442Overview .pb856FinanceSummary')].filter(visible);
  if(typeof ResizeObserver==='function'&&(watch.length!==observed.length||watch.some((n,i)=>n!==observed[i]))){
   observer||=new ResizeObserver(schedule);observer.disconnect();watch.forEach(n=>observer.observe(n));observed=watch;
  }
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(sync)}
 function start(){
  const root=document.querySelector('#accounting');if(!root)return;
  new MutationObserver(schedule).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','open']});
  new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
  addEventListener('resize',schedule);addEventListener('pageshow',schedule);addEventListener('scroll',schedule,{passive:true});
  window.visualViewport?.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);
  schedule();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
