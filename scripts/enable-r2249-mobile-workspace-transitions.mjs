import fs from 'node:fs';
import {brotliCompressSync, constants, gzipSync} from 'node:zlib';

function once(source, before, after) {
    if (source.split(before).length !== 2) throw Error('R2249 anchor ' + before.slice(0, 100));
    return source.replace(before, () => after);
}

async function prepareLabDeparture(w) {
    const pending = [...(w.pb2249PrintCheckpoints || [])].map(checkpoint =>
        Promise.resolve().then(checkpoint));
    if (!pending.length) return;
    let timer;
    await Promise.race([
        Promise.allSettled(pending),
        new Promise(resolve => { timer = w.setTimeout(resolve, 750); })
    ]);
    w.clearTimeout(timer);
}

function patchChooser(source) {
    source = once(source, 'function navigateLab(w, destination) {',
        prepareLabDeparture.toString() + '\nasync function navigateLab(w, destination) {\n' +
        '    await prepareLabDeparture(w);\n    w.pb2249LabDepartureUntil = Date.now() + 2000;');
    source = once(source, 'if (!w.pb2092AccountNavigate(destination)) throw Error(\'photographer_handoff_unavailable\');',
        'if (!w.pb2092AccountNavigate(destination)) {\n' +
        '            delete w.pb2249LabDepartureUntil;\n            throw Error(\'photographer_handoff_unavailable\');\n        }');
    source = once(source, "document.documentElement.classList.add('pbR100F37LabEnterBoot');await api(",
        "if(!mobileEntry())document.documentElement.classList.add('pbR100F37LabEnterBoot');await api(");
    source = once(source, "navigateLab(window,u.pathname+'?'+u.searchParams.toString())}catch(err){",
        "await navigateLab(window,u.pathname+'?'+u.searchParams.toString())}catch(err){delete window.pb2249LabDepartureUntil;");
    return once(source, '      routeCover();\n      if(chooser)cleanup();',
        '      if(!e.pb2249NativeGallery)routeCover();\n      if(chooser)cleanup();');
}

