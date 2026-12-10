const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');
const {setup} = require('./r1567-browser-fixture.cjs');

function gate() {
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    return {pending, release};
}

test('mobile photographer entry and lab handoff share the PhotoBridge splash', async () => {
    const browser = await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE || '/usr/bin/chromium', args:['--no-sandbox']});
    const auth = gate(), directory = gate(), select = gate(), firstHome = gate(), nextHome = gate();
    try {
        const page = await browser.newPage({
            viewport:{width:390,height:844}, isMobile:true, hasTouch:true, serviceWorkers:'block',
            userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36'
        });
        await setup(page, {native:false});
        const membership = {id:'lab-two', name:'لابراتوار دوم', active:true, album_enabled:true};
        const other = {id:'lab-three', name:'لابراتوار سوم', active:true, album_enabled:true};
        const account = {id:'photo', userId:'photo', labRole:'customer', platformRole:'platform_admin', name:'عکاسی آزمایشی'};
        let selected = null, writes = 0, scopedProbes = 0, printDocuments = 0, directoryReads = 0;
        await page.route('**/api/auth/me**', async route => {
            const photographer = route.request().headers()['x-photobridge-portal'] === 'photographer';
            if (new URL(route.request().url()).searchParams.has('pb2108Probe') && photographer) {
                scopedProbes++;
                await auth.pending;
            }
            await route.fulfill({json:photographer ? {user:account} : null});
        });
        await page.route('**/api/customer/entry-context**', route => route.fulfill({json:{destination:'lab', connectedCount:1}}));
        await page.route('**/api/photographer/navigation-tabs**', route => route.fulfill({json:{tabs:{}, connectedLab:true}}));
        await page.route('**/api/customer/labs', async route => {
            directoryReads++;
            await directory.pending;
            await route.fulfill({json:{activeLabId:selected?.id, memberships:[membership,other], labs:[]}});
        });
        await page.route('**/api/customer/home**', async route => {
            const confirmed = selected;
            await (confirmed ? nextHome.pending : firstHome.pending);
            await route.fulfill({json:{lab:confirmed, status:{open:true}, prices:[{id:'size-r2254',label:'۱۰×۱۵',width_cm:10,height_cm:15,luster:123456,chassis:234567,frame:345678}], album:{enabled:true,sizes:[],covers:[],packages:[],extras:[]}}}).catch(()=>{});
        });
        await page.route('**/api/customer/orders**', route => route.fulfill({json:{labId:membership.id, orders:[]}}));
        await page.route('**/api/customer/labs/lab-two/select', async route => {
            writes++;
            await select.pending;
            selected = membership;
            await route.fulfill({json:{ok:true}});
        });
        await page.route('**/api/customer/labs/lab-three/select', async route => {
            writes++;
            selected = other;
            await route.fulfill({json:{ok:true}});
        });
        await page.route('**/photographer/orders/flow**', route => {
            if (route.request().isNavigationRequest() && route.request().frame() === page.mainFrame()) printDocuments++;
            return route.fallback();
        });

        await page.goto('https://panel.test/photographer?pb2092Launch=1',{waitUntil:'domcontentloaded'});
        const logo = page.locator('#pbR1361MobileSplash');
        const accountPicker = page.locator('#pb2087AccountPicker');
        const labPicker = page.locator('#pbR99LabChooser');
        const pendingRetry = page.getByRole('button',{name:'تلاش دوباره',exact:true});
        await logo.waitFor({timeout:5000});
        assert.equal(await accountPicker.isVisible(),false);
        auth.release();
        await accountPicker.locator('[data-portal="photographer"]').click({timeout:5000});

        await page.waitForURL(url => url.searchParams.get('pbLabChooser') === '1', {timeout:8000});
        await logo.waitFor({timeout:5000});
        assert.equal(await pendingRetry.count(),0);
        directory.release();
        const labButton = labPicker.locator('[data-select="lab-two"]');
        await labButton.waitFor({timeout:8000});
        await logo.waitFor({state:'hidden',timeout:5000});
        assert.equal(directoryReads,1);
        assert.equal(scopedProbes,1);

        // A lab selection should remain a same-role handoff even after the
        // earlier navigation lease has expired.
        await page.evaluate(() => sessionStorage.removeItem('pb2118-selected-role'));
        await labButton.locator('..').locator('..').locator('.pbR99LabInfo h3').click();
        await logo.waitFor({timeout:3000});
        assert.equal(await labButton.getAttribute('aria-busy'),'true');
        // The full-page splash intentionally hides the chooser text from layout.
        assert.equal((await labButton.textContent()).trim(),'در حال ورود…');
        assert.equal(await labButton.isDisabled(),true);
        select.release();
        await page.waitForURL(url => url.searchParams.get('pbEntryDone') === 'lab',{timeout:8000});
        await logo.waitFor({timeout:5000});
        assert.equal(await page.locator('html.pb2249LabArriving:not(.pbR100F37LabEnterBoot)').count(),1);
        assert.equal(await accountPicker.count(),0);
        assert.equal(await pendingRetry.count(),0);
        assert.equal(await page.locator('#root').evaluate(root => getComputedStyle(root).opacity),'0');
        assert.equal(scopedProbes,1);
        assert.equal(printDocuments,1);
        assert.equal(writes,1);
        nextHome.release();
        firstHome.release();
        await page.locator('#root main.photographerPrintWorkspace').waitFor({timeout:10000});
        await logo.waitFor({state:'hidden',timeout:5000});
        assert.equal(await labPicker.count(),0);
        assert.equal(await page.locator('.aiAssistantLauncher,.aiAssistantDock').count(),0);
        // R2254: open the real photographer chat and verify the complete title/close
        // row is below every visible fixed Print header, even on narrow phones.
        await page.waitForFunction(()=>document.body.classList.contains('pbF37PrintMode'));
        const chat=page.locator('#root .roleWorkspace:not(.labRoleWorkspace) > .chatDock');
        await chat.locator('.chatExpand').click({timeout:5000});
        await chat.locator('.chatHeader').waitFor({state:'visible'});
        for(const width of [390,320,360]){
            await page.setViewportSize({width,height:844});
            await page.waitForFunction(()=>{
                const dock=document.querySelector('#root .roleWorkspace:not(.labRoleWorkspace) > .chatDock:not(.collapsed)');
                const close=dock?.querySelector('.chatCloseButton');
                if(!dock||!close)return false;
                const edges=[...document.querySelectorAll('#pbF37PhotographerHeader,#pbF37ContextTitle,#pbF37Tabs')].filter(node=>{
                    const css=getComputedStyle(node),rect=node.getBoundingClientRect();
                    return css.display!=='none'&&css.visibility!=='hidden'&&rect.height>0;
                }).map(node=>node.getBoundingClientRect().bottom);
                const r=close.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                return edges.length>=2&&dock.getBoundingClientRect().top>=Math.max(...edges)-1&&r.height>=24&&close.contains(hit);
            },{},{timeout:5000});
        }
        await page.setViewportSize({width:390,height:844});
        await chat.locator('.chatCloseButton').click();
        await chat.locator('.chatExpand').waitFor({state:'visible'});
        const beforePrices=page.url();
        await page.locator('#pb2254Prices').click({timeout:5000});
        const tariffs=page.locator('dialog.pb2254TariffDialog[open]');
        await tariffs.waitFor({timeout:5000});
        assert.match(await tariffs.innerText(),/لابراتوار دوم/);
        await tariffs.locator('.photographerPricingSettings').waitFor({state:'visible'});
        const values=(await tariffs.innerText()).replace(/[۰-۹]/g,n=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n))).replace(/[٬,]/g,'');
        assert.match(values,/123456/);
        await tariffs.getByRole('button',{name:'بستن لیست قیمت'}).click();
        await tariffs.waitFor({state:'detached'});
        assert.equal(page.url(),beforePrices,'tariff modal must not navigate away');
        // R2254: returning from an empty photo composer uses the Print order
        // route without a browser-back dependency or a destructive dialog.
        await page.evaluate(()=>{history.pushState(history.state,'','/photographer/upload?workspace=print');window.dispatchEvent(new PopStateEvent('popstate'))});
        const back=page.locator('.pb2044NativePhotoHeader .pb2044NativeBack');
        await back.waitFor({timeout:5000});
        assert.equal(await back.innerText(),'بازگشت');
        assert.equal(await page.locator('.pb2044NativePhotoHeader .pb2044NativeCancel').count(),0);
        await back.click();
        await page.waitForURL(url=>url.pathname==='/photographer/orders/flow');
        await back.waitFor({state:'detached'});
        assert.equal(printDocuments,1,'returning from the empty composer is same-document navigation');




        // The real print hook must still warn on general exits with unsaved access.
        await page.waitForFunction(() => window.__PB1854Managers?.get('photo:lab-two')?.contextLab === 'lab-two');
        assert.equal(await page.evaluate(() => {
            const manager = window.__PB1854Managers.get('photo:lab-two');
            manager.hasUnsavedAccess = () => true;
            const pause = manager.pause;
            manager.pause = async () => {
                sessionStorage.setItem('testLabSwitchPaused', 'yes');
                await pause();
            };
            return window.dispatchEvent(new Event('beforeunload', {cancelable:true}));
        }), false);

        const dialogs = [];
        page.on('dialog', async dialog => { dialogs.push(dialog.type()); await dialog.dismiss(); });
        const printTab = page.locator('#root .photographerBottomAppNav').getByRole('button',{name:'چاپ',exact:true});
        await printTab.click({timeout:5000});
        await page.waitForURL(url => url.searchParams.get('pbLabChooser') === '1');
        assert.equal(printDocuments,1,'opening the chooser keeps the current document');
        await labPicker.locator('[data-select="lab-three"]').click({timeout:5000});
        await page.waitForURL(url => !url.searchParams.has('pbLabChooser'),{timeout:8000});
        await page.locator('#root main.photographerPrintWorkspace').waitFor({timeout:10000});
        assert.equal(await page.evaluate(() => sessionStorage.getItem('testLabSwitchPaused')),'yes');
        assert.deepEqual(dialogs,[]);
        assert.equal(printDocuments,2);
        assert.equal(writes,2);
        // R2254: album intake uses the main viewport, including the center
        // of form cards. Send an actual mobile touch gesture, not scrollTop.
        await page.route('**/api/customer/album-config**',route=>route.fulfill({json:{settings:{enabled:true,coverCatalogEnabled:false,sizes:[{id:'album-size',label:'۲۰×۲۰',widthCm:20,heightCm:20,luster:1000}],covers:[],packages:[],extras:[],bindingModels:[]}}}));
        await page.goto('https://panel.test/photographer/album/new?workspace=print',{waitUntil:'domcontentloaded'});
        const area=page.locator('main.photographerMain > .photographerRolePageScrollArea');
        await area.locator('.photographerAlbumCreateFlush .albumConfigurator').waitFor({timeout:10000});
        await logo.waitFor({state:'hidden',timeout:10000});
        const session=await page.context().newCDPSession(page);
        for(const width of [390,320]){
            await page.setViewportSize({width,height:700});
            await area.evaluate(el=>el.scrollTop=0);
            await page.waitForFunction(()=>{
                const area=document.querySelector('main.photographerMain > .photographerRolePageScrollArea');
                const form=area?.querySelector('.photographerAlbumCreateFlush .albumConfigurator');
                return area&&form&&area.scrollHeight>area.clientHeight+80&&getComputedStyle(form).overflowY==='visible';
            },{},{timeout:5000});
            const geometry=await area.evaluate(el=>{const r=el.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(Math.min(r.bottom-40,r.top+r.height*.72)),distance:Math.round(Math.min(180,r.height*.45))}});
            const before=await area.evaluate(el=>el.scrollTop);
            const {x,y,distance}=geometry;
            await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
            for(let i=1;i<=8;i++){
                await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-Math.round(distance*i/8)}]});
                await page.waitForTimeout(20);
            }
            await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
            await page.waitForFunction(before=>document.querySelector('main.photographerMain > .photographerRolePageScrollArea').scrollTop>before+30,before,{timeout:5000});
            await area.locator('.albumQuoteCard').scrollIntoViewIfNeeded();
            assert.equal(await area.locator('.albumQuoteCard').isVisible(),true);
        }
        await session.detach();

    } finally {
        for (const blocker of [auth,directory,select,firstHome,nextHome]) blocker.release();
        await browser.close();
    }
});

