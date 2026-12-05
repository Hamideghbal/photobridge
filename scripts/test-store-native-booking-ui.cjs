const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Windows equipment Store reserves header space and keeps one action row through refreshes', async () => {
    const browser = await chromium.launch({
        executablePath: process.env.PB_BROWSER_EXECUTABLE || '/usr/bin/chromium',
        args: ['--no-sandbox']
    });
    try {
        const portal = read('dist/api/equipment-rental-portal.html');
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', dateStyle: 'short' }).format(new Date());
        for (const width of [1024, 1760]) {
            const page = await browser.newPage({ viewport: { width, height: 980 }, serviceWorkers: 'block' });
            page.setDefaultTimeout(10000);
            const booking = {
                id: 'test-booking', status: 'pending_approval', customer_name: 'Studio',
                rental_start: today, rental_end: today, item_titles: 'Camera'
            };
            const shop = { id: 'shop', name: 'Sofia', business_category: 'equipment_rental', active: true,
                rental_enabled: true, sale_enabled: true, activation_status: 'approved' };
            let revision = 1;
            let overviewReads = 0;
            await page.route('**/*', route => {
                const url = new URL(route.request().url());
                if (url.pathname === '/rental/bookings') {
                    const end = portal.lastIndexOf('</body>');
                    const html = portal.slice(0,end) + '<script src="/desktop-overlay.js"></script>' + portal.slice(end);
                    return route.fulfill({ contentType: 'text/html', body: html });
                }
                if (url.pathname === '/desktop-overlay.js') {
                    return route.fulfill({ contentType: 'text/javascript', body: read('apps/store-desktop/desktop-overlay.js') });
                }
                if (url.pathname === '/desktop/status') {
                    return route.fulfill({ json: { signedIn: true, online: true, shopId: shop.id, revision,
                        report: { ok: true, sent: 0, finishedAt: '2026-12-05T16:17:17Z' } } });
                }
                if (url.pathname === '/api/auth/me') {
                    return route.fulfill({ json: { user: { id: 'user', name: 'Manager' }, rentalShop: shop } });
                }
                if (url.pathname === '/api/rental/overview') {
                    overviewReads++;
                    return route.fulfill({ json: { shop, bookings: [booking], stats: {}, subscription: {},
                        items: [], saleItems: [], photographers: [], collaborationRequests: [],
                        saleOrders: [], shortages: [], returnShortages: [] } });
                }
                if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
                const file = path.join(root, 'dist/web', url.pathname);
                if (fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
                return route.fulfill({ status: 404, body: '' });
            });
            await page.goto('https://store.test/rental/bookings');
            await page.waitForFunction(() => document.body.classList.contains('pb1830CameraDesktop'));
            await page.evaluate(day => {
                selectRentalTab('bookings', { push: false, reloadExtra: false });
                pb843SetOfficeTab('calendar');
                window.pb904r2RenderDayPanel(day);
                window.pbRentalOpenBookingEdit = id => { window.testEdited = id; };
                window.pbR100F71OpenBookingDetails = id => { window.testInvoice = id; };
            }, today);
            const row = page.locator('#pb904r2DayPanelBody [data-pb-native-day-actions]');
            await row.waitFor();
            const checkLabels = async () => assert.deepEqual(await row.locator('button').allTextContents(), ['فاکتور','ویرایش آفیش']);
            await checkLabels();
            const geometry = await page.evaluate(() => {
                const bar = document.getElementById('desktopState').getBoundingClientRect();
                const buttons = [...document.querySelectorAll('#rentalDesktopPrimaryNav button[data-rental-desktop-tab]')]
                    .filter(button => button.getClientRects().length);
                return { top: bar.top, bottom: bar.bottom, navBottom: Math.max(...buttons.map(button => button.getBoundingClientRect().bottom)),
                    headerBottom: document.querySelector('header.top').getBoundingClientRect().bottom };
            });
            assert(geometry.top >= geometry.navBottom - 1, JSON.stringify(geometry));
            assert(geometry.bottom <= geometry.headerBottom + 1, JSON.stringify(geometry));
            await row.locator('[data-extension-booking-id]').click();
            assert.equal(await page.evaluate(() => window.testEdited), booking.id);
            await row.locator('[data-pb1830-invoice-id]').click();
            await page.waitForFunction(() => window.testInvoice === 'test-booking');
            await page.evaluate(day => {
                const panel = document.getElementById('pb904r2DayPanelBody');
                const current = panel.querySelector('[data-pb-native-day-actions]');
                for (let i = 0; i < 10; i++) window.pb904r2RenderDayPanel(day);
                if (current !== panel.querySelector('[data-pb-native-day-actions]')) throw Error('Identical redraw replaced the actions');
                window.testRawCard = false;
                new MutationObserver(() => {
                    if (panel.querySelector(':scope > [data-pb904r5-booking-id]')) window.testRawCard = true;
                }).observe(panel, { childList: true, subtree: true });
            }, today);
            const before = overviewReads;
            booking.notes = 'Updated by sync';
            revision++;
            await page.getByText('Updated by sync').waitFor();
            assert(overviewReads > before);
            await checkLabels();
            assert.equal(await page.evaluate(() => window.testRawCard), false);
            booking.status = 'returned';
            revision++;
            await page.waitForFunction(() => {
                const actions = document.querySelector('#pb904r2DayPanelBody [data-pb-native-day-actions]');
                return actions?.children.length === 1 && actions.firstElementChild.dataset.officeAction === 'invoice';
            });
            assert.equal(await page.evaluate(() => window.testRawCard), false);
            await page.close();
        }
    } finally {
        await browser.close();
    }
});
