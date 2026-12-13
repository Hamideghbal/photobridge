import { panelLoadWatch } from './enable-r2126-photographer-tab-readiness.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';

// Keep the cover until the guide actually exists. A load event alone can
// precede the application's first render. Bound the wait for alternate views.
function revealWorkspace(panel, frame, loading, watch) {
  const doc = frame.contentDocument;
  const key = panel.dataset.panel;
  const selector = {print:'.pbR99LabIntro,.photographerPrintModeNav',gallery:'.clientGalleryIntro,.clientGalleryManager,.card.panel[role=status] button',store:'.pbR96StoreChooserHead,#frameCustomerNav,#pbR1123StoreDesktopNav'}[key];
  let observer, timer, tick;
  function show() {
    observer?.disconnect();
    clearTimeout(timer);
    cancelAnimationFrame(tick);
    if (frame.contentDocument !== doc) return;
    watch.finish();
    loading.hidden = true;
    if (!panel.hidden) {
      schedule();
      if (!panel.pb2280Loaded) fadeWorkspace(panel);
    }
    panel.pb2280Loaded = true;
  }
  if (!selector || panel.pb2280Loaded) return show();
  // iframe load can precede both React and the Gallery request.
  const ready = () => {
    if (key==='print' && doc.querySelector('#pbR99LabChooser'))
      return !!doc.querySelector('#pbR99LabChooser[data-pb2248-ready] .pbR99LabIntro')?.offsetHeight;
    if (key==='store' && doc.body.classList.contains('pbR96ChoosingStore'))
      return !!doc.querySelector('#storeChooserListR96')?.childElementCount;
    return [...doc.querySelectorAll(selector)].some(el=>el.offsetHeight);
  };
  function inspect() {
    if (tick || !ready()) return;
    tick = requestAnimationFrame(()=>{
      tick = 0;
      if (ready()) show();
    });
  }
  observer = new MutationObserver(inspect);
  observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','style','data-pb2248-ready']});
  timer = setTimeout(show,key==='gallery'?9500:3000);
  inspect();
}

