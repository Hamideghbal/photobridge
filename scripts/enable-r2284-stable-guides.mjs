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
  if (!panel.querySelector('.pb2284Guide') || doc.querySelector(guide)?.offsetHeight) return show();
  observer = new MutationObserver(() => {
    if (doc.querySelector(guide)?.offsetHeight) show();
  });
  observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
  timer = setTimeout(show, 2500);
}

// Only the public instructions are reusable. Identity, wallet, permissions
// and interactive controls always come from the live session.
function installGuideRestore() {
  const key = 'pb2284-guide';
  const selectors = {
    gallery: '.clientGalleryIntro:not([open])',
    print: '.pbR99LabIntro',
    store: '.pbR96StoreChooserHead'
  };
  const styles = ['color','fontFamily','fontSize','fontWeight','lineHeight','textAlign',
    'borderRadius','border','backgroundColor','boxShadow','backgroundImage'];
  function save() {
    try {
      sessionStorage.removeItem(key);
      const panel = panels.get(selected);
      if (!panel || panel.hidden || !Object.hasOwn(selectors, selected) ||
          !panel.querySelector('.pb1126Loading').hidden) return;
      const frame = panel.querySelector('iframe');
      const doc = frame.contentDocument;
      const guide = doc?.querySelector(selectors[selected]);
      const rect = guide?.getBoundingClientRect();
      if (!rect?.width || rect.top < 0 || rect.height > 180) return;
      const boxes = [];
      for (const el of [guide, ...guide.querySelectorAll('h1,h2,p,summary strong,summary .pb1159IntroPreview')]) {
        const r = el.getBoundingClientRect();
        const css = doc.defaultView.getComputedStyle(el);
        if (!r.width || !r.height || css.visibility === 'hidden') continue;
        boxes.push({
          text: el === guide ? '' : el.innerText,
          left: r.left, top: r.top, width: r.width, height: r.height,
          style: Object.fromEntries(styles.map(name => [name, css[name]]))
        });
      }
      if (boxes.length > 1) sessionStorage.setItem(key, JSON.stringify({
        panel: selected, width: innerWidth, boxes, time: Date.now()
      }));
    } catch { /* Storage or the departing frame may be unavailable. */ }
  }
  addEventListener('pagehide', save);
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    if (!saved || saved.width !== innerWidth || Date.now()-saved.time > 60000 ||
        performance.getEntriesByType('navigation')[0]?.type !== 'reload' ||
        saved.panel !== new URLSearchParams(location.search).get('pbDesktopPanel') ||
        !Object.hasOwn(selectors, saved.panel)) return;
    const preview = document.createElement('div');
    preview.className = 'pb2284Guide';
    preview.setAttribute('aria-hidden','true');
    for (const box of saved.boxes) {
      const el = document.createElement('div');
      el.textContent = box.text;
      for (const name of styles) {
        const value = box.style[name];
        if (name !== 'backgroundImage' || /^linear-gradient\([\d.,% ()a-z-]+\)$/.test(value) && !value.includes('url'))
          el.style[name] = value;
      }
      for (const prop of ['left','top','width','height']) el.style[prop] = box[prop]+'px';
      preview.append(el);
    }
    return () => {
      const panel = panels.get(saved.panel);
      if (!panel || panel.hidden || panel.querySelector('.pb1126Loading').hidden) return;
      panel.append(preview);
      const observer = new MutationObserver(() => {
        if (panel.hidden || panel.querySelector('.pb1126Loading').hidden) {
          observer.disconnect();
          preview.remove();
        }
      });
      observer.observe(panel,{attributes:true,subtree:true,attributeFilter:['hidden']});
    };

  } catch { /* Use the normal loader. */ }
}

const css = `@media(min-width:821px){
 html.pb1126Desktop.pb1126PanelOpen:is(.pb2282PanelBoot,.pb2281RestoringPrint):has(#pb1126DesktopHeader .pb1126MainNav [aria-current="page"]):has(.pb1126ContentPanel:is([data-panel=print],[data-panel=gallery],[data-panel=store]):not([hidden]))::after{display:none!important}
 .pb2284Guide{position:absolute;inset:0;pointer-events:none;z-index:6;overflow:hidden}
 .pb2284Guide>div{position:absolute;box-sizing:border-box;overflow:hidden;margin:0;padding:0;direction:rtl}
 .pb1126ContentPanel:has(>.pb2284Guide)>.pb1126Loading{padding-top:150px;box-sizing:border-box}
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
  const helpers = [installGuideRestore, panelLoadWatch, revealWorkspace].join('\n');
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
update('index.html', html => once(once(html,'&secondaryOwner=r2283','&stableGuide=r2284&secondaryOwner=r2283'),
  '</head>', '<style id="pb2284Guides">'+css+'</style></head>'));