function patchBundle(source) {
    // R2254: reuse the canonical authenticated photographer tariff view in
    // a read-only modal; opening it never navigates away from a draft.
    const shellStart=source.indexOf('function Hf('),shellEnd=source.indexOf('function Vf(',shellStart);
    if(shellStart<0||shellEnd<=shellStart)throw Error('R2254 photographer shell missing');
    let shell=source.slice(shellStart,shellEnd);
    shell=once(shell,'const PB1856orders=x.useRef(null);',
      'const [pb2254Prices,pb2254SetPrices]=x.useState(false);x.useEffect(()=>{const show=()=>pb2254SetPrices(true);window.addEventListener("pb2254-open-prices",show);return()=>window.removeEventListener("pb2254-open-prices",show)},[]);const PB1856orders=x.useRef(null);');
    shell=once(shell,'e.jsxs("footer",{className:"productFooter",children:',
      'pb2254Prices&&p?.lab?.id&&!p.lab.service_only&&e.jsx(PB2254TariffDialog,{data:p,onClose:()=>pb2254SetPrices(false)},String(p.lab.id)),e.jsxs("footer",{className:"productFooter",children:');
    source=source.slice(0,shellStart)+shell+source.slice(shellEnd);
    const priceStart=source.indexOf('function ew('),priceEnd=source.indexOf('function tw(',priceStart);
    if(priceStart<0||priceEnd<=priceStart)throw Error('R2254 tariff component missing');
    let prices=source.slice(priceStart,priceEnd);
    prices=once(prices,'function ew({','function ew({pb2254Modal=false,');
    prices=once(prices,'c=()=>{const B=location.pathname.split','c=()=>{if(pb2254Modal)return "prices";const B=location.pathname.split');
    const dialog=`function PB2254TariffDialog({data,onClose}){
      const ref=x.useRef(null);
      x.useLayoutEffect(()=>{const node=ref.current;if(node&&!node.open)node.showModal();return()=>{if(node?.open)node.close()}},[]);
      return ra.createPortal(e.jsxs("dialog",{ref,className:"pb2254TariffDialog",dir:"rtl","aria-label":"لیست قیمت لابراتوار",onCancel:event=>{event.preventDefault();onClose()},children:[
        e.jsxs("header",{className:"pb2254TariffHeader",children:[e.jsxs("div",{children:[e.jsx("b",{children:"لیست قیمت"}),e.jsx("small",{children:(data.lab?.name||"لابراتوار")+" · تومان"})]}),e.jsx("button",{type:"button",onClick:onClose,"aria-label":"بستن لیست قیمت",children:"×"})]}),
        e.jsx("div",{className:"pb2254TariffScroll",children:e.jsx(ew,{d:data,pb2254Modal:true})})
      ]}),document.body);
    }`;
    source=source.slice(0,priceStart)+dialog+'\n'+prices+source.slice(priceEnd);
    // R2253: no floating AI helper in the mobile photographer workspace.
    // Leave public help, administrator features and desktop assistance intact.
    source=once(source,'return a?e.jsxs("aside",{className:"aiAssistantDock"',
      'return t==="photographer"&&window.matchMedia("(max-width:820px)").matches?null:a?e.jsxs("aside",{className:"aiAssistantDock"');
    source = once(source, " const warn=event=>{if(ie||PB1854manager.current?.hasUnsavedAccess()){event.preventDefault();event.returnValue=''}};\n window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);",
        ` // Finish the local checkpoint and pause the current transfer before a confirmed lab switch.
 const checkpoints=window.pb2249PrintCheckpoints??=new Set();
 const checkpoint=()=>Promise.allSettled([PB1854persist.current,PB1854manager.current?.pause()]);
 checkpoints.add(checkpoint);
 const warn=event=>{
  if(Date.now()<window.pb2249LabDepartureUntil)return;
  if(ie||PB1854manager.current?.hasUnsavedAccess()){event.preventDefault();event.returnValue=''}
 };
 window.addEventListener('beforeunload',warn);
 return()=>{checkpoints.delete(checkpoint);window.removeEventListener('beforeunload',warn);};`);
    return once(source, 'if(x.useEffect(()=>{const lab=String(t?.lab?.id||\'\');',
        `x.useLayoutEffect(()=>{
 if(!pb2248Mobile||!p&&!pb2248HomeError||!document.documentElement.classList.contains('pb2249LabArriving'))return;
 document.documentElement.classList.remove('pb2249LabArriving');
 try{sessionStorage.removeItem('photobridge:r100f37:lab-enter-pending')}catch{}
},[p,pb2248HomeError]);
if(x.useEffect(()=>{const lab=String(t?.lab?.id||'');`);
}

// R2252: load is only document readiness, not a fully laid-out Store chooser.
function storeFirstPaintReady(doc){
 if(!doc||doc.documentElement?.dataset.pb2252StoreBoot!=='settled'||!doc.body)return false;
 const visible=el=>!!el&&el.getClientRects().length>0&&doc.defaultView.getComputedStyle(el).visibility!=='hidden'&&doc.defaultView.getComputedStyle(el).display!=='none';
 if(!doc.body.classList.contains('pbR96ChoosingStore'))return visible(doc.getElementById('authNeeded'))||visible(doc.getElementById('app'));
 const title=doc.getElementById('pbF37ContextTitle'),list=doc.getElementById('storeChooserListR96'),legacy=doc.querySelector('#storeChooserPanelR96 .pbR96StoreChooserHead');
 if(!doc.body.classList.contains('pbF37UnifiedActive')||!doc.body.classList.contains('pbF37StoreChooserMode')||!visible(title)||!visible(list)||visible(legacy))return false;
 if(doc.getElementById('pbF37ContextText')?.textContent.trim()!=='انتخاب فروشگاه')return false;
 const r=title.getBoundingClientRect(),l=list.getBoundingClientRect(),filters=doc.getElementById('storeChooserFiltersR1231');
 return r.top>=89&&l.top>=r.bottom-1&&(!visible(filters)||filters.getBoundingClientRect().top>=r.bottom-1&&l.top>=filters.getBoundingClientRect().bottom-1);
}

