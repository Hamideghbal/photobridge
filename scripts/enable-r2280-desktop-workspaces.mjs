import fs from 'node:fs';
import zlib from 'node:zlib';

const root = 'dist/web/';
const nav = 'photobridge-r1126-desktop-navigation.js';
const labs = 'photobridge-v904r99-lab-chooser.js';
function once(source, anchor, replacement) {
  if (source.split(anchor).length !== 2) throw Error('R2280 anchor: ' + anchor);
  return source.replace(anchor, () => replacement);
}
function fadeWorkspace(panel) {
  if (
    panel.hidden ||
    !['gallery', 'print', 'store'].includes(panel.dataset.panel) ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  const frame = panel.querySelector('iframe');
  if (!frame?.animate || !panel.querySelector('.pb1126Loading')?.hidden) return;
  const doc = frame.contentDocument;
  if (!doc?.head) return;
  // A frame load can precede React/data readiness. CSS also covers siblings
  // inserted later, without polling or fading the guide and frame together.
  const id = 'pb2284ContentMotion';
  doc.getElementById(id)?.remove();
  const style = doc.createElement('style');
  style.id = id;
  style.textContent = `@media(prefers-reduced-motion:no-preference){
    @keyframes pb2284Enter{from{opacity:.3;translate:0 6px}to{opacity:1;translate:0 0}}
    :is(.pbR99LabIntro,.pbR96StoreChooserHead,.clientGalleryIntro) ~ :not(style,script,[hidden]){
      animation:pb2284Enter 220ms cubic-bezier(.2,.7,.3,1)
    }
  }`;
  doc.head.append(style);
}
function navigation(source) {
  source = once(
    source,
    ' function open(key,push=true){',
    fadeWorkspace.toString() + '\n function open(key,push=true){',
  );
  source = once(
    source,
    "render();reveal(motionContent(panel.querySelector('iframe').contentDocument));",
    'render();fadeWorkspace(panel);',
  );
  // Only animate the first document load, not unrelated routes within the lab.
  source = once(
    source,
    'loading.hidden=true;schedule();if(!panel.hidden)requestAnimationFrame(()=>reveal(motionContent(frame.contentDocument)||frame));',
    'loading.hidden=true;if(!panel.hidden){schedule();if(!panel.pb2280Loaded)fadeWorkspace(panel)}panel.pb2280Loaded=true;',
  );
  // The new frame may still be about:blank. Do not wait for its native header.
  source = once(
    source,
    'const panel=preparePanel(key);',
    `const panel=preparePanel(key);
  if(chrome&&['gallery','print','store'].includes(key)){
   const nav=chrome.querySelector('.pb1126MainNav');
   for(const button of nav.querySelectorAll('[data-pb1126-kind]')){
    const active=button.dataset.pb1126Kind===key;
    button.classList.toggle('active',active);
    if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
   }
   nav.dataset.pb1132Active=key;
   requestAnimationFrame(()=>placeMainIndicator(nav));
  }`,
  );
  return source;
}
function chooser(source) {
  source = once(
    source,
    "if(mobileEntry()){document.documentElement.classList.add('pb2248LabSubmitting');pb2253LabFeedback(sel,true)}",
    "if(mobileEntry()){document.documentElement.classList.add('pb2248LabSubmitting');pb2253LabFeedback(sel,true)}else{sel.dataset.pb2253Label=sel.textContent;sel.textContent='در حال ورود…';sel.setAttribute('aria-busy','true')}",
  );
  const cover = "if(!mobileEntry())document.documentElement.classList.add('pbR100F37LabEnterBoot');";
  source = once(source, cover, '');
  source = once(source, 'await navigateLab(window,', cover + 'await navigateLab(window,');
  // A hidden desktop iframe has a visible document.visibilityState. Skip its directory poll.
  return once(
    source,
    'setInterval(()=>{if(!document.hidden&&isPrintRoute()',
    `setInterval(()=>{
    if(window.frameElement?.closest('.pb1126ContentPanel[hidden]')||running)return;
    if(!document.hidden&&isPrintRoute()`,
  );
}
function page(source) {
  // Confirmed lab handoff bypasses the chooser. Its speculative directory fetch is unused.
  source = once(
    source,
    '/* PB2114 labs frame prefetch */',
    `if(q.get('pbDesktopContent')==='1'&&q.get('pbEntryDone')==='lab'&&q.get('pbLabChooser')!=='1')return;
 /* PB2114 labs frame prefetch */`,
  );
  for (const asset of [nav, labs])
    source = once(source, 'src="/' + asset + '?', 'src="/' + asset + '?desktop=r2280&');
  return once(
    source,
    '</head>',
    `<style id="pb2280Desktop">
 @media(min-width:821px){
 html.pb1126Embedded.pb1310GalleryHome body #root main.photographerMain.pbFixedRoleHeader>.photographerRolePageScrollArea{padding-top:20px!important;scroll-padding-top:20px!important}
 #pbR99LabChooser button[data-select][aria-busy=true]{cursor:progress;opacity:1!important}
 #pbR99LabChooser button[data-select][aria-busy=true]::before{content:"";display:inline-block;width:12px;height:12px;border:2px solid currentColor;border-left-color:transparent;border-radius:50%;margin-inline-end:6px;vertical-align:middle}
 }
 @media(min-width:821px) and (prefers-reduced-motion:no-preference){
 #pbR99LabChooser button[data-select][aria-busy=true]::before{animation:pb2280Spin .75s linear infinite}
 @keyframes pb2280Spin{to{transform:rotate(360deg)}}
 }
 </style></head>`,
  );
}
for (const [file, patch] of [
  [nav, navigation],
  [labs, chooser],
  ['index.html', page],
]) {
  const path = root + file;
  const out = patch(fs.readFileSync(path, 'utf8'));
  if (file.endsWith('.js')) new Function(out);
  fs.writeFileSync(path, out);
  fs.writeFileSync(path + '.gz', zlib.gzipSync(out));
  fs.writeFileSync(path + '.br', zlib.brotliCompressSync(out));
}
