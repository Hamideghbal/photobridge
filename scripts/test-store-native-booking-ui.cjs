const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Windows equipment Store hides sync header, anchors active tab and keeps cards and actions through refreshes', async () => {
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
                rental_start: today, rental_end: today, item_titles: 'Camera', items: [{ itemId: 'item-camera', quantity: 1, title: 'Camera' }]
            };
            const shop = { active_until: null, id: 'shop', name: 'Sofia', business_category: 'equipment_rental', active: true,
                rental_enabled: true, sale_enabled: true, activation_status: 'approved' };
            const item = { id: 'item-camera', title: 'Camera', category: 'camera', brand:'Sony', active: true,
                stock_total: 1, daily_price: 100, deposit_amount: 0 };
            const saleItem={id:'sale-lens',title:'Lens',category:'lens',brand:'Canon',active:true,stock_total:1,sale_price:1000};
            let revision = 1;
            let online = true;
            let appVersion = null;
            let overviewReads = 0;
            let reverseKeys = false;
            let liveReads = 0;
            let availabilityReads = 0;
            let businessWrites = 0;
            const registrations = [];
            let invitationSms = 0;
            const resendRequests=[];
            let smsFailure=false;
            let photographerSynced = false;
            const candidateId = 'c3763739-b064-46e7-9af7-44792e61fd1c';

            const imageUrl = expiry => '/api/album-asset/' + Buffer.from(JSON.stringify({
                k:'test/camera.jpg',n:'camera.jpg',c:'image/jpeg',e:expiry
            })).toString('base64url') + '.signature';
            let generatedAt = 'sync-1';
            await page.route('**/*', route => {
                const url = new URL(route.request().url());
                if (url.pathname === '/rental/bookings') {
                    const end = portal.lastIndexOf('</body>');
                    const html = (portal.slice(0,end) + '<script src="/desktop-overlay.js"></script>' + portal.slice(end)).replace(/<head([^>]*)>/i, '<head$1><script>window.__PB_DESKTOP_APP__=true;window.__PB_DESKTOP_PRINT__=async()=>({ok:true});</script>');
                    return route.fulfill({ contentType: 'text/html', body: html });
                }
                if (url.pathname === '/desktop-overlay.js') {
                    return route.fulfill({ contentType: 'text/javascript', body: read('apps/store-desktop/desktop-overlay.js') });
                }
                if (url.pathname === '/desktop/status') {
                    return route.fulfill({ json: { signedIn: true, online, appVersion, shopId: shop.id, revision,
                        report: { ok: true, sent: 0, finishedAt: '2026-12-05T16:17:17Z' } } });
                }
                if (url.pathname === '/api/auth/me') {
                    return route.fulfill({ json: { user: { id: 'user', name: 'Manager' }, rentalShop: shop } });
                }
                if (url.pathname === '/api/rental/live') {
                    liveReads++;
                    return route.fulfill({ json: { version: String(revision), pendingCount: 1, pending: [], activeCount: 0 } });
                }
                if (url.pathname === '/api/rental/availability') {
                    availabilityReads++;
                    return route.fulfill({ json: { items: [] } });
                }
                if (url.pathname === '/api/rental/photographers/pre-register') {
                    registrations.push(route.request().postDataJSON());
                    const {name,mobile}=registrations.at(-1);
                    return route.fulfill({ json:{photographer:{id:candidateId,name,mobile,preRegistered:true}} });
                }
                if (url.pathname === '/desktop/sync' && registrations.length) {
                    photographerSynced = true;
                    return route.fulfill({ json:{pulled:true} });
                }
                if (url.pathname === '/api/rental/photographer-invites/send-sms') {invitationSms++;resendRequests.push(route.request().postDataJSON());return smsFailure?route.fulfill({status:503,json:{error:'sms_not_configured'}}):route.fulfill({json:{ok:true,sms:{sent:true,reference:'test-sms'}}});}
                if (url.pathname === '/api/rental/overview') {
                    overviewReads++;
                    const payload = { shop, bookings: [booking], stats: {}, subscription: {}, generatedAt,
                        items: [{...item,image_urls:[imageUrl(revision)],thumbnail_urls:[imageUrl(revision)]}], saleItems: [saleItem], photographers: photographerSynced?[{
                            user_id:candidateId,...registrations.at(-1),active:true,pre_registered:true,
                            office_preregistration_name:registrations.at(-1).name
                        }]:[], collaborationRequests: [],
                        saleOrders: [], shortages: [], returnShortages: [] };
                    return route.fulfill({ json: reverseKeys ? Object.fromEntries(Object.entries(payload).reverse()) : payload });
                }
                if (['/api/rental/bookings','/api/rental/accounting/manual-invoices','/api/rental/subscription/renewals'].includes(url.pathname) && route.request().method()==='POST') businessWrites++;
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
            const checkHeader = async () => {
                const geometry = await page.evaluate(() => {
                    const bar = document.getElementById('desktopState');
                    const active = document.querySelector('#rentalDesktopPrimaryNav [data-rental-desktop-tab].active');
                    const line = getComputedStyle(active, '::after');
                    const moving = document.querySelector('#rentalDesktopPrimaryNav .pbR100F96MovingIndicator');
                    return { barInHeader: Boolean(bar.closest('header.top')), barVisible: Boolean(bar.getClientRects().length),
                        barInSettings: bar.parentElement.id === 'settings', position: getComputedStyle(active).position,
                        lineDisplay: line.display, lineBottom: line.bottom, lineLeft: line.left, lineRight: line.right,
                        movingDisplay: moving ? getComputedStyle(moving).display : 'none' };
                });
                assert.equal(geometry.barInHeader, false);
                assert.equal(geometry.barVisible, true);
                assert.equal(geometry.barInSettings, false);
                assert.equal(geometry.position, 'relative');
                assert.equal(geometry.lineDisplay, 'block');
                assert.equal(geometry.lineBottom, '2px');
                assert.equal(geometry.lineLeft, '7px');
                assert.equal(geometry.lineRight, '7px');
                assert.equal(geometry.movingDisplay, 'none');
            };
            await checkHeader();
            const stockBefore = availabilityReads;
            await page.evaluate(() => window.dispatchEvent(new Event('pb:store-stock-changed')));
            await page.waitForTimeout(400);
            assert.equal(availabilityReads, stockBefore, 'hidden pending pane must not query availability');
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
            // An unchanged equipment view must retain its actual card and image nodes,
            // including across unrelated booking updates and differently ordered JSON.
            await page.evaluate(() => selectRentalTab('items', { reloadExtra: false }));
            await page.locator('#itemsList .rentalItemCard').waitFor();
            await checkHeader();
            await page.evaluate(() => {
                window.testCard = document.querySelector('#itemsList .rentalItemCard');
                window.testImage = window.testCard.querySelector('img');
                if (!window.testImage) throw Error('Expected equipment image');
                // Exercise even explicit repeated renderer calls, not only the overlay guard.
                window.testCategoryChip=document.querySelector('#itemsCategoryFilters [data-category-filter="camera"]');
                window.testBrandChip=document.querySelector('#itemsBrandFilters [data-brand-filter="Sony"]');
                if(!window.testCategoryChip||!window.testBrandChip)throw Error('Missing category or brand chip');
                for(let i=0;i<5;i++)renderItems();
                if(window.testCategoryChip!==document.querySelector('#itemsCategoryFilters [data-category-filter="camera"]')||window.testBrandChip!==document.querySelector('#itemsBrandFilters [data-brand-filter="Sony"]'))throw Error('Repeated inventory renderer replaced header buttons');
                if(window.testCard!==document.querySelector('#itemsList .rentalItemCard')||window.testImage!==document.querySelector('#itemsList .rentalItemCard img'))throw Error('Repeated inventory renderer replaced loaded nodes');
            });
            await page.locator('#itemsCategoryFilters [data-category-filter="camera"]').click();
            await page.waitForFunction(()=>window.testCategoryChip.classList.contains('active'));
            assert.equal(await page.evaluate(()=>window.testBrandChip===document.querySelector('#itemsBrandFilters [data-brand-filter="Sony"]')),true);
            await page.waitForTimeout(350);
            assert.equal(await page.evaluate(()=>getComputedStyle(window.testCategoryChip).animationName),'none');
            await page.evaluate(()=>selectRentalTab('sales',{reloadExtra:false}));
            await page.locator('#saleItemsList .saleCard').waitFor();
            await page.evaluate(()=>{window.savedSale=document.querySelector('#saleItemsList .saleCard');selectRentalTab('items',{reloadExtra:false});});
            await page.locator('#itemsList .rentalItemCard').waitFor();
            await page.evaluate(()=>selectRentalTab('sales',{reloadExtra:false}));
            await page.locator('#saleItemsList .saleCard').waitFor();
            assert.equal(await page.evaluate(()=>window.savedSale===document.querySelector('#saleItemsList .saleCard')),true);
            await page.evaluate(()=>selectRentalTab('items',{reloadExtra:false}));
            await page.locator('#itemsList .rentalItemCard').waitFor();
            assert.equal(await page.evaluate(()=>window.testCategoryChip===document.querySelector('#itemsCategoryFilters [data-category-filter="camera"]')&&window.testCategoryChip.classList.contains('active')),true);
            async function waitForRead() {
                const before = overviewReads;
                revision++;
                await page.waitForFunction(() => true);
                await assert.doesNotReject(async () => {
                    const deadline = Date.now() + 8000;
                    while (overviewReads <= before && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
                    assert(overviewReads > before);
                });
                // Ensure the asynchronous overview handler has applied its result.
                await page.waitForFunction(() => {
                    const bar = document.getElementById('desktopState');
                    return !bar.title.includes('نمایش پس از بستن فرم');
                });
            }
            await page.evaluate(() => {
                const original = window.render;
                window.testOverviewRenders = 0;
                window.render = function(...args) { window.testOverviewRenders++; return original.apply(this, args); };
            });
            // Native counts come from the already-synchronized overview.
            // Neither the periodic timer nor a forced poll should rebuild it.
            const reads = overviewReads;
            const liveBefore = liveReads;
            await page.evaluate(() => fetchRentalLive());
            await page.waitForTimeout(2600);
            assert.equal(liveReads, liveBefore);
            assert.equal(overviewReads, reads);
            assert.equal(await page.evaluate(() => window.testOverviewRenders), 0);
            reverseKeys = true;
            generatedAt = 'sync-4';
            await waitForRead();
            await page.waitForTimeout(150);
            assert.equal(await page.evaluate(() => window.testOverviewRenders), 0, 'metadata-only revision must not render');
            booking.notes = 'Unrelated booking update';
            await waitForRead();
            await page.waitForFunction(() => data.bookings[0].notes === 'Unrelated booking update');
            assert.equal(await page.evaluate(() => window.testCard === document.querySelector('#itemsList .rentalItemCard')), true);
            assert.equal(await page.evaluate(() => window.testImage === document.querySelector('#itemsList .rentalItemCard img')), true);
            item.daily_price = 250;
            await waitForRead();
            await page.waitForFunction(() => data.items[0].daily_price === 250 && window.testCard !== document.querySelector('#itemsList .rentalItemCard'));
            assert.equal(await page.evaluate(() => window.testImage === document.querySelector('#itemsList .rentalItemCard img')), true, 'price-only change must retain the loaded photo');
            assert.equal(await page.evaluate(() => window.testOverviewRenders),0,'an item price update must render only the active tab');
            assert.equal(await page.evaluate(()=>window.testCategoryChip===document.querySelector('#itemsCategoryFilters [data-category-filter="camera"]')&&window.testBrandChip===document.querySelector('#itemsBrandFilters [data-brand-filter="Sony"]')),true,'price update must preserve category and brand button identity');
            await page.evaluate(() => selectRentalTab('settings', { reloadExtra: false }));
            const badge = page.locator('#pbStoreStatusHome #desktopState > span');
            await badge.waitFor({ state: 'visible' });
            assert.equal(await page.locator('#settings #desktopState').count(),0);
            assert.equal(await page.locator('#desktopSyncAction:visible, #desktopSyncDetail:visible').count(),0);
            const visibleRevision = await page.evaluate(() => window.__PB_STORE_UI_REVISION__.match(/r[0-9]+/)?.[0]);
            assert(visibleRevision);
            assert((await badge.innerText()).includes(visibleRevision));
            online = false;
            appVersion = '1.0.175';
            await page.waitForFunction(() => document.querySelector('#pbStoreStatusHome #desktopState > span')?.textContent === 'PhotoBridge Store 1.0.175 · آفلاین');
            online = true;
            await page.waitForFunction(() => document.querySelector('#pbStoreStatusHome #desktopState > span')?.textContent === 'PhotoBridge Store 1.0.175 · آنلاین');
            shop.active_until = '2000-01-01T00:00:00Z';
            await waitForRead();
            await page.waitForFunction(() => data.shop.active_until === '2000-01-01T00:00:00Z');
            const expired = await page.evaluate(async () => {
                const post = path => fetch(path,{method:'POST',body:'{}'});
                const booking = await post('/api/rental/bookings');
                const invoice = await post('/api/rental/accounting/manual-invoices');
                const renew = await post('/api/rental/subscription/renewals');
                return [booking.status,invoice.status,renew.status,(await booking.json()).error];
            });
            assert.deepEqual(expired,[423,423,200,'subscription_inactive']);
            assert.equal(businessWrites,1,'only renewal may reach the local host');
            shop.active_until = null;
            await waitForRead();
            await page.waitForFunction(() => data.shop.active_until === null);
            assert.equal(await page.evaluate(async () => (await fetch('/api/rental/bookings',{method:'POST',body:'{}'})).status),200);
            assert.equal(businessWrites,2);
            await page.evaluate(() => {
                selectRentalTab('photographers',{reloadExtra:false});
                document.getElementById('rentalInviteName').value='نام پیش‌ثبت‌نام';
                document.getElementById('rentalInviteMobile').value='۰۹۱۲۱۲۳۴۵۶۷';
                document.getElementById('preRegisterRentalPhotographer').click();
            });
            await page.waitForFunction(id => data.photographers.some(row=>row.user_id===id),candidateId);
            assert.deepEqual(registrations,[{name:'نام پیش‌ثبت‌نام',mobile:'09121234567'}]);
            assert.equal(invitationSms,0,'office preregistration must not send an invitation');
            const selection=await page.evaluate(id=>{
                const option=document.querySelector('#bookingPhotographerSelect option[value="'+id+'"]');
                const form=document.querySelector('#bookingForm');
                setBookingPhotographerMode('existing');
                form.photographerId.value=id;
                document.getElementById('bookingSmsExistingPhotographer').checked=true;
                const sms=pb904r21BookingSmsSelection(form).enabled;
                setBookingPhotographerMode('new');
                form.photographerMobile.value='09121234567';
                return {name:option.textContent,sms,typedSms:pb904r21BookingSmsSelection(form).enabled};
            },candidateId);
            assert.match(selection.name,/نام پیش‌ثبت‌نام/);
            assert.equal(selection.sms,false,'booking the preregistered photographer must not send an invitation');
            assert.equal(selection.typedSms,false,'typing an existing preregistered number must not send an invitation');

            // The real portal must not issue an invitation until the manager chooses documents.
            await page.evaluate(id=>{void window.pb904r22ResendInviteByUser(id)},candidateId);
            const resend=page.locator('#pb2215ResendDocuments');
            await resend.waitFor({state:'visible'});
            assert.equal(await resend.locator('input:checked').count(),0);
            assert.equal(invitationSms,0);
            await resend.locator('[data-cancel]').click();
            await resend.waitFor({state:'detached'});
            assert.equal(invitationSms,0);
            await page.evaluate(id=>{void window.pb904r22ResendInviteByUser(id)},candidateId);
            await resend.waitFor({state:'visible'});
            await resend.locator('[name="nationalId"]').check();
            await resend.locator('[type="submit"]').click();
            await page.waitForFunction(()=>!document.getElementById('pb2215ResendDocuments'));
            assert.equal(invitationSms,1);
            await page.locator('#storeNoticeOk').click();
            assert.deepEqual(resendRequests[0].requiredFields,{nationalId:true,birthCertificateNo:false,businessLicenseNo:false,businessLicenseImage:false});
            await page.evaluate(id=>{void window.pb904r22ResendInviteByUser(id)},candidateId);
            await resend.waitFor({state:'visible'});
            await resend.locator('[type="submit"]').click();
            await page.waitForFunction(()=>!document.getElementById('pb2215ResendDocuments'));
            assert.equal(invitationSms,2);
            await page.locator('#storeNoticeOk').click();
            assert.deepEqual(resendRequests[1].requiredFields,{nationalId:false,birthCertificateNo:false,businessLicenseNo:false,businessLicenseImage:false});

            await page.evaluate(id=>{void window.pb904r22ResendInviteByUser(id)},candidateId);
            await resend.waitFor({state:'visible'});
            smsFailure=true;
            await resend.locator('[name="businessLicenseImage"]').check();
            await resend.locator('[type="submit"]').click();
            await page.waitForFunction(()=>document.querySelector('#pb2216ResendStatus')?.dataset.state==='error');
            assert.match(await resend.locator('#pb2216ResendStatus').innerText(),/تنظیم نشده/);
            assert.equal(await resend.locator('[name="businessLicenseImage"]').isChecked(),true);
            assert.equal(invitationSms,3);
            assert.equal(resendRequests[2].resend,true);
            await resend.locator('[data-cancel]').click();
            await resend.waitFor({state:'detached'});
            await page.close();
        }
    } finally {
        await browser.close();
    }
});