function waitStoreFirstPaint(frame,loading,panel){
 if(!frame||!loading||!panel||panel.hidden||!panel.isConnected)return;
 let doc;
 try{doc=frame.contentDocument;if(!doc||frame.contentWindow.location.href==='about:blank')return}catch{return}
 if(frame.__pb2252ReadyDoc===doc){loading.hidden=true;return}
 if(frame.__pb2252WaitingDoc===doc)return;
 frame.__pb2252Watchdog?.finish();
 frame.__pb2252WaitingDoc=doc;
 loading.hidden=false;
 loading.textContent='در حال دریافت فروشگاه…';
 const started=Date.now();
 let stable=0;
 const stop=()=>{if(frame.__pb2252WaitingDoc===doc)delete frame.__pb2252WaitingDoc};
 const check=()=>{
  if(!panel.isConnected||panel.hidden||frame.contentDocument!==doc||frame.__pb2252WaitingDoc!==doc){stop();return}
  if(storeFirstPaintReady(doc)){
   if(++stable>=2){stop();frame.__pb2252ReadyDoc=doc;loading.hidden=true;return}
  }else stable=0;
  if(Date.now()-started>=16000){
   stop();
   loading.textContent='دریافت فروشگاه طول کشید.';
   const retry=document.createElement('button');retry.type='button';retry.textContent='تلاش دوباره';
   retry.onclick=()=>{loading.textContent='در حال دریافت فروشگاه…';delete frame.__pb2252ReadyDoc;frame.__pb2252Watchdog.start(frame.dataset.pb2099Entry)};
   loading.append(retry);return;
  }
  setTimeout(check,40);
 };
 check();
}

function patchStoreBook(html){
 const end='\n}\nfunction rentalDaysV809';
 html=once(html,end,"\n  document.documentElement.dataset.pb2252StoreBoot='settled';\n}\nfunction rentalDaysV809");
 const headEnd=html.indexOf('</head>');
 if(headEnd<0)throw Error('R2252 Store head missing');
 // Hide the obsolete blue introduction on frame zero, even before the
 // shared header's MutationObserver has reconciled the destination layout.
 const early=`<script id="pb2252StorePrepaint">if(matchMedia('(max-width:820px)').matches&&new URLSearchParams(location.search).get('pbEmbeddedStore')==='1')document.documentElement.dataset.pb2252StoreEmbedded='';</script>
<style id="pb2252StorePrepaintStyle">@media(max-width:820px){
html[data-pb2252-store-embedded] body.pbR96ChoosingStore #storeChooserPanelR96 .pbR96StoreChooserHead{display:none!important}
html[data-pb2252-store-embedded] body:not(.pbR96ChoosingStore) #authNeeded{margin-top:90px}
}</style>`;
 // Insert the marker before any body markup, and leave desktop unmodified.
 return html.slice(0,headEnd)+early+html.slice(headEnd);
}

function patchPanel(source) {
    source=once(source,'function open(kind,push=true,choose=false){',storeFirstPaintReady.toString()+'\n'+waitStoreFirstPaint.toString()+'\nfunction open(kind,push=true,choose=false){');
    source=once(source,"cancelGallery=waitGallery(frame,loading,()=>epoch===frameEpoch&&panel.isConnected,watchdog.finish);return}watchdog.finish();loading.hidden=true;return}",
      "cancelGallery=waitGallery(frame,loading,()=>epoch===frameEpoch&&panel.isConnected,watchdog.finish);return}watchdog.finish();if(kind==='store'){waitStoreFirstPaint(frame,loading,panel);return}loading.hidden=true;return}");
    source=once(source,"const watchdog=panelLoadWatch(frame,loading,()=>{frameEpoch++;cancelGallery?.()});",
      "const watchdog=panelLoadWatch(frame,loading,()=>{frameEpoch++;cancelGallery?.();delete frame.__pb2252ReadyDoc;delete frame.__pb2252WaitingDoc});frame.__pb2252Watchdog=watchdog;");
    source=once(source,"const loading=panel.querySelector('.pb1106ContentLoading');if(loading)loading.hidden=true;",
      "const loading=panel.querySelector('.pb1106ContentLoading');if(kind==='store'){waitStoreFirstPaint(frame,loading,panel);return}if(loading)loading.hidden=true;");
    source=once(source,"document.body.classList.add('pb1106PanelOpen');mark();",
      "document.body.classList.add('pb1106PanelOpen');mark();if(kind==='store')waitStoreFirstPaint(frame,panel.querySelector('.pb1106ContentLoading'),panel);");
    source=once(source,"q.set('pbEmbeddedStore','1');frame.dataset.pb2099Entry=",
      "q.set('pbEmbeddedStore','1');if(kind==='store')q.set('pbStoreFirstPaint','r2252');frame.dataset.pb2099Entry=");

    source = once(source, ' const kind=feature(el);\n /* PB2128 native Gallery tab */',
        ` const kind=feature(el);
 // Keep the current composer and its drafts mounted while choosing another lab.
 if(kind==='print'&&!selected&&el.closest('#root')&&document.querySelector('#root .photographerPrintWorkspace')){
  window.pbCrmClose?.(true);
  e.preventDefault();e.stopImmediatePropagation();
  const url=new URL(location.href);
  if(url.searchParams.get('pbLabChooser')!=='1'){
   url.searchParams.set('pbLabChooser','1');
   history.pushState(history.state,'',url);
  }
  return;
 }
 /* PB2128 native Gallery tab */`);
    source = once(source, 'function close(keepRoute=false){', 'window.pb2251CloseMobilePanel=()=>close();\nfunction close(keepRoute=false){');
    return once(source, '  // An explicit Gallery choice satisfies the first-entry landing decision.',
        `  e.pb2249NativeGallery=true;
  document.getElementById('pbR100F18RouteCover')?.remove();
  // An explicit Gallery choice satisfies the first-entry landing decision.`);
}

