import fs from 'node:fs';
import zlib from 'node:zlib';

// Keep the cover until the guide actually exists. A load event alone can
// precede the application's first render. Bound the wait for alternate views.
function workspaceReady(doc,key,expectChooser) {
  if (!doc?.body) return false;
  const visible = el => !!el?.offsetHeight && doc.defaultView.getComputedStyle(el).visibility!=='hidden' && doc.defaultView.getComputedStyle(el).display!=='none';
  if (key==='print') {
    const chooser=doc.querySelector('#pbR99LabChooser');
    if (expectChooser || visible(chooser))
      return visible(chooser) && chooser.hasAttribute('data-pb2248-ready') && visible(chooser.querySelector('.pbR99LabIntro'));
    return visible(doc.querySelector('.photographerPrintModeNav')) &&
      !!doc.querySelector('main.photographerMain.photographerPrintWorkspace>.photographerRolePageScrollArea')?.children.length &&
      !doc.documentElement.classList.contains('pbR100F37LabEnterBoot');
  }
  if (key==='gallery') {
    if ([...doc.querySelectorAll('.card.panel[role=status]')].some(el=>visible(el)&&/در حال (دریافت|بارگذاری)/.test(el.textContent))) return false;
    return [...doc.querySelectorAll('.clientGalleryManager,.clientGalleryListHead,.clientGalleryEmpty,.card.panel[role=status] button')].some(visible);
  }
  if (key==='store') {
    if (doc.body.classList.contains('pbR96ChoosingStore'))
      return !!doc.querySelector('#storeChooserListR96')?.childElementCount && visible(doc.querySelector('.pbR96StoreChooserHead'));
    return [...doc.querySelectorAll('.pbR96StoreChooserHead,#frameCustomerNav,#pbR1123StoreDesktopNav')].some(visible);
  }
  return true;
}
function desktopLoadWatch(frame,loading) {
  let timer;
  const finish=()=>clearTimeout(timer);
  const start=url=>{
    finish();
    const panel=frame.parentElement;
    if(panel){panel.pb2289Phase='waiting';panel.pb2289Document=null;panel.pb2289Started=performance.now();}
    loading.textContent='در حال دریافت…';
    loading.hidden=false;
    timer=setTimeout(()=>{
      if (!frame.isConnected || loading.hidden) return;
      if(panel)panel.pb2289Phase='error';
      loading.textContent='دریافت این بخش طول کشید.';
      const retry=document.createElement('button');
      retry.type='button';retry.textContent='تلاش دوباره';retry.onclick=()=>start(url);loading.append(retry);
      schedule();
    },20000);
    frame.src=url;
  };
  return {start,finish};
}
function revealWorkspace(panel, frame, loading, watch) {
  const doc = frame.contentDocument;
  const key = panel.dataset.panel;
  if (!doc?.body) return;
  if (panel.pb2289Document===doc && ['ready','waiting'].includes(panel.pb2289Phase)) return;
  panel.pb2289Document=doc;
  panel.pb2289Phase='waiting';
  const expectChooser=key==='print' && new URLSearchParams(doc.defaultView.location.search).get('pbLabChooser')==='1';
  const cover=document.getElementById('pb2285Paint');
  const min=matchMedia('(prefers-reduced-motion:reduce)').matches?0:2300;
  let visibleSince=panel.hidden?null:performance.now(), stableSince=0;
  const current=()=>frame.isConnected&&frame.contentDocument===doc&&panel.pb2289Document===doc;
  const show=()=>{
    if(!current())return;
    panel.pb2289Phase='ready';
    watch.finish();
    loading.hidden=true;
    installSharedFooter(doc);
    if (!panel.hidden) {
      schedule();
      if(!panel.pb2280Loaded && !document.getElementById('pb2285Paint')){
        fadeWorkspace(panel);
        if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
          const guide=doc.querySelector({print:'.pbR99LabIntro',gallery:'.clientGalleryIntro',store:'.pbR96StoreChooserHead'}[key]);
          guide?.animate([{opacity:0},{opacity:1}],{duration:240,easing:'ease-out'}).finished.then(()=>window.pb2290SaveShell?.(true),()=>{});
        }
      }
    }
    panel.pb2280Loaded=true;
    if(!panel.hidden)requestAnimationFrame(()=>window.pb2290SaveShell?.(true));
  };
  if(!['print','gallery','store'].includes(key))return show();
  // Only the first reveal is gated; subsequent genuine iframe navigations
  // are handled by their own workspace, not a second outer splash.
  const already=panel.pb2280Loaded;
  if(already && !cover && loading.hidden)return show();
  function inspect(){
    if(!current()||panel.pb2289Phase==='error')return;
    const now=performance.now();
    if(!panel.hidden && visibleSince===null)visibleSince=now;
    if(workspaceReady(doc,key,expectChooser)){
      if(!stableSince)stableSince=now;
      const began=cover?.pb2289Started??visibleSince??now;
      if(now-stableSince>=150 && (panel.hidden||already||now-began>=min))return show();
    }else stableSince=0;
    requestAnimationFrame(inspect);
  }
  inspect();
}
function installSharedFooter(doc) {
  if (!document.getElementById('pb2289Footer')) {
    const footer=document.createElement('footer');
    footer.id='pb2289Footer';
    footer.textContent='Powered by PhotoBridge';
    document.body.append(footer);
  }
  if (!doc?.body) return;
  // Hide only the identical attribution inside an embedded workspace.
  const match=el=>/^powered\s+by\s+photobridge[.!]?$/i.test(el?.textContent?.trim().replace(/\s+/g,' '));
  for (const el of doc.querySelectorAll('footer,small,p,div,span,a')) {
    if(!match(el)||match(el.parentElement))continue;
    el.style.setProperty('display','none','important');
  }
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
function shellCacheKey(key,search=location.search) {
  const view=key==='print'?(new URLSearchParams(search).get('pbDesktopPrintView')||'chooser'):'main';
  return 'pb2290-shell:'+key+':'+view;
}
function clearShellCache() {
  try {
    for(let i=sessionStorage.length-1;i>=0;i--){
      const k=sessionStorage.key(i);
      if(k?.startsWith('pb2290-shell:')||k==='pb2285-paint')sessionStorage.removeItem(k);
    }
  }catch{}
}
function installGuideRestore() {
  const selectors = {
    gallery: '.clientGalleryIntro',
    print: '.pbR99LabIntro',
    store: '.pbR96StoreChooserHead'
  };
  let lastSave=0, cacheAllowed=true;
  function saveShell(force=false) {
    try {
      if(!cacheAllowed||(!force && performance.now()-lastSave<1000))return;
      if (document.getElementById('pb2285Paint')) return;
      const panel = panels.get(selected);
      if (!panel || panel.hidden || !Object.hasOwn(selectors, selected) || !chrome?.isConnected) return;
      if(chrome.querySelector('.pb1126MainNav [aria-current="page"]')?.dataset.pb1126Kind!==selected||Number(getComputedStyle(chrome).opacity)<.99)return;
      const loading=panel.querySelector('.pb1126Loading');
      const frame = panel.querySelector('iframe');
      const guide = frame.contentDocument?.querySelector(selectors[selected]);
      const rect = guide?.getBoundingClientRect();
      let guideVisible=loading.hidden && !!rect?.width && !!rect.height && rect.top>=0 && rect.height<=Math.min(600,innerHeight*.8);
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
      if(split>1){
        const header=boxes.slice(0,split);
        sessionStorage.setItem('pb2290-shell:header',JSON.stringify({panel:selected,width:innerWidth,boxes:header,split,time:Date.now(),bottom:chrome.getBoundingClientRect().bottom,viewportHeight:innerHeight,viewportWidth:document.documentElement.clientWidth}));
      }
      if(guideVisible)for (const el of [guide,...guide.querySelectorAll('h1,h2,p,summary strong,summary .pb1159IntroPreview,summary .pb1159IntroMore')])
        capture(el,bounds.left,bounds.top);
      guideVisible=guideVisible&&boxes.length>split;
      if(split<2)return;
      const cacheKey=shellCacheKey(selected);
      const prior=JSON.parse(sessionStorage.getItem(cacheKey)||'null');
      if(!loading.hidden && prior?.boxes?.length>prior.split && prior.width===innerWidth)return;
      if(!guideVisible && prior?.boxes?.length>prior.split && prior.width===innerWidth &&
          (selected!=='print'||new URLSearchParams(location.search).get('pbDesktopPrintView')!=='lab'))return;
      const value=JSON.stringify({
        panel:selected,width:innerWidth,boxes,split,time:Date.now(),
        bottom:guideVisible?bounds.top+rect.bottom:chrome.getBoundingClientRect().bottom,
        viewportHeight:innerHeight,viewportWidth:document.documentElement.clientWidth
      });
      sessionStorage.setItem(cacheKey,value);
      lastSave=performance.now();
    } catch { /* A detached frame or unavailable storage must not block navigation. */ }
  }
  window.pb2290SaveShell=saveShell;
  addEventListener('beforeunload',()=>saveShell(true));
  addEventListener('pagehide',()=>saveShell(true));
  document.addEventListener('click',e=>{if(e.target?.closest?.('.pb1124Exit,.headerLogoutBtn,.mobileHeaderPower')){cacheAllowed=false;clearShellCache();}},true);
  addEventListener('photobridge-auth-session-changed',e=>{
    const role=e.detail?.labRole;
    if(role&&role!=='undefined'&&role!=='customer'){cacheAllowed=false;clearShellCache();}else if(role==='customer')cacheAllowed=true;
  });
  return () => {
    const cover = document.getElementById('pb2285Paint');
    if (!cover) return;
    const panel = panels.get(selected);
    if (!panel || selected !== cover.dataset.panel) return cover.remove();
    const loading = panel.querySelector('.pb1126Loading');
    const expected = cover.shadowRoot.querySelector('[data-guide]')?.getBoundingClientRect();
    let aligned = 0, readySince = 0;
    function check() {
      if (!cover.isConnected || panel.hidden || selected !== cover.dataset.panel ||
          loading.querySelector('button')) {
        document.documentElement.classList.remove('pb2282PanelBoot','pb2281RestoringPrint');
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
        const ready = (!expected || contentReady) && Number(frameStyle.opacity)>=.99 && frameStyle.visibility==='visible' && indicatorReady && (!expected || (rect && Math.abs(bounds.top+rect.top-expected.top)<1 &&
          Math.abs(bounds.left+rect.left-expected.left)<1 && Math.abs(rect.height-expected.height)<1));
        // A changed layout or a different destination must not stall a ready panel.
        if (!readySince) readySince = performance.now();
        aligned = ready ? aligned+1 : 0;
        const alternate = frame.contentDocument?.querySelector('.clientGalleryManager,.card.panel[role=status] button,.photographerPrintModeNav,#frameCustomerNav');
        if (panel.pb2289Phase==='ready' && (aligned >= 3 || (!expected && Number(frameStyle.opacity)>=.99) || (Number(frameStyle.opacity)>=.99 && performance.now()-readySince > 1800))) {
          document.documentElement.classList.remove('pb2282PanelBoot','pb2281RestoringPrint');
          // Fade the already running logo without restarting SVG animations or
          // blending two headers. The live controls are usable in this frame.
          if (matchMedia('(prefers-reduced-motion:reduce)').matches) {cover.remove();saveShell(true);}
          else {
            const shadow=cover.shadowRoot;
            cover.style.background='transparent';
            const curtain=shadow.querySelector('[data-curtain]');
            const stage=shadow.querySelector('.stage');
            stage.animate([{opacity:1},{opacity:0}],{duration:260,fill:'forwards'});
            const motion=(curtain||cover).animate([{opacity:1},{opacity:0}],{duration:260,fill:'forwards',easing:'ease-out'});
            const done=()=>{cover.remove();saveShell(true);};
            motion.finished.then(done,done);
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
  const fontRules = mobile.split('\n').filter(line=>line.startsWith('@font-face')).map(line=>line.replace(/url\('([^']+)'\)/g,(url,path)=>{
    const file='dist/web'+path;
    return fs.existsSync(file)?"url('data:font/woff2;base64,"+fs.readFileSync(file).toString('base64')+"')":url;
  })).join('\n');
  const rules = mobile.split('\n').filter(line =>
    /^(#pb1838User|@keyframes pb1838|@media\(prefers-reduced-motion)/.test(line) ||
    /^#pbR1361MobileSplash (?:\.pb1838UserVector|\.ink|\[|path)/.test(line)
  ).join('\n').replaceAll('#pbR1361MobileSplash','.brand');
  return 'const brandMarkup='+JSON.stringify(svg).replaceAll('<','\\u003c')+
    ', brandRules='+JSON.stringify(fontRules+'\n'+rules)+';';
}

function addBrand(shadow,bottom,viewport) {
  const style = document.createElement('style');
  style.textContent = brandRules + `
    .stage{position:absolute;inset:var(--guide-end) 0 0;display:grid;place-items:center;direction:ltr}
    .brand{width:min(208px,35vw,32vh);flex:none;line-height:0;position:relative;isolation:isolate;--s-ink:#3b2e24;--s-gap:#eff4ff;--s-accent:#b97f35}
    .brand .pb1838UserVector{display:block;width:100%;height:auto;shape-rendering:geometricPrecision;text-rendering:geometricPrecision;position:relative;z-index:1}
    .brand::before{content:"";position:absolute;inset:-22% -15%;z-index:0;pointer-events:none;background:radial-gradient(ellipse at 50% 42%,rgba(185,127,53,.11),rgba(185,127,53,.035) 42%,transparent 72%);opacity:.75}
    @media(prefers-reduced-motion:no-preference){
      .brand [pathLength="1"]{animation-duration:.78s;animation-timing-function:cubic-bezier(.22,.61,.36,1)}
      #pb1838UsertowL,#pb1838UsertowR{animation-duration:.66s;animation-timing-function:cubic-bezier(.22,.61,.36,1)}
      .brand path[id^="pb1838Userblade"]{animation-duration:.76s;animation-timing-function:cubic-bezier(.22,.61,.36,1)}
      #pb1838Userword{animation-duration:.65s;animation-delay:.72s;animation-timing-function:cubic-bezier(.22,.61,.36,1)}
      #pb1838Usertag,#pb1838UserdotO,#pb1838UserdotI{animation-duration:.62s;animation-delay:.94s}
      #pb1838Usershine{animation:pb1838Shine 1.15s cubic-bezier(.4,0,.2,1) 1.15s infinite both}
      .brand::before{animation:pb2290WarmLight 2.3s ease-in-out infinite}
      @keyframes pb1838Letter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
      @keyframes pb1838Shine{0%{opacity:0;transform:translateX(0) skewX(-18deg)}20%{opacity:.42}78%{opacity:.42}100%{opacity:0;transform:translateX(1150px) skewX(-18deg)}}
      @keyframes pb2290WarmLight{0%,100%{opacity:.55}50%{opacity:.9}}
    }
    @media(prefers-reduced-motion:reduce){
      .brand::before,.brand *{animation:none!important;transition:none!important}
      .brand [pathLength="1"]{stroke-dashoffset:0}
      #pb1838Usershine{opacity:0}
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
  if (viewport) brand.style.width=Math.min(208,viewport.width*.35,viewport.height*.32)+'px';
  brand.innerHTML = brandMarkup;
  stage.append(brand);
  shadow.append(style,stage);
}

function panelBrand(panel,key) {
  installSharedFooter();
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
  if(typeof window.pb2287Brand==='function')window.pb2287Brand(shadow,key==='gallery'?132:0);
  else {const fallback=document.createElement('span');fallback.textContent='PhotoBridge';shadow.append(fallback);}
  panel.append(host);
}

// Run synchronously before stylesheets, the application and the session request.
// The copy is inert and one-use. Rendering and navigation remain live underneath.
function firstPaint() {
  if (top !== window) return;
  try {
    const key=new URLSearchParams(location.search).get('pbDesktopPanel');
    if(innerWidth<821||!location.pathname.startsWith('/photographer/')||!['print','gallery','store'].includes(key)||performance.getEntriesByType('navigation')[0]?.type!=='reload')return;
    let saved=JSON.parse(sessionStorage.getItem(shellCacheKey(key))||'null');
    const valid=s=>s&&s.width===innerWidth&&s.panel===key&&Array.isArray(s.boxes)&&Date.now()-s.time<12*60*60*1000;
    if(!valid(saved)){
      const legacy=JSON.parse(sessionStorage.getItem('pb2285-paint')||'null');
      const shared=JSON.parse(sessionStorage.getItem('pb2290-shell:header')||'null');
      if(valid(legacy))saved=legacy;
      else if(shared?.width===innerWidth&&Array.isArray(shared.boxes)&&Date.now()-shared.time<12*60*60*1000){
        saved={...shared,panel:key};
        const old=shared.boxes.find(b=>b.tab===shared.panel),next=shared.boxes.find(b=>b.tab===key);
        if(old&&next&&old!==next){
          for(const indicator of shared.boxes.filter(b=>b.indicator)){
            const inset=indicator.left-old.left;
            indicator.left=next.left+inset;indicator.width=Math.max(0,next.width-(old.width-indicator.width));
          }
          for(const prop of ['color','backgroundColor','backgroundImage','border','borderBottom','boxShadow']){
            const value=old.style[prop];old.style[prop]=next.style[prop];next.style[prop]=value;
          }
        }
      }else saved={panel:key,width:innerWidth,boxes:[],bottom:72,viewportWidth:document.documentElement.clientWidth,viewportHeight:innerHeight};
    }

    const cover = document.createElement('div');
    cover.id = 'pb2285Paint';
    cover.dataset.panel = saved.panel;
    cover.pb2289Started=performance.now();
    cover.inert = true;
    cover.setAttribute('aria-hidden','true');
    cover.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:#eff4ff;overflow:hidden';

    const shadow = cover.attachShadow({mode:'open'});
    const curtain=document.createElement('div');
    curtain.dataset.curtain='true';
    curtain.style.cssText='position:absolute;inset:0;background:#eff4ff';
    shadow.append(curtain);
    const fixedBackdrop=document.createElement('div');
    fixedBackdrop.style.cssText='position:absolute;inset:0 0 auto;height:'+ (saved.boxes.length?saved.bottom:0)+'px;background:#eff4ff';
    shadow.append(fixedBackdrop);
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
    addBrand(shadow,saved.bottom,{width:saved.viewportWidth||saved.width,height:(saved.viewportHeight||innerHeight)-24});
    const footer=document.createElement('div');footer.dataset.snapshot='true';footer.textContent='Powered by PhotoBridge';footer.style.cssText='position:absolute;inset:auto 0 0;height:24px;display:grid;place-items:center;background:#f7f8fc;color:#667085;font:11px Arial,sans-serif;direction:ltr';shadow.append(footer);
    // Reloading before the parser reaches body can skip beforeunload.
    // Keep this same short-lived snapshot until the live surface takes over.
    document.documentElement.append(cover);
    const clear = () => cover.remove();
    setTimeout(()=>{
      if(!cover.isConnected)return;
      document.documentElement.classList.remove('pb2282PanelBoot','pb2281RestoringPrint');
      clear();
    },30000);
    addEventListener('resize',()=>{if(innerWidth!==saved.width)clear()},{once:true});
    addEventListener('popstate',clear,{once:true});
    // The initial event can carry the literal string "undefined" before /me returns.
    const sessionChanged = e => {
      const role = e.detail?.labRole;
      if (!location.pathname.startsWith('/photographer/') || (role && role !== 'undefined' && role !== 'customer')) {clearShellCache();clear();}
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
 html.pb1126Desktop.pb1126PanelOpen .pb1126ContentPanel{bottom:24px!important}
 #pb2289Footer{display:none;position:fixed;inset:auto 0 0;height:24px;align-items:center;justify-content:center;z-index:2147483401;background:#f7f8fc;color:#667085;font:11px Arial,sans-serif;direction:ltr;pointer-events:none}
 html.pb1126Desktop.pb1126PanelOpen #pb2289Footer{display:flex}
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
  const helpers = [panelBrand, paintProperties, captureGraphic, shellCacheKey, clearShellCache, installGuideRestore, workspaceReady, desktopLoadWatch, installSharedFooter, revealWorkspace].join('\n');
  source = once(source,'function fadeWorkspace(panel)',helpers+
    '\n let restoreGuide=installGuideRestore();\n function fadeWorkspace(panel)');
  // The legacy print observer also runs before iframe load; do not let an
  // empty chooser dismiss the loading layer or re-cover an unchanged list.
  source = once(source,' function render(){',' function render(){requestAnimationFrame(()=>window.pb2290SaveShell?.());');
  source = once(source,'if(loader)loader.hidden=!transitioning;',
    "if(loader && !panel.pb2289Phase && !panel.pb2280Loaded)loader.hidden=false;");
  source = once(source,"host.append(chrome);document.body.append(host);","host.append(chrome);document.body.append(host);if(!document.getElementById('pb2285Paint')&&!matchMedia('(prefers-reduced-motion:reduce)').matches)chrome.animate([{opacity:0},{opacity:1}],{duration:240,easing:'ease-out'}).finished.then(()=>window.pb2290SaveShell?.(true),()=>{});");
  source = once(source,'panel.append(frame,loading);','panel.append(frame,loading);panelBrand(panel,key);');
  source = once(source,'panel.hidden=false;selected=key;',
    'panel.hidden=false;selected=key;restoreGuide?.();restoreGuide=null;requestAnimationFrame(()=>window.pb2290SaveShell?.(true));');
  source = once(source,"frame.addEventListener('load',()=>{try{const u=new URL(frame.contentWindow.location.href);",
    "const watch=desktopLoadWatch(frame,loading);frame.addEventListener('load',()=>{try{const u=new URL(frame.contentWindow.location.href);");
  source = once(source,'loading.hidden=true;if(!panel.hidden){schedule();if(!panel.pb2280Loaded)fadeWorkspace(panel)}panel.pb2280Loaded=true;',
    'revealWorkspace(panel,frame,loading,watch);');
  source = once(source,"frame.src='/photographer/gallery?pbDesktopContent=1&pbDesktopPanel=gallery';",
    "watch.start('/photographer/gallery?pbDesktopContent=1&pbDesktopPanel=gallery');");
  source = once(source,'frame.src=restorePrintView(', 'watch.start(restorePrintView(');
  return once(source,"'/photographer/orders/flow')+'?'+q;}","'/photographer/orders/flow')+'?'+q);}");
});
update('index.html', html => once(once(once(html,'<head>', '<head><script id="pb2285Boot">(()=>{'+logoSource(html)+addBrand.toString()+';window.pb2287Brand=addBrand;'+paintProperties.toString()+';'+shellCacheKey.toString()+';'+clearShellCache.toString()+';('+firstPaint.toString()+')()})()</script>'),'&secondaryOwner=r2283','&stableGuide=r2290&secondaryOwner=r2283'),
  '</head>', '<style id="pb2284Guides">'+css+'</style></head>'));
