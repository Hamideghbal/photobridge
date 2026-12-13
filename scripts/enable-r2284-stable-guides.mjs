import { panelLoadWatch } from './enable-r2126-photographer-tab-readiness.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';

// Keep the cover until the guide actually exists. A load event alone can
// precede the application's first render. Bound the wait for alternate views.
function revealWorkspace(panel, frame, loading, watch) {
  watch.finish();
  const doc = frame.contentDocument;
  const guide = {print:'.pbR99LabIntro',gallery:'.clientGalleryIntro',store:'.pbR96StoreChooserHead'}[panel.dataset.panel];
  let observer, timer;
  function show() {
    observer?.disconnect();
    clearTimeout(timer);
    if (frame.contentDocument !== doc) return;
    loading.hidden = true;
    if (!panel.hidden) {
      schedule();
      if (!panel.pb2280Loaded) fadeWorkspace(panel);
    }
    panel.pb2280Loaded = true;
  }
  if (!document.getElementById('pb2285Paint') || doc.querySelector(guide)?.offsetHeight) return show();
  observer = new MutationObserver(() => {
    if (doc.querySelector(guide)?.offsetHeight) show();
  });
  observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
  timer = setTimeout(show, 2500);
}

// Capture only the visible primary row and guide. Never replay markup, links,
// form fields, handlers or credentials from the outgoing document.
function installGuideRestore() {
  const selectors = {
    gallery: '.clientGalleryIntro:not([open])',
    print: '.pbR99LabIntro',
    store: '.pbR96StoreChooserHead'
  };
  addEventListener('beforeunload', () => {
    try {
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
        const text = el.matches('.pb1124Exit') ? '⏻' : el.childElementCount ? '' : el.innerText;
        boxes.push({text, left:r.left+offsetX, top:r.top+offsetY, width:r.width, height:r.height,
          center:el.matches('button'), style});
      }
      capture(chrome,0,0);
      for (const el of chrome.querySelectorAll('.photographerHeaderIdentity :is(button,h1,small,p),.pb1126MainNav > *,.pb1124PrimaryActions > button'))
        capture(el,0,0);
      const split = boxes.length;
      for (const el of [guide,...guide.querySelectorAll('h1,h2,p,summary strong,summary .pb1159IntroPreview')])
        capture(el,bounds.left,bounds.top);
      if (split > 1 && boxes.length > split+1) sessionStorage.setItem('pb2285-paint',JSON.stringify({
        panel:selected, width:innerWidth, boxes, split, time:Date.now(),
        path:location.pathname, bottom:bounds.top+rect.bottom
      }));
    } catch { /* The browser may already have detached the frame. */ }
  });
  return () => {
    const cover = document.getElementById('pb2285Paint');
    if (!cover) return;
    const panel = panels.get(selected);
    if (!panel || selected !== cover.dataset.panel) return cover.remove();
    const loading = panel.querySelector('.pb1126Loading');
    function check() {
      if (!cover.isConnected || panel.hidden || selected !== cover.dataset.panel ||
          loading.querySelector('button') || (loading.hidden && chrome?.isConnected &&
          chrome.querySelector('.pb1126MainNav [aria-current="page"]'))) {
        cover.remove();
        return;
      }
      requestAnimationFrame(check);
    }
    check();
  };
}

function paintProperties() {
  return ['color','fontFamily','fontSize','fontWeight','lineHeight','textAlign',
    'borderRadius','border','borderBottom','backgroundColor','boxShadow','backgroundImage','whiteSpace'];
}

// Run synchronously before stylesheets, the application and the session request.
// The copy is inert and one-use. Rendering and navigation remain live underneath.
function firstPaint() {
  if (top !== window) return;
  try {
    const saved = JSON.parse(sessionStorage.getItem('pb2285-paint'));
    sessionStorage.removeItem('pb2285-paint');
    if (!saved || innerWidth < 821 || !location.pathname.startsWith('/photographer/') || saved.width !== innerWidth || saved.path !== location.pathname ||
        Date.now()-saved.time > 30000 || performance.getEntriesByType('navigation')[0]?.type !== 'reload' ||
        saved.panel !== new URLSearchParams(location.search).get('pbDesktopPanel')) return;
    const cover = document.createElement('div');
    cover.id = 'pb2285Paint';
    cover.dataset.panel = saved.panel;
    cover.inert = true;
    cover.setAttribute('aria-hidden','true');
    cover.style.cssText = 'position:fixed;inset:0 0 auto;z-index:2147483647;pointer-events:none;background:#eff4ff;overflow:hidden';
    cover.style.height = saved.bottom+'px';
    const shadow = cover.attachShadow({mode:'open'});
    for (const [i,box] of saved.boxes.entries()) {
      const el = document.createElement('div');
      el.style.cssText='all:initial;position:absolute;box-sizing:border-box;overflow:hidden;direction:rtl';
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
      shadow.append(el);
    }
    document.documentElement.append(cover);
    const clear = () => cover.remove();
    setTimeout(clear,10000);
    addEventListener('resize',()=>{if(innerWidth!==saved.width)clear()},{once:true});
    addEventListener('popstate',clear,{once:true});
    // The initial event can carry the literal string "undefined" before /me returns.
    const sessionChanged = e => {
      const role = e.detail?.labRole;
      if (location.pathname !== saved.path || (role && role !== 'undefined' && role !== 'customer')) clear();
    };
    addEventListener('photobridge-auth-session-changed',sessionChanged);
    setTimeout(()=>removeEventListener('photobridge-auth-session-changed',sessionChanged),10000);
  } catch { /* Normal startup remains available without session storage. */ }
}
const css = `@media(min-width:821px){
 html:has(> #pb2285Paint):is(.pb2282PanelBoot,.pb2281RestoringPrint)::after{display:none!important}
 html.pb1126Desktop.pb1126PanelOpen:is(.pb2282PanelBoot,.pb2281RestoringPrint):has(#pb1126DesktopHeader .pb1126MainNav [aria-current="page"]):has(.pb1126ContentPanel:is([data-panel=print],[data-panel=gallery],[data-panel=store]):not([hidden]))::after{display:none!important}
}
@media(min-width:821px) and (prefers-reduced-motion:no-preference){
 .pb1126ContentPanel:is([data-panel=print],[data-panel=gallery],[data-panel=store])>.pb1126Loading:not([hidden]):not(:has(button))::before{
 content:"";position:absolute;top:calc(50% - 32px);width:80px;height:3px;border-radius:4px;
 background:linear-gradient(90deg,#dbeafe,#2563eb,#dbeafe);background-size:200% 100%;animation:pb2284Progress 1s linear infinite}
 @keyframes pb2284Progress{to{background-position:200% 0}}
}`;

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
  const helpers = [paintProperties, installGuideRestore, panelLoadWatch, revealWorkspace].join('\n');
  source = once(source,'function fadeWorkspace(panel)',helpers+
    '\n let restoreGuide=installGuideRestore();\n function fadeWorkspace(panel)');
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
update('index.html', html => once(once(once(html,'<head>', '<head><script id="pb2285Boot">(()=>{'+paintProperties.toString()+';('+firstPaint.toString()+')()})()</script>'),'&secondaryOwner=r2283','&stableGuide=r2285&secondaryOwner=r2283'),
  '</head>', '<style id="pb2284Guides">'+css+'</style></head>'));