// R2251: leave the approved R1838 bridge, shutter, lettering and shine animations intact.
// Only preserve the launch visibility rule; reduced-motion behavior belongs to R1838.
function patchAccountHeader(source) {
    // The context/title row has room for the price-list action without
    // squeezing the existing three Print tabs and their video guides.
    source=once(source,'<span id="pbF37ContextMeta" hidden></span></div><nav id="pbF37Tabs"',
      '<span id="pbF37ContextMeta" hidden></span><button id="pb2254Prices" type="button" hidden>لیست قیمت</button></div><nav id="pbF37Tabs"');
    source=once(source,"document.body.appendChild(s);$('#pbF37Tabs').addEventListener",
      "document.body.appendChild(s);s.querySelector('#pb2254Prices').addEventListener('click',()=>window.dispatchEvent(new Event('pb2254-open-prices')));$('#pbF37Tabs').addEventListener");
    source=once(source,"const aa=actions(m),tabs=$('#pbF37Tabs');",
      "const aa=actions(m),tabs=$('#pbF37Tabs');const priceButton=$('#pb2254Prices');if(priceButton){const hidden=m!=='print'||!$('.photographerMain.photographerPrintWorkspace');if(priceButton.hidden!==hidden)priceButton.hidden=hidden;}");
    // When the parent switches workspaces, keep its existing authenticated
    // account chrome even if the native root is transiently remounted.
    source=once(source,'if(!isPortal()){document.body.classList.remove(',
        "if(!isPortal()&&!(window===window.top&&photographerRoute()&&document.documentElement.dataset.pb2099Panel&&$('#pbF37PhotographerHeader'))){document.body.classList.remove(");
    // The persistent header owns account actions. If the currently visible
    // child has the corresponding action, use its existing handler rather
    // than dispatching a click to a workspace hidden under the panel.
    source=once(source,"closeMenu();if(b.dataset.f37Menu==='archive')",
        "closeMenu();if(pb2251PanelMenu(b.dataset.f37Menu))return;if(b.dataset.f37Menu==='archive')");
    return once(source,'  function ensureMenu(){',`  function pb2251PanelMenu(action){
    if(window!==window.top||!document.documentElement.dataset.pb2099Panel||action==='logout'||action==='install')return false;
    if(action!=='archive'){
      try{
        const frame=document.querySelector('.pb1106ContentPanel:not([hidden]) iframe');
        const target=[...frame?.contentDocument?.querySelectorAll('#pbF37MenuPanel [data-f37-menu]')||[]].find(el=>el.dataset.f37Menu===action);
        if(target?.isConnected){target.click();return true;}
      }catch{}
    }
    window.pb2251CloseMobilePanel?.();return false;
  }
  function ensureMenu(){`);
}

