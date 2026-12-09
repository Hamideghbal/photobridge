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

function patchPanel(source) {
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
    return once(html, '</head>', '<style id="pb2249MobileMotion">' + motionStyle + '</style></head>')
        .replace(/(?:index-UIRefine-v655-r84|photobridge-v904r99-lab-chooser|photobridge-r1106-mobile-store-panel)\.js\?[^"'<>\s]+/g,
            url => url + '&mobileTransitions=r2249');
}

function write(file, patch) {
    const data = Buffer.from(patch(fs.readFileSync(file, 'utf8')));
    fs.writeFileSync(file, data);
    if (fs.existsSync(file + '.br')) fs.writeFileSync(file + '.br', brotliCompressSync(data, {params:{[constants.BROTLI_PARAM_QUALITY]:5}}));
    if (fs.existsSync(file + '.gz')) fs.writeFileSync(file + '.gz', gzipSync(data));
}

const root = 'dist/web/';
write(root + 'assets/index-UIRefine-v655-r84.js', patchBundle);
write(root + 'photobridge-v904r99-lab-chooser.js', patchChooser);
write(root + 'photobridge-r1106-mobile-store-panel.js', patchPanel);
write(root + 'photobridge-v904r100f41-header-date-name-fit.js', patchAccountHeader);
write(root + 'index.html', patchHtml);
