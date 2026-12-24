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
    if (visible(doc.querySelector('#authNeeded'))) return true;
    if (doc.body.classList.contains('pbR96ChoosingStore'))
      return !!doc.querySelector('#storeChooserListR96')?.childElementCount && visible(doc.querySelector('#storeChooserListR96'));
    return [...doc.querySelectorAll('.pbR96StoreChooserHead,#frameCustomerNav,#pbR1123StoreDesktopNav')].some(visible);
  }
  return true;
}
function desktopLoadWatch(frame,loading) {
  let timer=null,target='',attempt=0,done=false;
  const store=()=>frame.parentElement?.dataset?.panel==='store'&&typeof window!=='undefined'&&!!window.photoBridgeQueue;
  const stop=()=>{done=true;if(timer!==null)clearTimeout(timer);timer=null;if(store())window.removeEventListener('online',reconnect)};
  const retry=()=>{
    if(!store()||done||!frame.isConnected)return stop();
    if(!navigator.onLine){timer=null;return}
    if(timer!==null)clearTimeout(timer);
    timer=setTimeout(()=>{
      timer=null;
      if(!frame.isConnected||done)return stop();
      // Once the document has booted, its own scoped API retry owns recovery.
      try{if(frame.contentDocument?.querySelector('#storeChooserListR96'))return stop()}catch{}
      if(!navigator.onLine)return;
      frame.src=target;retry();
    },Math.min(30000,8000*2**Math.min(attempt++,2)));
  };
  const reconnect=()=>{if(!done&&frame.isConnected){try{if(frame.contentDocument?.querySelector('#storeChooserListR96'))return stop()}catch{}frame.src=target;retry()}};
  const start=url=>{
    const panel=frame.parentElement;
    if(panel){panel.pb2289Phase='waiting';panel.pb2289Document=null;panel.pb2289Started=performance.now();}
    loading.textContent='در حال دریافت…';loading.hidden=false;
    target=url;done=false;attempt=0;frame.src=url;
    if(store()){window.addEventListener('online',reconnect);retry()}
  };
  return {start,finish:stop};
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
      if(!panel.pb2280Loaded && !document.getElementById('pb2285Paint'))fadeWorkspace(panel);
      syncSharedGuide();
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
    if(!current())return;
    const now=performance.now();
    if(!panel.hidden && visibleSince===null)visibleSince=now;
    if(key==='store'&&window.photoBridgeQueue&&now-(panel.pb2289Started??visibleSince??now)>25000)return show();
    if(workspaceReady(doc,key,expectChooser)){
      if(!stableSince)stableSince=now;
      const began=cover?.pb2289Started??visibleSince??now;
      if(now-stableSince>=150 && (panel.hidden||already||now-began>=min))return show();
    }else stableSince=0;
    requestAnimationFrame(inspect);
  }
  inspect();
}
function guideDefaults(key) {
  return {
    print:['انتخاب لابراتوار','لابراتواری را که می‌خواهی برای چاپ استفاده کنی انتخاب کن.',''],
    gallery:['راهنمای گالری مشتری','برای هر مشتری گالری خصوصی بساز تا عکس‌ها را انتخاب کند و سفارش چاپ یا تأیید روتوش را آنلاین انجام دهد.',''],
    store:['انتخاب فروشگاه','فروشگاهی که می‌خواهید وارد آن شوید انتخاب کنید.','']
  }[key];
}
// Resolve the text once per tab activation. Frame boot, React rerenders and
// native guide reattachment may update the cache, never replay the transition.
function guideCopyCache(key,values) {
  try {
    const cacheKey='pb2290-shell:copy:'+key;
    if(values){const json=JSON.stringify(values);if(sessionStorage.getItem(cacheKey)!==json)sessionStorage.setItem(cacheKey,json);return values;}
    const cached=JSON.parse(sessionStorage.getItem(cacheKey)||'null');
    if(Array.isArray(cached)&&cached.length===3&&cached.every(v=>typeof v==='string'))return cached;
  }catch{}
  return null;
}
function setGuideCopy(card,key,values) {
  const copy=card.firstElementChild;
  const title=copy.querySelector('h2'),description=copy.querySelector('p'),more=copy.querySelector('button');
  const signature=JSON.stringify([key,...values]);
  const from=Number(getComputedStyle(copy).opacity)||0;
  card.pbFade?.cancel();
  card.dataset.copy=signature;
  const apply=()=>{
    title.textContent=values[0];description.textContent=values[1];more.textContent=values[2];
    more.hidden=!values[2];
    more.disabled=!card.pbNative;
    card.pbDisplayedKey=key;
  };
  if(!title.textContent||card.pbDisplayedKey===key||document.getElementById('pb2285Paint')||matchMedia('(prefers-reduced-motion:reduce)').matches){
    apply();
    return;
  }
  // One outgoing/incoming sequence per activation; no replay when data arrives.
  const out=copy.animate([{opacity:from},{opacity:0}],{duration:100,easing:'ease-in',fill:'forwards'});
  card.pbFade=out;
  out.finished.then(()=>{
    if(card.dataset.copy!==signature||card.pbRequestedKey!==key)return;
    apply();out.cancel();
    card.pbFade=copy.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});
    card.pbFade.finished.then(()=>window.pb2290SaveShell?.(true),()=>{});
  },()=>{});
}
function syncSharedGuide() {
  const key=selected, defaults=guideDefaults(key);
  let card=document.getElementById('pb2291Guide');
  const panel=panels.get(key), frame=panel?.querySelector('iframe');
  const doc=frame?.contentDocument, loading=panel?.querySelector('.pb1126Loading');
  const selector={print:'.pbR99LabIntro',gallery:'.clientGalleryIntro',store:'.pbR96StoreChooserHead'}[key];
  const native=selector&&doc?.querySelector(selector);
  const rect=native?.getBoundingClientRect();
  const nativeVisible=!!rect?.width&&!!rect.height&&doc.defaultView.getComputedStyle(native).display!=='none'&&doc.defaultView.getComputedStyle(native).visibility!=='hidden';
  const restore=()=>{
    if(card?.pbNative){card.pbNative.removeAttribute('data-pb2291-covered');card.pbNative=null;}
  };
  const hide=()=>{
    restore();
    if(card)card.hidden=true;
    document.documentElement.classList.remove('pb2291GuideActive');
  };
  if(document.documentElement.classList.contains('pb1635SettingsOpen')||!defaults||!panel||panel.hidden||!chrome?.isConnected){
    if(card&&!defaults){card.pbRequestedKey=null;card.pbResolved=false;card.pbFade?.cancel();}
    return hide();
  }
  // A gallery editor lives inside the iframe, but the shared guide is in
  // the outer document. It must never overlay the creation modal or manager.
  if(key==='gallery'&&doc?.querySelector('.clientGalleryCreateForm,.pb1112CreateDialog,.clientGalleryManager'))return hide();
  const ready=!!loading?.hidden;
  if(key==='store'&&ready&&doc?.querySelector('#authNeeded')?.offsetHeight)return hide();
  if(!nativeVisible&&ready&&((key==='print'&&doc?.querySelector('.photographerPrintModeNav'))||
    (key==='store'&&doc?.querySelector('#frameCustomerNav,#pbR1123StoreDesktopNav')&&!doc.body.classList.contains('pbR96ChoosingStore'))))return hide();
  if(doc&&!doc.pb2291Scroll){
    doc.pb2291Scroll=true;
    doc.addEventListener('scroll',()=>{if(selected===key)schedule()},true);
    doc.addEventListener('toggle',()=>{if(selected===key)schedule()},true);
  }
  // An intentional expansion or scrolling is not a tab switch.
  if(nativeVisible&&(native.matches('details[open]')||rect.top<8))return hide();
  if(!card){
    card=document.createElement('section');card.id='pb2291Guide';
    card.setAttribute('aria-label','راهنمای بخش');
    const copy=document.createElement('div');copy.className='pb2291Copy';
    const title=document.createElement('h2'),description=document.createElement('p'),more=document.createElement('button');
    more.type='button';more.hidden=true;
    copy.append(title,description,more);card.append(copy);document.body.append(card);
    more.onclick=()=>{card.pbNative?.querySelector('summary')?.click();schedule();};
  }
  card.hidden=false;
  document.documentElement.classList.add('pb2291GuideActive');
  if(card.pbNative!==native)restore();
  const copy=card.firstElementChild, title=copy.querySelector('h2'),description=copy.querySelector('p'),more=copy.querySelector('button');
  let actual=null;
  if(nativeVisible){
    const heading=native.querySelector('h1,h2,summary strong');
    const detail=native.querySelector('.pb1159IntroPreview,p');
    const action=native.querySelector('summary .pb1159IntroMore');
    if(ready)actual=[heading?.textContent?.trim()||defaults[0],detail?.textContent?.trim()||defaults[1],action?.textContent?.trim()||''];
    if(ready&&card.pbNative!==native){
      if(!doc.getElementById('pb2291GuideMask')){
        const style=doc.createElement('style');style.id='pb2291GuideMask';
        style.textContent='[data-pb2291-covered]{clip-path:inset(100%)!important}';
        doc.head?.append(style);
      }
      native.setAttribute('data-pb2291-covered','');
      card.pbNative=native;
    }
  }
  if(actual)guideCopyCache(key,actual);
  more.disabled=!card.pbNative||card.pbDisplayedKey!==key;
  if(card.pbRequestedKey!==key){
    card.pbRequestedKey=key;
    card.pbResolved=false;
    // An interrupted outgoing transition must not commit an older tab.
    if(card.pbFade?.playState==='running')card.pbFade.cancel();
  }
  if(card.pbResolved)return;
  // Cached copy is available synchronously after a reload; for a genuinely
  // new tab keep the previous text until the authoritative guide is ready.
  const values=actual||guideCopyCache(key);
  if(!values){
    if(!title.textContent){setGuideCopy(card,key,defaults);}
    return;
  }
  card.pbResolved=true;
  setGuideCopy(card,key,values);
}
function installSharedFooter(doc) {
  if (!document.getElementById('pb2289Footer')) {
    const footer=document.createElement('footer');
    footer.id='pb2289Footer';
    const prefix=document.createElement('span'),brand=document.createElement('b');prefix.textContent='Powered by ';brand.textContent='PhotoBridge';footer.append(prefix,brand);
    document.body.append(footer);
  }
  if (!doc?.body) return;
  if(doc===document){if(window.photoBridgeQueue)for(const el of doc.querySelectorAll('#root .productFooter'))if(/^powered\s+by\s+photobridge[.!]?$/i.test(el.textContent.trim().replace(/\s+/g,' ')))el.style.setProperty('display','none','important');return;}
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
      const currentCopy=document.querySelector('#pb2291Guide:not([hidden]) .pb2291Copy');
      const currentCard=currentCopy?.parentElement;
      if(currentCopy&&(Number(getComputedStyle(currentCopy).opacity)<.99||currentCard.pbDisplayedKey!==selected||!currentCard.pbResolved))return;
      const panel = panels.get(selected);
      if (!panel || panel.hidden || !Object.hasOwn(selectors, selected) || !chrome?.isConnected) return;
      if(chrome.querySelector('.pb1126MainNav [aria-current="page"]')?.dataset.pb1126Kind!==selected||Number(getComputedStyle(chrome).opacity)<.99)return;
      const loading=panel.querySelector('.pb1126Loading');
      const frame = panel.querySelector('iframe');
      const shared=document.getElementById('pb2291Guide');
      const guide = shared&&!shared.hidden?shared:frame.contentDocument?.querySelector(selectors[selected]);
      const rect = guide?.getBoundingClientRect();
      let guideVisible=(guide===shared||loading.hidden) && !!rect?.width && !!rect.height && rect.top>=0 && rect.height<=Math.min(600,innerHeight*.8);
      const bounds = guide===shared?{left:0,top:0}:frame.getBoundingClientRect();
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
      if(guideVisible)for (const el of [guide,...guide.querySelectorAll('h1,h2,p,summary strong,summary .pb1159IntroPreview,summary .pb1159IntroMore,.pb2291Copy button:not([hidden])')])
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
    if (!panel || selected !== cover.dataset.panel || cover.pb2291Watching) return;
    cover.pb2291Watching=true;
    const loading = panel.querySelector('.pb1126Loading');
    const expected = cover.shadowRoot.querySelector('[data-guide]')?.getBoundingClientRect();
    let aligned = 0, readySince = 0;
    function check() {
      if (!cover.isConnected || panel.hidden || selected !== cover.dataset.panel) {
        document.documentElement.classList.remove('pb2282PanelBoot','pb2281RestoringPrint');
        cover.remove();
        return;
      }
      const nav = chrome?.querySelector('.pb1126MainNav');
      const complete = nav?.querySelector('[aria-current="page"]')?.dataset.pb1126Kind===selected &&
        ['print','gallery','store'].every(k=>nav.querySelector('[data-pb1126-kind="'+k+'"]')?.offsetWidth);
      if (loading.hidden && complete) {
        const frame = panel.querySelector('iframe');
        const shared=document.getElementById('pb2291Guide');
        const hasShared=shared&&!shared.hidden;
        const rect = hasShared?shared.getBoundingClientRect():frame.contentDocument?.querySelector(selectors[selected])?.getBoundingClientRect();
        const bounds = hasShared?{left:0,top:0}:frame.getBoundingClientRect();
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
      @keyframes pb1838Letter{from{opacity:0;transform:translateY(0)}to{opacity:1;transform:translateY(0)}}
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
  // R2355: native startup, refreshed shell and in-panel loaders share one
  // viewport anchor and one size. Guide/footer/iframe changes cannot move it.
  if (typeof navigator!=='undefined' && /PhotoBridgePhotographerDesktop\//.test(navigator.userAgent)) {
    stage.style.cssText='position:fixed;inset:auto;left:50%;top:50%;width:max-content;height:max-content;transform:translate(-50%,-50%);display:grid;place-items:center;direction:ltr;pointer-events:none;transition:none;animation:none';
    brand.style.width='min(208px,35vw,32vh)';
    // Keep an identical viewport box even when a panel acquires a containing block.
    if(shadow.host?.id==='pb2345StartupBrand'||shadow.host?.id==='pb2285Paint'){
      // Anchor startup before the first paint. Never switch from percentages
      // to measured coordinates when the document scrollbar appears.
      stage.style.cssText+=';left:50vw;top:50vh';
    }else if(typeof window!=='undefined'&&shadow.host){
      const pin=()=>{
        if(!stage.isConnected||!stage.getClientRects().length)return;
        stage.style.left=window.innerWidth/2+'px';stage.style.top=window.innerHeight/2+'px';
        const rect=stage.getBoundingClientRect();
        stage.style.left=(window.innerWidth-rect.left-rect.width/2)+'px';
        stage.style.top=(window.innerHeight-rect.top-rect.height/2)+'px';
      };
      const host=shadow.host;
      const resize=new ResizeObserver(pin);
      resize.observe(stage);
      const watch=new MutationObserver(()=>{
        if(!host.isConnected){watch.disconnect();resize.disconnect();window.removeEventListener('resize',pin)}
        else pin();
      });
      requestAnimationFrame(()=>{
        if(!host.isConnected){resize.disconnect();return}
        watch.observe(document.documentElement,{childList:true});
        if(host.parentElement!==document.documentElement){watch.observe(host.parentElement,{attributes:true,childList:true,attributeFilter:['hidden','class']});if(host.previousElementSibling)watch.observe(host.previousElementSibling,{attributes:true,attributeFilter:['hidden']});watch.observe(document.body,{childList:true})}
        window.addEventListener('resize',pin);pin();
      });
    }
    // A cold load can finish font loading after the first SVG layout.
    // Keep the native vector stable throughout, with just the light moving.
    style.textContent+=' .brand .pb1838UserVector *:not(#pb1838Usershine){animation:none!important;transition:none!important}.brand [pathLength="1"]{stroke-dashoffset:0!important}';
    // Keep desktop artwork still across the lab handoff. Preserve the light sweep.
    style.textContent+=' .brand :is(#pb1838UsertowL,#pb1838UsertowR,#pb1838Userword,path[id^="pb1838Userblade"]){transform:none!important;animation:pb2372Fade .4s ease both}@keyframes pb2372Fade{from{opacity:0}to{opacity:1}}';
  }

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
    guide.style.cssText = 'visibility:hidden;box-sizing:border-box;width:min(760px,calc(100% - 32px));height:112px;margin:20px auto 0;padding:16px 22px;display:grid;align-content:center;gap:6px;border-radius:22px;background:linear-gradient(120deg,#3868ff,#2948bd);color:white;direction:rtl;text-align:right;font:600 12px/1.6 Vazirmatn,Tahoma,sans-serif';
    guide.firstChild.style.fontSize = '20px';
    shadow.append(guide);
  }
  if(typeof window.pb2287Brand==='function')window.pb2287Brand(shadow,132);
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
      }else saved={panel:key,width:innerWidth,boxes:[],split:0,bottom:72,viewportWidth:document.documentElement.clientWidth,viewportHeight:innerHeight};
    }

    // The card's geometry is a shell constant, not an iframe dependency.
    // Even a reload immediately after a first tab switch can restore it.
    if(saved.boxes.length===saved.split && (key==='gallery'||(key==='print'&&new URLSearchParams(location.search).get('pbDesktopPrintView')!=='lab'))){
      const width=Math.min(760,innerWidth-32),left=(innerWidth-width)/2;
      const [title,description]=guideDefaults(key);
      const base={color:'white',fontFamily:'Vazirmatn,Tahoma,sans-serif',textAlign:'right',whiteSpace:'normal'};
      saved.boxes.push(
        {text:'',left,top:92,width,height:112,style:{...base,borderRadius:'22px',border:'1px solid rgba(255,255,255,.18)',backgroundImage:'linear-gradient(135deg, rgb(53, 104, 251) 0%, rgb(49, 91, 233) 48%, rgb(39, 72, 189) 100%)',boxShadow:'0 12px 28px rgba(49,94,251,.16)'}},
        {text:title,left:left+23,top:116,width:width-46,height:28,style:{...base,fontWeight:'900',fontSize:'20px',lineHeight:'28px'}},
        {text:description,left:left+23,top:148,width:width-46,height:38,style:{...base,fontWeight:'500',fontSize:'12px',lineHeight:'19px'}}
      );
      saved.bottom=204;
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
      if (i===0 && saved.split>0) el.dataset.header='true';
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
    const footer=document.createElement('div');footer.dataset.snapshot='true';footer.style.cssText='position:absolute;inset:auto 0 0;height:24px;display:flex;align-items:center;justify-content:center;gap:3px;background:#f7f8fc;color:#667085;font:11px Arial,sans-serif;direction:ltr';const prefix=document.createElement('span'),brand=document.createElement('b');prefix.textContent='Powered by';prefix.style.cssText='font-size:8px;color:#98a2b3';brand.textContent='PhotoBridge';footer.append(prefix,brand);shadow.append(footer);
    // Reloading before the parser reaches body can skip beforeunload.
    // Keep this same short-lived snapshot until the live surface takes over.
    document.documentElement.append(cover);
    const clear = () => cover.remove();
    // Do not tear down the refresh cover on elapsed time. The ready-panel
    // handoff owns removal, including for responses slower than 30 seconds.
    addEventListener('resize',()=>{if(innerWidth!==saved.width)clear()},{once:true});
    addEventListener('popstate',clear,{once:true});
    // The initial event can carry the literal string "undefined" before /me returns.
    const sessionChanged = e => {
      const role = e.detail?.labRole;
      if (!location.pathname.startsWith('/photographer/') || (role && role !== 'undefined' && role !== 'customer')) {clearShellCache();clear();}
    };
    addEventListener('photobridge-auth-session-changed',sessionChanged);
    const cleanup=new MutationObserver(()=>{if(!cover.isConnected){removeEventListener('photobridge-auth-session-changed',sessionChanged);cleanup.disconnect();}});
    cleanup.observe(document.documentElement,{childList:true});
  } catch { /* Normal startup remains available without session storage. */ }
}
const css = `@media(min-width:821px){
 html:has(> #pb2285Paint) .pb1126ContentPanel > iframe{pointer-events:none!important}
 html:has(> #pb2285Paint){background:#eff4ff!important}
 html:has(> #pb2285Paint) .pb1131MovingIndicator{transition:none!important;animation:none!important}
 html:has(> #pb2285Paint) .pb2287Loading{display:none!important}
 html.pb1126Desktop.pb1126PanelOpen .pb1126ContentPanel{bottom:24px!important}
 #pb2289Footer{display:none;position:fixed;inset:auto 0 0;height:24px;align-items:center;justify-content:center;z-index:2147483401;background:#f7f8fc;color:#667085;font:11px Arial,sans-serif;direction:ltr;pointer-events:none}
 html.pb1126Desktop.pb1126PanelOpen #pb2289Footer,html.pb1126Desktop.pb2317NativeFooter #pb2289Footer{display:flex;gap:3px}
 #pb2289Footer>span{font-size:8px;color:#98a2b3;font-weight:400}
 #pb2289Footer>b{font-size:11px;color:#667085;font-weight:700}
 html.pb1635SettingsOpen #pb2291Guide{display:none!important}
 #pb2291Guide{display:none;position:fixed;top:92px;left:50%;transform:translateX(-50%);width:min(760px,calc(100% - 32px));height:112px;box-sizing:border-box;padding:16px 22px;z-index:2147483403;border:1px solid rgba(255,255,255,.18);border-radius:22px;background:linear-gradient(135deg,#3568fb 0%,#315be9 48%,#2748bd 100%);box-shadow:0 12px 28px rgba(49,94,251,.16);color:white;direction:rtl;text-align:right;pointer-events:none;overflow:hidden}
 html.pb1126Desktop.pb1126PanelOpen.pb2291GuideActive #pb2291Guide:not([hidden]){display:flex;align-items:center}
 #pb2291Guide .pb2291Copy{width:100%;min-width:0}
 #pb2291Guide h2{color:inherit;margin:0 0 4px;font:900 20px/1.4 Vazirmatn,Tahoma,sans-serif}
 #pb2291Guide p{color:inherit;margin:0;font:500 12px/1.6 Vazirmatn,Tahoma,sans-serif}
 #pb2291Guide button{color:inherit;pointer-events:auto;background:none;border:0;padding:0;margin-top:4px;cursor:pointer;font:700 11px/1.4 Vazirmatn,Tahoma,sans-serif}
 #pb2291Guide button[hidden]{display:none}
 #pb2291Guide button:disabled{opacity:1;cursor:default}

 html.pb1126Desktop body section.pb1126ContentPanel:is([data-panel=print],[data-panel=gallery],[data-panel=store])>.pb1126Loading:not([hidden]),
 html:is(.pb2282PanelBoot,.pb2281RestoringPrint)::after{background:#eff4ff!important}
 html:has(> #pb2285Paint):is(.pb2282PanelBoot,.pb2281RestoringPrint)::after{display:none!important}
 html.pb1126Desktop.pb1126PanelOpen:is(.pb2282PanelBoot,.pb2281RestoringPrint):has(#pb1126DesktopHeader .pb1126MainNav [aria-current="page"]):has(.pb1126ContentPanel:is([data-panel=print],[data-panel=gallery],[data-panel=store]):not([hidden]))::after{display:none!important}
}
 .pb2287Loading{display:none;position:absolute;inset:0;background:#eff4ff;z-index:6;pointer-events:none}
 .pb1126ContentPanel>.pb1126Loading:not([hidden])+.pb2287Loading{display:block}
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
  const helpers = [panelBrand, paintProperties, captureGraphic, shellCacheKey, clearShellCache, installGuideRestore, workspaceReady, desktopLoadWatch, guideDefaults, guideCopyCache, setGuideCopy, syncSharedGuide, installSharedFooter, revealWorkspace].join('\n');
  source = once(source,'function fadeWorkspace(panel)',helpers+
    '\n let restoreGuide=installGuideRestore();\n function fadeWorkspace(panel)');
  // The legacy print observer also runs before iframe load; do not let an
  // empty chooser dismiss the loading layer or re-cover an unchanged list.
  source = once(source,' function render(){'," function render(){requestAnimationFrame(()=>{if(window.photoBridgeQueue){const root=document.documentElement;const native=!!chrome?.isConnected&&/^\\/photographer(?:\\/|$)/.test(location.pathname)&&!/^\\/photographer\\/(?:login|signup|register)(?:\\/|$)/.test(location.pathname);root.classList.toggle('pb2317NativeFooter',native);if(native)installSharedFooter(document)}syncSharedGuide();restoreGuide?.();window.pb2290SaveShell?.();});");
  source = once(source,'if(loader)loader.hidden=!transitioning;',
    "if(loader && !panel.pb2289Phase && !panel.pb2280Loaded)loader.hidden=false;");
  source = once(source,"host.append(chrome);document.body.append(host);","host.append(chrome);document.body.append(host);if(!document.getElementById('pb2285Paint')&&!matchMedia('(prefers-reduced-motion:reduce)').matches)chrome.animate([{opacity:0},{opacity:1}],{duration:240,easing:'ease-out'}).finished.then(()=>window.pb2290SaveShell?.(true),()=>{});");
  source = once(source,'panel.append(frame,loading);','panel.append(frame,loading);panelBrand(panel,key);');
  source = once(source,'panel.hidden=false;selected=key;',
    'panel.hidden=false;selected=key;syncSharedGuide();restoreGuide?.();requestAnimationFrame(()=>window.pb2290SaveShell?.(true));');
  source = once(source,"frame.addEventListener('load',()=>{try{const u=new URL(frame.contentWindow.location.href);",
    "const watch=desktopLoadWatch(frame,loading);frame.addEventListener('load',()=>{try{const u=new URL(frame.contentWindow.location.href);");
  source = once(source,'loading.hidden=true;if(!panel.hidden){schedule();if(!panel.pb2280Loaded)fadeWorkspace(panel)}panel.pb2280Loaded=true;',
    'revealWorkspace(panel,frame,loading,watch);');
  source = once(source,"frame.src='/photographer/gallery?pbDesktopContent=1&pbDesktopPanel=gallery';",
    "watch.start('/photographer/gallery?pbDesktopContent=1&pbDesktopPanel=gallery');");
  source = once(source,'frame.src=restorePrintView(', 'watch.start(restorePrintView(');
  return once(source,"'/photographer/orders/flow')+'?'+q;}","'/photographer/orders/flow')+'?'+q);}");
});
update('index.html', html => once(once(once(html,'<head>', '<head><script id="pb2285Boot">(()=>{'+logoSource(html)+addBrand.toString()+';window.pb2287Brand=addBrand;'+paintProperties.toString()+';'+shellCacheKey.toString()+';'+clearShellCache.toString()+';'+guideDefaults.toString()+';('+firstPaint.toString()+')()})()</script>'),'&secondaryOwner=r2283','&stableGuide=r2294&secondaryOwner=r2283'),
  '</head>', '<style id="pb2284Guides">'+css+'</style></head>'));
