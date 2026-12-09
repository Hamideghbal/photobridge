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
        const account = {id:'photo', userId:'photo', labRole:'customer', platformRole:'platform_admin', name:'عکاسی آزمایشی'};
        let selected = false, writes = 0, scopedProbes = 0, printDocuments = 0, directoryReads = 0;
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
            await route.fulfill({json:{activeLabId:selected ? membership.id : null, memberships:[membership], labs:[]}});
        });
        await page.route('**/api/customer/home**', async route => {
            const confirmed = selected;
            await (confirmed ? nextHome.pending : firstHome.pending);
            await route.fulfill({json:{lab:confirmed ? membership : null, status:{open:true}, prices:[], album:{enabled:true,sizes:[],covers:[],packages:[],extras:[]}}}).catch(()=>{});
        });
        await page.route('**/api/customer/orders**', route => route.fulfill({json:{labId:membership.id, orders:[]}}));
        await page.route('**/api/customer/labs/lab-two/select', async route => {
            writes++;
            await select.pending;
            selected = true;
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
        await labButton.click();
        await logo.waitFor({timeout:3000});
        select.release();
        await page.waitForURL(url => url.searchParams.get('pbEntryDone') === 'lab',{timeout:8000});
        await logo.waitFor({timeout:5000});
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
    } finally {
        for (const blocker of [auth,directory,select,firstHome,nextHome]) blocker.release();
        await browser.close();
    }
});
