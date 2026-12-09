const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { setup } = require('./r1567-browser-fixture.cjs');

const print = 'https://panel.test/photographer/orders/flow?workspace=print&pbEntryDone=print';
const gallery = {
    billing: { enabled: true, unlimited: true, maxPhotos: 500 },
    galleries: [], printSizes: [], uploadAvailable: true
};

(async () => {
    const browser = await chromium.launch({ executablePath: process.env.PB_BROWSER_EXECUTABLE || '/usr/bin/chromium', args: ['--no-sandbox'] });
    let releaseStoreFrame, releasePrintFrame;
    const storeFrameGate=new Promise(resolve=>{releaseStoreFrame=resolve});
    const printFrameGate=new Promise(resolve=>{releasePrintFrame=resolve});
    try {
        const page = await browser.newPage({
            viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block'
        });
        const { errors } = await setup(page, { native: false });
        await page.addInitScript(() => {
            window.galleryNavigationFixture = crypto.randomUUID();
            window.galleryRouteCovers = 0;
            new MutationObserver(records => {
                for (const record of records) for (const added of record.addedNodes) {
                    if (added.id === 'pbR100F18RouteCover') window.galleryRouteCovers++;
                }
            }).observe(document, {subtree:true, childList:true});
            const set = window.setTimeout;
            window.setTimeout = (fn, delay, ...args) => set(fn, delay === 12000 ? 4500 : delay, ...args);
        });
        const account = {
            userId: 'linked-photographer',
            labRole: 'customer', platformRole: 'platform_admin', photographerName: 'عکاسی آزمایشی متصل به ادمین'
        };
        let loggedOut = false;
        let embeddedGalleries = 0;
        let topGalleryDocs = 0;
        let requests = 0;
        let logoutCalls = 0;
        let stallDuringLogout = false;
        let stall = true;
        let release;
        let releaseDuringLogout;
        const blockedDuringLogout = new Promise(resolve => { releaseDuringLogout = resolve; });
        const blocked = new Promise(resolve => { release = resolve; });
        await page.route('**/api/auth/me**', route => {
            const portal = route.request().headers()['x-photobridge-portal'];
            return route.fulfill({ json: portal === 'photographer' && !loggedOut ? { user: account } : null });
        });
        await page.route('**/api/photographer/navigation-tabs**', route => route.fulfill({ json: { tabs: {}, connectedLab: true } }));
        await page.route('**/api/customer/equipment-rental/shops**', route => route.fulfill({ json: { shops: [{ id: 'demo', name: 'فروشگاه آزمایشی' }] } }));
        await page.route('**/equipment-rental/book?**', async route => {
            if(route.request().frame()!==page.mainFrame())await storeFrameGate;
            return route.fulfill({path:process.cwd()+'/dist/api/equipment-rental-book.html'}).catch(()=>{});
        });
        await page.route('**/photographer/orders/flow**',async route=>{
            if(route.request().isNavigationRequest()&&route.request().frame()!==page.mainFrame())await printFrameGate;
            return route.fallback().catch(()=>{});
        });
        await page.route('**/api/customer/entry-context**', route => route.fulfill({ json: { destination: 'none', connectedCount: 0 } }));
        await page.route('**/api/auth/logout', route => {
            assert.equal(route.request().method(), 'POST');
            assert.equal(route.request().headers()['x-photobridge-portal'], 'photographer');
            loggedOut = true;
            logoutCalls++;
            return route.fulfill({ json: { ok: true } });
        });
        await page.route('**/photographer/gallery**', async route => {
            const request = route.request();
            if (request.resourceType() !== 'document') return route.fallback();
            if (request.frame() === page.mainFrame()) {
                topGalleryDocs++;
                return route.fallback();
            }
            embeddedGalleries++;
            return route.abort();
        });
        await page.route('**/api/customer/client-galleries**', async route => {
            requests++;
            if (stall) await blocked;
            if (stallDuringLogout) await blockedDuringLogout;
            return route.fulfill({ json: gallery }).catch(() => {});
        });
        await page.goto(print, { waitUntil: 'domcontentloaded' });
        const chooser = page.locator('#pb2087AccountPicker');
        if (await chooser.locator('[data-portal="photographer"]').waitFor({ timeout: 2000 }).then(() => true, () => false)) {
            await chooser.locator('[data-portal="photographer"]').click();
        }
        const menu = page.locator('#pbF37MenuBtn');
        const menuPanel = page.locator('#pbF37MenuPanel');
        const dock = page.locator('#root .photographerBottomAppNav');
        const galleryTab = dock.getByRole('button', { name: 'گالری', exact: true });
        const doc = await page.evaluate(() => window.galleryNavigationFixture);
        const covers = await page.evaluate(() => window.galleryRouteCovers);
        await galleryTab.click({ timeout: 12000 });
        await page.waitForURL(url => url.pathname === '/photographer/gallery', { timeout: 9000 });
        await page.getByText('در حال دریافت گالری‌های مشتریان…', { exact: true }).waitFor({ timeout: 3000 });
        assert.equal(await page.evaluate(() => window.galleryNavigationFixture), doc);
        assert.equal(await page.evaluate(() => window.galleryRouteCovers), covers, 'the first Gallery navigation adds no blank cover');
        assert.equal(embeddedGalleries, 0);
        assert.equal(topGalleryDocs, 0);
        await page.evaluate(() => {
            for (let n = 0; n < 3; n++) {
                window.dispatchEvent(new Event('focus'));
                document.dispatchEvent(new Event('visibilitychange'));
                navigator.serviceWorker.dispatchEvent(new MessageEvent('message'));
            }
        });
        await menu.click({ timeout: 2000 });
        await menuPanel.locator('[data-f37-menu="logout"]').waitFor({ timeout: 1000 });
        assert.equal(requests, 1);
        await menu.click({ timeout: 1000 });
        const retry = page.getByRole('button', { name: 'تلاش دوباره', exact: true });
        await retry.waitFor({ timeout: 6500 });
        stall = false;
        await retry.click({ timeout: 2000 });
        await page.locator('.clientGalleryWorkspace').waitFor({ timeout: 4000 });
        assert.equal(requests, 2);
        release();
        assert.equal(await galleryTab.isVisible(), true);
        assert.equal(await dock.count(), 1);

        const store = dock.getByRole('button', { name: 'فروشگاه', exact: true });
        const printTab = dock.getByRole('button',{name:'چاپ',exact:true});
        await page.locator('#pbF37PhotographerHeader').waitFor({timeout:2500});
        const headerGeometry=await page.evaluate(()=>{
            const node=document.getElementById('pbF37PhotographerHeader');
            window.r2251HeaderNode=node;
            const r=node.getBoundingClientRect();
            return [r.x,r.y,r.width,r.height];
        });
        assert.equal(headerGeometry[1],0);
        const assertStationaryHeader=async()=>{
            const state=await page.evaluate(()=>{
                const node=document.getElementById('pbF37PhotographerHeader'),r=node.getBoundingClientRect();
                const style=getComputedStyle(node),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                return {same:node===window.r2251HeaderNode,rect:[r.x,r.y,r.width,r.height],visible:style.visibility==='visible'&&Number(style.opacity)===1,front:node.contains(hit)};
            });
            assert.deepEqual(state,{same:true,rect:headerGeometry,visible:true,front:true});
            assert.equal(await page.locator('#pbR1361MobileSplash').isVisible(),false);
        };
        await store.click({ timeout: 2500 });
        await page.locator('#pb1106StorePanel').waitFor({ timeout: 2500 });
        assert.equal(await page.locator('#pb1106StorePanel').isVisible(), true);
        await assertStationaryHeader();
        // Both cold iframes are blocked: the top-level account header must
        // remain the same painted DOM node even before their first response.
        await printTab.click({timeout:2500});
        await page.locator('#pb1106PrintPanel').waitFor({timeout:2500});
        await assertStationaryHeader();
        releasePrintFrame();
        await store.click({timeout:2500});
        await page.locator('#pb1106StorePanel').waitFor({timeout:2500});
        await assertStationaryHeader();
        releaseStoreFrame();
        await galleryTab.click({ timeout: 2500 });
        await page.locator('#pb1106StorePanel').waitFor({ state: 'hidden', timeout: 2500 });
        await page.locator('.clientGalleryWorkspace').waitFor({ timeout: 2500 });
        await page.goBack({ waitUntil: 'domcontentloaded', timeout: 3000 });
        await page.locator('#pb1106StorePanel').waitFor({ timeout: 2500 });
        await page.goForward({ waitUntil: 'domcontentloaded', timeout: 3000 });
        await page.locator('#pb1106StorePanel').waitFor({ state: 'hidden', timeout: 2500 });

        // Old history entries may still request the Gallery iframe.
        await page.evaluate(() => {
            history.pushState(null, '', '/photographer/orders/flow?workspace=print&pbStorePanel=gallery');
            window.dispatchEvent(new PopStateEvent('popstate'));
        });
        await page.waitForURL(url => url.pathname === '/photographer/gallery' && !url.searchParams.has('pbStorePanel'));
        await page.locator('.clientGalleryWorkspace').waitFor({ timeout: 2500 });
        assert.equal(embeddedGalleries, 0);
        assert.equal(topGalleryDocs, 0);

        stallDuringLogout = true;
        const refresh = page.waitForRequest('**/api/customer/client-galleries', { timeout: 2500 });
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await refresh;
        await menu.click({ timeout: 2500 });
        await menuPanel.locator('[data-f37-menu="logout"]').click({ timeout: 1500 });
        await page.waitForURL(url => url.pathname === '/photographer/login' && url.searchParams.get('logged_out') === '1',
            { waitUntil: 'domcontentloaded', timeout: 6500 });
        releaseDuringLogout();
        assert.equal(logoutCalls, 1);
        assert.deepEqual(errors, []);
        console.log('PASS R2128 linked Android fixture: Print → Gallery in the same document, single Gallery read, retry, Store history, and menu logout while Gallery is pending.');
    } finally {
        releaseStoreFrame();releasePrintFrame();
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