const motionStyle = `@media(max-width:820px){
html.pb1479Launching:not(:has(#pb2087AccountPicker[open]:not([data-pb2248-wait]))) body > #pbR1361MobileSplash{display:flex!important;visibility:visible!important}
/* Keep the parent's single account header above either content iframe.
   Their existing 90px internal offsets remain intact; no layout shift. */
html[data-pb2099-panel] body.pbF37UnifiedActive > #pbF37PhotographerHeader{
 position:fixed!important;top:0!important;left:0!important;right:0!important;
 display:flex!important;visibility:visible!important;opacity:1!important;transform:none!important;transition:none!important;
 z-index:2147483050!important;pointer-events:auto!important;background:#fff!important
}
html[data-pb2099-panel] body.pbF37UnifiedActive > #pbF37MenuBtn{
 visibility:visible!important;opacity:1!important;z-index:2147483051!important;pointer-events:auto!important
}
html[data-pb2099-panel] body.pbF37UnifiedActive > #pbF37MenuPanel{z-index:2147483350!important}
#pb1106StoreLoading:not([hidden]){position:absolute!important;inset:90px 0 0!important;z-index:2!important;background:#fff!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:12px}
#pb1106StoreLoading button{padding:10px 18px;border:1px solid #ccd9ed;border-radius:10px;background:white;color:#315efb;font:inherit}
}`;

function patchHtml(html) {
    // R2248 expands its selector into three rules.
    html = html.replaceAll('.pbR100F37LabEnterBoot:has(#root:empty,#root > .center:only-child),', '.pb2249LabArriving,');
    html = once(html,
        "if((t&&Date.now()-t<12000)||q.get('pbEntryDone')==='lab')document.documentElement.classList.add('pbR100F37LabEnterBoot');",
        `if(matchMedia('(max-width:820px)').matches){
 if(q.get('pbEntryDone')==='lab'&&/^\\/photographer\\//.test(location.pathname)){
  document.documentElement.classList.add('pb2249LabArriving');
  setTimeout(()=>document.documentElement.classList.remove('pb2249LabArriving'),15000);
 }
}else if((t&&Date.now()-t<12000)||q.get('pbEntryDone')==='lab')document.documentElement.classList.add('pbR100F37LabEnterBoot');`);
    const anchor = /(<script id="pb1479LaunchBoot">)([\s\S]*?)(<\/script>)/;
    if (!anchor.test(html)) throw Error('R2249 launch script missing');
    html = html.replace(anchor, (_, open, script, close) => {
        script = once(script, "matchMedia('(display-mode: standalone)').matches",
            "matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches");
        script = once(script, '  observer=new MutationObserver(check);',
            `  let scheduled=false,painted=false;
  const schedule=()=>{
   if(!painted||scheduled||finished)return;
   scheduled=true;
   requestAnimationFrame(()=>{scheduled=false;if(!finished)check()});
  };
  observer=new MutationObserver(schedule);`);
        script = once(script, '  timer=setTimeout(finish,15000);check();',
            `  timer=setTimeout(finish,15000);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const ready=()=>{painted=true;schedule()};
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)ready();
   else setTimeout(ready,2300); // R1838 shine ends at 1s + 1.3s
  }));`);
        new Function(script);
        return open + script + close;
    });
    return once(html, '</head>', '<style id="pb2249MobileMotion">' + motionStyle + '</style><link rel="stylesheet" href="/photobridge-r2254-mobile-print-layout.css?v=r2254"></head>')
        .replace(/(?:index-UIRefine-v655-r84|photobridge-v904r99-lab-chooser|photobridge-r1106-mobile-store-panel|photobridge-v904r100f41-header-date-name-fit)\.js\?[^"'<>\s]+/g,
            url => url + '&mobileTransitions=r2254');
}

function write(file, patch) {
    const data = Buffer.from(patch(fs.readFileSync(file, 'utf8')));
    fs.writeFileSync(file, data);
    if (fs.existsSync(file + '.br')) fs.writeFileSync(file + '.br', brotliCompressSync(data, {params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
    if (fs.existsSync(file + '.gz')) fs.writeFileSync(file + '.gz', gzipSync(data));
}

const root = 'dist/web/';
const printLayout=root+'photobridge-r2254-mobile-print-layout.css';
fs.copyFileSync('scripts/r2254-mobile-print-layout.css',printLayout);
write(printLayout,source=>source);
write(root + 'assets/index-UIRefine-v655-r84.js', patchBundle);
write(root + 'photobridge-v904r99-lab-chooser.js', patchChooser);
write(root + 'photobridge-r1106-mobile-store-panel.js', patchPanel);
write(root + 'photobridge-v904r100f41-header-date-name-fit.js', patchAccountHeader);
write(root + 'index.html', patchHtml);
write('dist/api/equipment-rental-book.html', patchStoreBook);