test('the installed mobile web shell animates the complete logo and respects reduced motion', async () => {
    const browser = await chromium.launch({executablePath:process.env.PB_BROWSER_EXECUTABLE || '/usr/bin/chromium', args:['--no-sandbox']});
    try {
        for (const reducedMotion of ['no-preference', 'reduce']) {
            const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion});
            await page.addInitScript(() => {
                const matchMedia = window.matchMedia.bind(window);
                window.matchMedia = query => matchMedia(query.includes('(display-mode: standalone)') ? 'all' : query);
            });
            await setup(page,{native:false});
            const response = gate();
            const roles = gate();
            // Hold the real bundle so the shell is checked before React renders anything.
            await page.route('**/assets/index-UIRefine-v655-r84.js**',async route => {
                await response.pending;
                await route.fallback().catch(()=>{});
            });
            await page.route('**/api/auth/me**',async route => {
                await roles.pending;
                await route.fallback().catch(()=>{});
            });
            try {
                await page.goto('https://panel.test/',{waitUntil:'commit'});
                const logo = page.locator('html.pb1479Launching #pbR1361MobileSplash');
                await logo.waitFor({timeout:5000});
                assert.deepEqual(await logo.evaluate(splash => {
                    const style = selector => getComputedStyle(splash.querySelector(selector));
                    return [style('#pb1838Userdeck').animationName, style('#pb1838Userblade1').animationName,
                        style('#pb1838Userword').animationName,style('#pb1838Usershine').animationName,
                        style('.pb1838UserTrack i').animationName];
                }), reducedMotion==='reduce' ? ['none','none','none','none','none'] :
                    ['pb1838Draw','pb1838Iris','pb1838Letter','pb1838Shine','pb1838Loading']);
                roles.release();
                await page.locator('#pb2087AccountPicker[open]').waitFor({timeout:5000});
                await logo.waitFor({state:'hidden',timeout:5000});
            } finally {
                roles.release();
                response.release();
                await page.close();
            }
        }
    } finally {
        await browser.close();
    }
});
