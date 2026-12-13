const { chromium } = require('playwright'),
  { setup } = require('./r1567-browser-fixture.cjs');
(async () => {
  let b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    let p = await b.newPage({
        viewport: { width: Number(process.env.WIDTH) || 1440, height: 900 },
        serviceWorkers: 'block',
      }),
      { errors } = await setup(p, { native: false });
    const lab = { id: '10000000-0000-4000-8000-000000000001', name: 'لابراتوار تست', connected: true };
    for (let [path, json] of Object.entries({
      'auth/me': {
        user: {
          userId: 'U',
          labRole: 'customer',
          platformRole: 'user',
          photographerName: 'عکاس',
          labId: lab.id,
        },
        lab,
      },
      'photographer/navigation-tabs': { tabs: {}, connectedLab: true },
      'customer/labs': { labs: [lab], memberships: [lab] },
      'customer/client-galleries': {
        billing: { enabled: true, unlimited: true },
        galleries: [],
        printSizes: [],
        uploadAvailable: true,
      },
      'customer/equipment-rental/shops': { shops: [{ id: 'demo', name: 'فروشگاه آزمایشی' }] },
    }))
      await p.route('**/api/' + path + '**', (r) => r.fulfill({ json }));
    await p.route('**/equipment-rental/book?**', (r) =>
      r.fulfill({ path: process.cwd() + '/dist/api/equipment-rental-book.html' }),
    );
    const documents = new Map();
    p.on('request', (req) => {
      if (req.isNavigationRequest() && req.frame().parentFrame() === p.mainFrame()) {
        const path = new URL(req.url()).pathname;
        documents.set(path, (documents.get(path) || 0) + 1);
      }
    });
    p.setDefaultTimeout(12000);
    await p.addInitScript(() => {
      if (window === top) return;
      document.addEventListener('animationstart', event => {
        if (event.animationName !== 'pb2284Enter') return;
        const key = frameElement.parentElement.dataset.panel;
        if (top.transitions?.at(-1) !== key) top.transitions?.push(key);
      });
    });
    await p.goto('https://panel.test/photographer/gallery', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
    let choice = p.locator('#pb2087AccountPicker [data-portal=photographer]');
    if (await choice.isVisible()) await choice.click();
    const assert = require('node:assert/strict');
    let attempts = 0,
      release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await p.route('**/api/customer/labs/*/select', async (r) => {
      attempts++;
      await gate;
      await r.fulfill({ status: attempts === 1 ? 503 : 200, json: { ok: attempts > 1 } });
    });
    await p.evaluate(() => { window.transitions = []; });
    const selectors = {
      print: '.pbR99LabIntro',
      gallery: '.clientGalleryIntro',
      store: '.pbR96StoreChooserHead',
    };
    const tab = (k) => p.locator('[data-pb1126-kind=' + k + ']').first();
    const panel = (k) => p.locator('.pb1126ContentPanel[data-panel=' + k + ']');
    const frame = (k) => panel(k).frameLocator('iframe');
    async function reloadWithDelay(key) {
      await panel(key).locator('.pb1126Loading').waitFor({state:'hidden'});
      await p.emulateMedia({reducedMotion:key==='store'?'reduce':'no-preference'});
      const before = await frame(key).locator(selectors[key]).first().boundingBox();
      const header = await p.locator('#pb1126DesktopHeader').boundingBox();
      const indicator = p.locator('#pb1126DesktopHeader .pb1131MovingIndicator').first();
      const indicatorBefore = await indicator.isVisible() ? await indicator.boundingBox() : null;
      const headerGraphics = await p.locator('#pb1126DesktopHeader img, #pb1126DesktopHeader svg').evaluateAll(nodes=>nodes.filter(el=>el.getBoundingClientRect().width && el.getBoundingClientRect().height && getComputedStyle(el).visibility==='visible' && !el.parentElement.closest('svg') && (el.localName!=='img'||el.complete&&el.naturalWidth)).length);
      let releaseFrame, releaseNavigation;
      const navGate = new Promise(resolve => { releaseNavigation=resolve; });
      const gate = new Promise(resolve => { releaseFrame = resolve; });
      const intercept = async route => {
        if (route.request().url().includes('photobridge-r1126-desktop-navigation.js')) await navGate;
        if (route.request().isNavigationRequest() && route.request().frame() !== p.mainFrame()) {
          const path = new URL(route.request().url()).pathname;
          if (path === { print:'/photographer/orders/flow', gallery:'/photographer/gallery', store:'/equipment-rental/book' }[key])
            await gate;
        }
        await route.fallback();
      };
      await p.route('**/*', intercept);
      try {
        await p.reload({waitUntil:'commit'});
        const preview = p.locator('#pb2285Paint');
        await preview.waitFor({state:'visible'});
        assert.deepEqual(await preview.locator('[data-header]').boundingBox(),header);
        assert.equal(await preview.locator('[data-snapshot]').filter({hasText:'Powered by PhotoBridge'}).count(),1);
        assert.deepEqual(await preview.locator('[data-guide]').boundingBox(),before);
        if (indicatorBefore) assert.deepEqual(await preview.locator('[data-indicator]').boundingBox(),indicatorBefore);
        if (headerGraphics) assert.ok(await preview.locator('[data-snapshot] img').count()>0,'header logo/icon must be present in first paint');
        const loaderBefore = await preview.locator('.brand').boundingBox();
        assert.ok(loaderBefore?.width && loaderBefore?.height);
        for (const name of ['gallery','print','store']) {
          const label=preview.locator('[data-tab='+name+']');
          assert.ok((await label.textContent()).trim());
          assert.ok(await label.isVisible());
        }
        if(key==='gallery'){
          // Reload again before the application script or frame has even arrived.
          await p.reload({waitUntil:'commit'});
          await preview.waitFor({state:'visible'});
          assert.deepEqual(await preview.locator('[data-guide]').boundingBox(),before);
        }
        releaseNavigation();
        await p.waitForFunction(k => document.querySelector('[data-pb1126-kind='+k+']')?.getAttribute('aria-current') === 'page', key);
        assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement,'::after').display),'none');
        assert.equal(await preview.locator('[data-guide]').count(),1);
        assert.deepEqual(await preview.locator('.brand').boundingBox(),loaderBefore,'logo must not move when navigation initializes');
        assert.equal(await panel(key).locator('.pb2287Loading').isVisible(),false,'no second loader during browser reload');
        assert.ok(await preview.locator('.pb1838UserVector').isVisible());
        const motion = await preview.locator('#pb1838Userblade1').evaluate(el=>getComputedStyle(el).animationName);
        assert.equal(motion,key==='store'?'none':'pb1838Iris');
        assert.deepEqual(await preview.boundingBox(),{x:0,y:0,...p.viewportSize()});
        assert.equal(await preview.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(239, 244, 255)');
        assert.ok(await preview.evaluate(el=>el.shadowRoot.querySelector('[data-guide]').nextElementSibling.textContent.trim().length>0));
      } finally {
        releaseNavigation();
        await p.evaluate(k=>{
          window.missingChrome=[];
          window.logoShifts=[];
          window.reloadPhases=[];
          window.reloadLogoBounds=null;
          const start=performance.now();
          function sample(){
            const cover=document.getElementById('pb2285Paint');
            const panel=document.querySelector('.pb1126ContentPanel[data-panel='+k+']');
            const logo=cover?.shadowRoot?.querySelector('.brand')?.getBoundingClientRect();
            if(logo){
              const prev=window.reloadLogoBounds;
              const bounds=[logo.x,logo.y,logo.width,logo.height];
              if(prev && bounds.some((v,i)=>Math.abs(v-prev[i])>.5))window.logoShifts.push(bounds);
              window.reloadLogoBounds=bounds;
            }
            const doc=panel?.querySelector('iframe')?.contentDocument;
            const visible=el=>el?.checkVisibility({opacityProperty:true,visibilityProperty:true}) && el.offsetWidth;
            const phase=cover?'loading':panel?.querySelector('.pb1126Loading')?.hidden?'ready':'loading';
            if(window.reloadPhases.at(-1)!==phase)window.reloadPhases.push(phase);
            if(!cover && (!['print','gallery','store'].every(t=>visible(document.querySelector('[data-pb1126-kind='+t+']'))) ||
              !visible(doc?.querySelector({gallery:'.clientGalleryIntro',store:'.pbR96StoreChooserHead',print:'.pbR99LabIntro'}[k])) ||
              !panel?.querySelector('.pb1126Loading')?.hidden)) window.missingChrome.push(k);
            if(performance.now()-start<8000)requestAnimationFrame(sample);
          }
          sample();
        },key);
        releaseFrame();
        await p.unroute('**/*', intercept);
      }
      await p.locator('#pb2285Paint').waitFor({state:'detached'});
      if(key!=='store')assert.ok(await p.evaluate(()=>performance.now())>=2300,'the branded loader must complete its first animation cycle');
      await frame(key).locator(selectors[key]).first().waitFor({state:'visible'});
      assert.equal(await frame(key).locator(selectors[key]+':visible').count(),1);
      await p.waitForTimeout(350);
      assert.deepEqual(await p.evaluate(()=>window.missingChrome),[]);
      assert.deepEqual(await p.evaluate(()=>window.logoShifts),[],'reload logo must not jump at handoff');
      assert.deepEqual(await p.evaluate(()=>window.reloadPhases),['loading','ready'],'one loading-to-ready transition only');
      const footer=p.locator('#pb2289Footer');
      assert.equal(await footer.textContent(),'Powered by PhotoBridge');
      assert.equal((await footer.boundingBox()).y+(await footer.boundingBox()).height,p.viewportSize().height);
    }
    let releaseGallery;
    const galleryPending = new Promise(resolve=>{ releaseGallery=resolve; });
    const slowGallery = async route=>{
      if(route.request().frame()!==p.mainFrame()) await galleryPending;
      await route.fallback();
    };
    await p.route('**/api/customer/client-galleries**',slowGallery);
    for (const k of ['print', 'store', 'gallery', 'print', 'gallery', 'store', 'print']) {
      await tab(k).click();
      if(k==='gallery' && releaseGallery){
        try {
          const preview=panel(k).locator('.pb2287Loading');
          await preview.locator('.galleryGuide').waitFor({state:'visible'});
          await frame(k).locator('.card.panel[role=status]').filter({hasText:'در حال دریافت گالری'}).first().waitFor({state:'attached'});
          assert.ok(await preview.locator('.pb1838UserVector').isVisible());
          assert.equal(await panel(k).locator('iframe').evaluate(el=>getComputedStyle(el).opacity),'0');
          assert.equal(await tab(k).getAttribute('aria-current'),'page');
        } finally {
          releaseGallery();
          releaseGallery=null;
          await p.unroute('**/api/customer/client-galleries**',slowGallery);
        }
      }
      const intro = frame(k).locator(selectors[k]).first();
      await intro.waitFor({ state: 'visible' });
      await p.waitForFunction(
        (key) => document.querySelector('.pb1126ContentPanel[data-panel=' + key + '] .pb1126Loading')?.hidden,
        k,
      );
      await p.waitForTimeout(300);
      const box = await intro.boundingBox(),
        header = await p.locator('#pb1126DesktopHeader').boundingBox();
      const gap = box.y - header.y - header.height;
      console.log(k, gap, box.width, box.height);
      assert.equal(gap, 20);
      assert.ok(await p.locator('#pb2289Footer').isVisible());
      assert.equal(await p.locator('#pb2289Footer').count(),1);
      assert.equal(await tab(k).getAttribute('aria-current'), 'page');
      assert.equal(await p.locator('#root').evaluate(el=>getComputedStyle(el).opacity),'0','outer legacy workspace must not paint through '+k);
      if(k==='print'){
        assert.equal(await frame('print').locator('#root').evaluate(el=>getComputedStyle(el).opacity),'0','chooser must hide underlying lab workspace');
        assert.equal(await p.locator('#pbR99LabChooser').count(),0,'outer shell must not create another chooser');
      }
    }
    for (const path of ['/photographer/orders/flow', '/photographer/gallery', '/equipment-rental/book']) {
      assert.equal(documents.get(path) || 0, 1, 'expected a single document for ' + path);
    }
    assert.deepEqual(await p.evaluate(() => transitions.slice(-4)), ['print', 'gallery', 'store', 'print']);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    const count = await p.evaluate(() => transitions.length);
    await tab('gallery').click();
    await tab('print').click();
    assert.equal(await p.evaluate(() => transitions.length), count);
    const button = frame('print').locator('[data-select]').first();
    await button.waitFor({state:'visible'});
    await button.evaluate((el) => {
      el.click();
      window.immediate = [el.disabled, el.getAttribute('aria-busy'), el.textContent];
    });
    assert.deepEqual(await button.evaluate(() => window.immediate), [true, 'true', 'در حال ورود…']);
    await p.waitForTimeout(500);
    assert(
      await button.evaluate(
        (el) =>
          el.matches(':disabled') &&
          document
            .elementFromPoint(el.getBoundingClientRect().x + 10, el.getBoundingClientRect().y + 10)
            ?.closest('[data-select]') === el,
      ),
    );
    release();
    await frame('print').locator('[data-select]:enabled').first().waitFor();
    assert.equal(await button.getAttribute('aria-busy'), null);
    const before = attempts;
    await button.click();
    await frame('print').locator('.photographerPrintModeNav').first().waitFor({ state: 'attached' });
    await p.waitForFunction(
      () =>
        document
          .querySelector('.pb1126ContentPanel[data-panel=print] iframe')
          .contentWindow.location.search.includes('pbEntryDone=lab') ||
        !document
          .querySelector('.pb1126ContentPanel[data-panel=print] iframe')
          .contentWindow.location.search.includes('pbLabChooser=1'),
    );
    assert.equal(before, 1);
    assert.equal(attempts, 2);
    assert.deepEqual(errors, []);
    // R2281: the chooser must win over the already selected server-side lab.
    await tab('print').click();
    await frame('print').locator('.pbR99LabIntro').first().waitFor({state:'visible'});
    await p.waitForFunction(() => new URL(location.href).searchParams.get('pbDesktopPrintView') === 'chooser');
    const beforeRefresh = attempts;
    await reloadWithDelay('print');
    await frame('print').locator('.pbR99LabIntro').first().waitFor({state:'visible'});
    await p.waitForFunction(() => !document.documentElement.classList.contains('pb2281RestoringPrint'));
    assert.equal(new URL(p.url()).searchParams.get('pbDesktopPrintView'), 'chooser');
    assert.equal(attempts, beforeRefresh, 'refresh must never select a laboratory');
    for(const key of ['gallery','store']){
      await tab(key).click();
      await frame(key).locator(selectors[key]).first().waitFor({state:'visible'});
      await reloadWithDelay(key);
      await frame(key).locator(selectors[key]).first().waitFor({state:'visible'});
      await p.waitForFunction(()=>!document.documentElement.classList.contains('pb2282PanelBoot'));
      assert.equal(await p.locator('#root').evaluate(el=>getComputedStyle(el).opacity),'0');
      assert.equal(await tab(key).getAttribute('aria-current'),'page');
      assert.equal(await p.locator('#pbR99LabChooser').count(),0);
    }
    // R2283: reproduce the archive-based outer URL from the reported screenshot.
    await p.goto('https://panel.test/photographer/archive?workspace=print&pbDesktopPanel=gallery&pbDesktopPrintView=chooser',{waitUntil:'domcontentloaded'});
    await frame('gallery').locator(selectors.gallery).first().waitFor({state:'visible'});
    await p.reload({waitUntil:'domcontentloaded'});
    await frame('gallery').locator(selectors.gallery).first().waitFor({state:'visible'});
    await p.waitForFunction(()=>!document.documentElement.classList.contains('pb2282PanelBoot'));
    await p.evaluate(()=>{
      window.pb2283Leaks=[];
      const sample=()=>{
        const active=document.querySelector('#pb1126DesktopHeader .pb1126MainNav [aria-current="page"]')?.dataset.pb1126Kind;
        const panel=document.querySelector('.pb1126ContentPanel[data-panel="'+active+'"]:not([hidden])');
        const doc=panel?.querySelector('iframe')?.contentDocument;
        const chooser=!!doc?.querySelector('#pbR99LabChooser');
        const loading=panel?.querySelector('.pb1126Loading:not([hidden])');
        const row=document.querySelector('#pb1126DesktopHeader>.pb1126Secondary');
        if(row&&(active==='gallery'||(active==='print'&&chooser)||loading)){
          const style=getComputedStyle(row);
          if(row.getBoundingClientRect().height>0&&style.display!=='none'&&style.visibility!=='hidden')window.pb2283Leaks.push({active,chooser,text:row.textContent.slice(0,200)});
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    for(const key of ['print','gallery','print','store','gallery','print']){
      await tab(key).click();
      await frame(key).locator(selectors[key]).first().waitFor({state:'visible'});
      await p.waitForFunction(k=>document.querySelector('.pb1126ContentPanel[data-panel='+k+'] .pb1126Loading')?.hidden,key);
      const row=p.locator('#pb1126DesktopHeader>.pb1126Secondary');
      assert.equal(await row.isVisible(),false,'secondary row must stay hidden on '+key+' chooser');
    }
    await p.waitForTimeout(250);
    assert.deepEqual(await p.evaluate(()=>window.pb2283Leaks),[],'no intermediate painted secondary header after gallery reload');
    console.log('PASS desktop workspaces, chooser refresh and frame-by-frame secondary header ownership');
  } finally {
    await b.close();
  }
})();