// Capture only the visible primary row and guide. Never replay executable markup,
// links, form fields, handlers or credentials from the outgoing document.
function captureGraphic(el) {
  try {
    if (el.localName === 'img' && el.complete && el.naturalWidth) {
      // Snapshot decoded pixels, not an URL that may load late or contain a token.
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 320 / Math.max(el.naturalWidth, el.naturalHeight));
      canvas.width = Math.max(1, Math.round(el.naturalWidth*scale));
      canvas.height = Math.max(1, Math.round(el.naturalHeight*scale));
      canvas.getContext('2d').drawImage(el,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/png');
    }
    if (el.localName !== 'svg') return '';
    // A non-interactive SVG image with only geometry and computed paint.
    const tags = new Set(['svg','g','path','circle','ellipse','rect','line','polyline','polygon','defs','linearGradient','radialGradient','stop','clipPath','mask','use','title']);
    const attrs = new Set('viewBox preserveAspectRatio width height x y x1 y1 x2 y2 cx cy r rx ry d points transform id gradientUnits gradientTransform offset clipPathUnits maskUnits maskContentUnits pathLength fx fy fr'.split(' '));
    const paint = ['fill','fill-opacity','fill-rule','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-opacity','stroke-dasharray','stroke-dashoffset','opacity','clip-path','mask','stop-color','stop-opacity'];
    const copy = node => {
      if (!tags.has(node.localName)) return null;
      const out = document.createElementNS('http://www.w3.org/2000/svg',node.localName);
      for (const attr of node.attributes) {
        if (attrs.has(attr.name)) out.setAttribute(attr.name,attr.value);
        else if (node.localName==='use' && /^(href|xlink:href)$/.test(attr.name) && /^#[\w-]+$/.test(attr.value)) out.setAttribute('href',attr.value);
      }
      const css = node.ownerDocument.defaultView.getComputedStyle(node);
      for (const name of paint) {
        const value = css.getPropertyValue(name);
        if (value && (!value.includes('url(') || /^url\(["']?#[\w-]+["']?\)$/.test(value))) out.setAttribute(name,value);
      }
      for (const child of node.children) { const item=copy(child); if(item)out.append(item); }
      return out;
    };
    const graphic=copy(el);
    if (!graphic) return '';
    graphic.setAttribute('xmlns','http://www.w3.org/2000/svg');
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(graphic));
  } catch { return ''; }
}
function installGuideRestore() {
  const selectors = {
    gallery: '.clientGalleryIntro:not([open])',
    print: '.pbR99LabIntro',
    store: '.pbR96StoreChooserHead'
  };
  addEventListener('beforeunload', () => {
    try {
      if (document.getElementById('pb2285Paint')) return;
      sessionStorage.removeItem('pb2285-paint');
      const panel = panels.get(selected);
      if (!panel || panel.hidden || !Object.hasOwn(selectors, selected) ||
          !panel.querySelector('.pb1126Loading').hidden || !chrome?.isConnected) return;
      const frame = panel.querySelector('iframe');
      const guide = frame.contentDocument?.querySelector(selectors[selected]);
      const rect = guide?.getBoundingClientRect();
      if (!rect?.width || rect.top < 0 || rect.height > 180) return;
      const bounds = frame.getBoundingClientRect();
      const boxes = [];
      function capture(el, offsetX, offsetY) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const css = el.ownerDocument.defaultView.getComputedStyle(el);
        if (css.visibility !== 'visible' || css.opacity === '0') return;
        const style = {};
        for (const name of paintProperties()) style[name] = css[name];
        const image = el.matches('img,svg') ? captureGraphic(el) : '';
        if (el.matches('img,svg') && !image) return;
        const text = el.matches('.pb1124Exit') ? '⏻' :
          el === chrome || el === guide || el.matches('.pb1131MovingIndicator') ? '' : el.innerText;
        boxes.push({text, left:r.left+offsetX, top:r.top+offsetY, width:r.width, height:r.height,
          center:el.matches('button'), tab:el.dataset.pb1126Kind, image, indicator:el.matches('.pb1131MovingIndicator'), style});
      }
      capture(chrome,0,0);
      for (const el of chrome.querySelectorAll('.photographerHeaderIdentity :is(button,h1,small,p),.pb1126MainNav > *,.pb1124PrimaryActions > button,.pb1131MovingIndicator'))
        capture(el,0,0);
      for (const el of chrome.querySelectorAll('img,svg')) {
        if (!el.parentElement.closest('svg')) capture(el,0,0);
      }
      const split = boxes.length;
      for (const el of [guide,...guide.querySelectorAll('h1,h2,p,summary strong,summary .pb1159IntroPreview,summary .pb1159IntroMore')])
        capture(el,bounds.left,bounds.top);
      if (split > 1 && boxes.length > split+1) sessionStorage.setItem('pb2285-paint',JSON.stringify({
        panel:selected, width:innerWidth, boxes, split, time:Date.now(),
        path:location.pathname, bottom:bounds.top+rect.bottom, viewportHeight:innerHeight, viewportWidth:document.documentElement.clientWidth
      }));
    } catch { /* The browser may already have detached the frame. */ }
  });
  return () => {
    const cover = document.getElementById('pb2285Paint');
    if (!cover) return;
    const panel = panels.get(selected);
    if (!panel || selected !== cover.dataset.panel) return cover.remove();
    const loading = panel.querySelector('.pb1126Loading');
    const expected = cover.shadowRoot.querySelector('[data-guide]').getBoundingClientRect();
    let aligned = 0, readySince = 0;
    function check() {
      if (!cover.isConnected || panel.hidden || selected !== cover.dataset.panel ||
          loading.querySelector('button')) {
        cover.remove();
        return;
      }
      const nav = chrome?.querySelector('.pb1126MainNav');
      const complete = nav?.querySelector('[aria-current="page"]')?.dataset.pb1126Kind===selected &&
        ['print','gallery','store'].every(k=>nav.querySelector('[data-pb1126-kind="'+k+'"]')?.offsetWidth);
      if (loading.hidden && complete) {
        const frame = panel.querySelector('iframe');
        const rect = frame.contentDocument?.querySelector(selectors[selected])?.getBoundingClientRect();
        const bounds = frame.getBoundingClientRect();
        const doc = frame.contentDocument;
        const contentReady = selected==='print' ? doc?.querySelector('#pbR99LabChooser[data-pb2248-ready]') :
          selected==='store' ? doc?.querySelector('#storeChooserListR96')?.childElementCount : true;
        const frameStyle = getComputedStyle(frame);
        const indicator = nav.querySelector('.pb1131MovingIndicator');
        const savedIndicator = cover.shadowRoot.querySelector('[data-indicator]');
        const indicatorReady = !savedIndicator || (indicator && indicator.offsetWidth && Math.abs(indicator.getBoundingClientRect().left-savedIndicator.getBoundingClientRect().left)<1 && Math.abs(indicator.getBoundingClientRect().width-savedIndicator.getBoundingClientRect().width)<1);
        const ready = contentReady && Number(frameStyle.opacity)>=.99 && frameStyle.visibility==='visible' && indicatorReady && rect && Math.abs(bounds.top+rect.top-expected.top)<1 &&
          Math.abs(bounds.left+rect.left-expected.left)<1 && Math.abs(rect.height-expected.height)<1;
        // A changed layout or a different destination must not stall a ready panel.
        if (!readySince) readySince = performance.now();
        aligned = ready ? aligned+1 : 0;
        const alternate = frame.contentDocument?.querySelector('.clientGalleryManager,.card.panel[role=status] button,.photographerPrintModeNav,#frameCustomerNav');
        if (aligned >= 3 || (!rect && alternate?.offsetHeight && selected!=='print' && Number(frameStyle.opacity)>=.99) ||
            (contentReady && rect?.width && Number(frameStyle.opacity)>=.99 && performance.now()-readySince > 5000)) {
          // Fade the already running logo without restarting SVG animations or
          // blending two headers. The live controls are usable in this frame.
          if (matchMedia('(prefers-reduced-motion:reduce)').matches) cover.remove();
          else {
            cover.style.background = 'transparent';
            cover.shadowRoot.querySelectorAll('[data-snapshot]').forEach(el=>el.remove());
            cover.shadowRoot.querySelector('.stage').animate([{opacity:1},{opacity:0}],{duration:130,fill:'forwards'})
              .finished.then(()=>cover.remove(),()=>cover.remove());
          }
          return;
        }
      } else { readySince = 0; aligned = 0; }
      requestAnimationFrame(check);
    }
    check();
  };
}

function paintProperties() {
  return ['color','fontFamily','fontSize','fontWeight','lineHeight','textAlign',
    'borderRadius','border','borderBottom','backgroundColor','boxShadow','backgroundImage','whiteSpace','letterSpacing','paddingTop','paddingRight','paddingBottom','paddingLeft','objectFit','objectPosition'];
}

// Reuse the production mobile vector and its animation rules, isolated from
// the full-screen mobile splash and its launch/exit timers.
function logoSource(html) {
  const svg = html.match(/<svg class="pb1838UserVector"[\s\S]*?<\/svg>/)?.[0];
  const mobile = fs.readFileSync('scripts/r1838-unified-launch.css','utf8');
  if (!svg || !mobile.includes('@keyframes pb1838Iris')) throw Error('Mobile PhotoBridge logo missing');
  const rules = mobile.split('\n').filter(line =>
    /^(#pb1838User|@keyframes pb1838|@media\(prefers-reduced-motion)/.test(line) ||
    /^#pbR1361MobileSplash (?:\.pb1838UserVector|\.ink|\[|path)/.test(line)
  ).join('\n').replaceAll('#pbR1361MobileSplash','.brand');
  return 'const brandMarkup='+JSON.stringify(svg).replaceAll('<','\\u003c')+
    ', brandRules='+JSON.stringify(rules)+';';
}

function addBrand(shadow,bottom,viewport) {
  const style = document.createElement('style');
  style.textContent = brandRules + `
    .stage{position:absolute;inset:var(--guide-end) 0 0;display:grid;place-items:center;direction:ltr}
    .brand{width:min(164px,35vw,32vh);flex:none;line-height:0;--s-ink:#3b2e24;--s-gap:#eff4ff;--s-accent:#b97f35}
    @media(prefers-reduced-motion:no-preference){
      #pb1838Usershine{animation-iteration-count:infinite}
    }`;
  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.style.setProperty('--guide-end',bottom+'px');
  if (viewport) {
    stage.style.inset='auto';
    stage.style.left='0px';stage.style.top=bottom+'px';
    stage.style.width=viewport.width+'px';
    stage.style.height=Math.max(0,viewport.height-bottom)+'px';
  }
  const brand = document.createElement('div');
  brand.className = 'brand';
  if (viewport) brand.style.width=Math.min(164,viewport.width*.35,viewport.height*.32)+'px';
  brand.innerHTML = brandMarkup;
  stage.append(brand);
  shadow.append(style,stage);
}

function panelBrand(panel,key) {
  if (!['gallery','store','print'].includes(key)) return;
  const host = document.createElement('div');
  host.className = 'pb2287Loading';
  host.setAttribute('aria-hidden','true');
  const shadow = host.attachShadow({mode:'open'});
  if (key === 'gallery') {
    const guide = document.createElement('section');
    guide.className = 'galleryGuide';
    guide.innerHTML = '<strong>راهنمای گالری مشتری</strong><span>برای هر مشتری گالری خصوصی بساز تا عکس‌ها را انتخاب کند و سفارش چاپ یا تأیید روتوش را آنلاین انجام دهد.</span>';
    guide.style.cssText = 'box-sizing:border-box;width:min(760px,calc(100% - 32px));height:112px;margin:20px auto 0;padding:16px 22px;display:grid;align-content:center;gap:6px;border-radius:22px;background:linear-gradient(120deg,#3868ff,#2948bd);color:white;direction:rtl;text-align:right;font:600 12px/1.6 Vazirmatn,Tahoma,sans-serif';
    guide.firstChild.style.fontSize = '20px';
    shadow.append(guide);
  }
  window.pb2287Brand(shadow,key==='gallery'?132:0);
  panel.append(host);
}

// Run synchronously before stylesheets, the application and the session request.
// The copy is inert and one-use. Rendering and navigation remain live underneath.
function firstPaint() {
  if (top !== window) return;
  try {
    const saved = JSON.parse(sessionStorage.getItem('pb2285-paint'));
    if (!saved || innerWidth < 821 || !location.pathname.startsWith('/photographer/') || saved.width !== innerWidth || saved.path !== location.pathname ||
        Date.now()-saved.time > 30000 || performance.getEntriesByType('navigation')[0]?.type !== 'reload' ||
        saved.panel !== new URLSearchParams(location.search).get('pbDesktopPanel')) {
      sessionStorage.removeItem('pb2285-paint');
      return;
    }

    const cover = document.createElement('div');
    cover.id = 'pb2285Paint';
    cover.dataset.panel = saved.panel;
    cover.inert = true;
    cover.setAttribute('aria-hidden','true');
    cover.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:#eff4ff;overflow:hidden';

    const shadow = cover.attachShadow({mode:'open'});
    for (const [i,box] of saved.boxes.entries()) {
      const el = document.createElement('div');
      el.style.cssText='all:initial;position:absolute;box-sizing:border-box;overflow:hidden;direction:rtl';
      el.dataset.snapshot='true';
      if (box.tab) el.dataset.tab=box.tab;
      if (box.indicator) el.dataset.indicator='true';
      if (i===0) el.dataset.header='true';
      if (i===saved.split) el.dataset.guide='true';
      el.textContent = box.text || '';
      for (const name of paintProperties()) {
        const value = box.style[name];
        if (name !== 'backgroundImage' || /^linear-gradient\([\d.,% ()a-z-]+\)$/.test(value) && !value.includes('url'))
          el.style[name] = value;
      }
      for (const prop of ['left','top','width','height']) el.style[prop]=box[prop]+'px';
      if (box.center) {
        el.style.display='grid';
        el.style.placeItems='center';
      }
      if (box.image && /^data:image\/(png;base64,|svg\+xml;charset=utf-8,)/.test(box.image)) {
        const img=document.createElement('img');
        img.alt='';img.src=box.image;img.style.cssText='display:block;width:100%;height:100%;object-fit:contain';
        el.replaceChildren(img);
      }
      shadow.append(el);
    }
    addBrand(shadow,saved.bottom,{width:saved.viewportWidth||saved.width,height:saved.viewportHeight||innerHeight});
    // Reloading before the parser reaches body can skip beforeunload.
    // Keep this same short-lived snapshot until the live surface takes over.
    const expiry = new MutationObserver(()=>{
      if (cover.isConnected && cover.id) return;
      expiry.disconnect();
      try { sessionStorage.removeItem('pb2285-paint'); } catch {}
    });
    expiry.observe(cover,{attributes:true,attributeFilter:['id']});
    expiry.observe(document.documentElement,{childList:true});
    document.documentElement.append(cover);
    const clear = () => cover.remove();
    setTimeout(clear,20000);
    addEventListener('resize',()=>{if(innerWidth!==saved.width)clear()},{once:true});
    addEventListener('popstate',clear,{once:true});
    // The initial event can carry the literal string "undefined" before /me returns.
    const sessionChanged = e => {
      const role = e.detail?.labRole;
      if (location.pathname !== saved.path || (role && role !== 'undefined' && role !== 'customer')) clear();
    };
    addEventListener('photobridge-auth-session-changed',sessionChanged);
    setTimeout(()=>removeEventListener('photobridge-auth-session-changed',sessionChanged),20000);
  } catch { /* Normal startup remains available without session storage. */ }
}
const css = `@media(min-width:821px){
 html:has(> #pb2285Paint) .pb1126ContentPanel > iframe{pointer-events:none!important}
 html:has(> #pb2285Paint){background:#eff4ff!important}
 html:has(> #pb2285Paint) .pb1131MovingIndicator{transition:none!important;animation:none!important}
 html:has(> #pb2285Paint) .pb2287Loading{display:none!important}
 html.pb1126Desktop body section.pb1126ContentPanel:is([data-panel=print],[data-panel=gallery],[data-panel=store])>.pb1126Loading:not([hidden]),
 html:is(.pb2282PanelBoot,.pb2281RestoringPrint)::after{background:#eff4ff!important}
 html:has(> #pb2285Paint):is(.pb2282PanelBoot,.pb2281RestoringPrint)::after{display:none!important}
 html.pb1126Desktop.pb1126PanelOpen:is(.pb2282PanelBoot,.pb2281RestoringPrint):has(#pb1126DesktopHeader .pb1126MainNav [aria-current="page"]):has(.pb1126ContentPanel:is([data-panel=print],[data-panel=gallery],[data-panel=store]):not([hidden]))::after{display:none!important}
}
 .pb2287Loading{display:none;position:absolute;inset:0;background:#eff4ff;z-index:6;pointer-events:none}
 .pb1126ContentPanel>.pb1126Loading:not([hidden]):not(:has(button))+.pb2287Loading{display:block}
`;

function once(source, anchor, value) {
  if (source.split(anchor).length !== 2) throw Error('R2284 anchor '+anchor);
  return source.replace(anchor, () => value);
}
function update(file, patch) {
  const path = 'dist/web/'+file;
  const out = patch(fs.readFileSync(path,'utf8'));
  if (file.endsWith('.js')) new Function(out);
  fs.writeFileSync(path,out);
  fs.writeFileSync(path+'.gz',zlib.gzipSync(out));
  fs.writeFileSync(path+'.br',zlib.brotliCompressSync(out));
}
update('photobridge-r1126-desktop-navigation.js', source => {
  // Resolve primary identity from the authenticated outer app while the selected frame starts.
  source = once(source,'?(current&&nativeHeader(current)):nativeHeader(document);',
    '?((current&&nativeHeader(current))||nativeHeader(document)):nativeHeader(document);');
  const helpers = [panelBrand, paintProperties, captureGraphic, installGuideRestore, panelLoadWatch, revealWorkspace].join('\n');
  source = once(source,'function fadeWorkspace(panel)',helpers+
    '\n let restoreGuide=installGuideRestore();\n function fadeWorkspace(panel)');
  // The legacy print observer also runs before iframe load; do not let an
  // empty chooser dismiss the loading layer or re-cover an unchanged list.
  source = once(source,'if(loader)loader.hidden=!transitioning;',
    "if(loader && (!choosing || chooser?.hasAttribute('data-pb2248-ready') || panel.pb2280Loaded))loader.hidden=!transitioning;");
  source = once(source,'panel.append(frame,loading);','panel.append(frame,loading);panelBrand(panel,key);');
  source = once(source,'panel.hidden=false;selected=key;',
    'panel.hidden=false;selected=key;restoreGuide?.();restoreGuide=null;');
  source = once(source,"frame.addEventListener('load',()=>{try{const u=new URL(frame.contentWindow.location.href);",
    "const watch=panelLoadWatch(frame,loading);frame.addEventListener('load',()=>{try{const u=new URL(frame.contentWindow.location.href);");
  source = once(source,'loading.hidden=true;if(!panel.hidden){schedule();if(!panel.pb2280Loaded)fadeWorkspace(panel)}panel.pb2280Loaded=true;',
    'revealWorkspace(panel,frame,loading,watch);');
  source = once(source,"frame.src='/photographer/gallery?pbDesktopContent=1&pbDesktopPanel=gallery';",
    "watch.start('/photographer/gallery?pbDesktopContent=1&pbDesktopPanel=gallery');");
  source = once(source,'frame.src=restorePrintView(', 'watch.start(restorePrintView(');
  return once(source,"'/photographer/orders/flow')+'?'+q;}","'/photographer/orders/flow')+'?'+q);}");
});
update('index.html', html => once(once(once(html,'<head>', '<head><script id="pb2285Boot">(()=>{'+logoSource(html)+addBrand.toString()+';window.pb2287Brand=addBrand;'+paintProperties.toString()+';('+firstPaint.toString()+')()})()</script>'),'&secondaryOwner=r2283','&stableGuide=r2288&secondaryOwner=r2283'),
  '</head>', '<style id="pb2284Guides">'+css+'</style></head>'));
