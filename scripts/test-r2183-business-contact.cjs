'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {test} = require('node:test');
const {patchServer, patchLabUi, patchPortal} = require('./r2183-business-contact.cjs');

const read = file => fs.readFileSync(file, 'utf8');

test('public landlines accept Persian digits and international notation, deduplicate and clear', async () => {
    const {normalizePublicLandlines} = await import('../dist/api/business-site-contact.js');
    assert.deepEqual(normalizePublicLandlines(['۰۲۱ ۴۴۵۵ ۶۶۷۷', '+98 (21) 4455-6677', '٠٢٦٣٢٢٢٣٣٤٤', '']),
        ['02144556677', '02632223344']);
    assert.deepEqual(normalizePublicLandlines([]), []);
    for (const invalid of ['02144556677', ['09123456789'], ['021'], ['javascript:1'], [null]]) {
        assert.throws(() => normalizePublicLandlines(invalid), {message: 'invalid_public_landlines', status: 400});
    }
});

test('both public contact pages show clickable office numbers and the saved map and directions', async () => {
    const {renderLabPage} = await import('../dist/api/lab-site-content.js');
    const {renderEquipmentPage} = await import('../dist/api/equipment-site-content.js');
    const {publicBusinessContact} = await import('../dist/api/business-site-contact.js');
    const business = {
        id: 'business', name: 'نمونه', location_address: 'خیابان بهار، پلاک ۶',
        location_lat: 35.712, location_lng: 51.412, public_landlines: ['02144556677', '02632223344'],
        pickup_phone: '09121110000', manager_mobile: '09121110001'
    };
    for (const render of [renderLabPage, renderEquipmentPage]) {
        const html = render(business, {phone: '02144556677'}, 'https://photobridge.ir', {pathname: '/contact'}).html;
        assert.equal((html.match(/href="tel:\+982144556677"/g) || []).length, 1);
        assert.match(html, /href="tel:\+982632223344"/);
        assert.match(html, /خیابان بهار، پلاک ۶/);
        assert.match(html, /maps\/search\/\?api=1&amp;query=35\.712%2C51\.412/);
        assert.match(html, /maps\/dir\/\?api=1&amp;destination=35\.712%2C51\.412/);
        assert.doesNotMatch(html, /09121110000|09121110001/);
    }
    for (const invalid of [null, '', 'not a coordinate', 91]) {
        assert.equal(publicBusinessContact({...business, location_lat: invalid}).directionsUrl, null);
    }
    assert.match(publicBusinessContact({...business, location_lat: 0}).directionsUrl, /destination=0%2C51/);
});

test('the frame store catalog provides contact info for its own published shop', async () => {
    const {handleCustomStorefront} = await import('../dist/api/custom-storefront.js');
    const shop = {
        id: 'frames', name: 'قاب', business_category: 'frame_chassis', location_address: 'نشانی فروشگاه',
        location_lat: 35.7, location_lng: 51.4, public_landlines: ['02144556677'], manager_mobile: '09121110001'
    };
    const res = {setHeader() {}};
    await handleCustomStorefront({method: 'GET', headers: {host: 'store.example.test'}}, res,
        new URL('https://store.example.test/api/storefront/catalog'), {
            publicOrigin: 'https://photobridge.ir', primaryHostname: 'photobridge.ir',
            pool: {query: async (sql, params) => {
                if (sql.includes('equipment_store_domains')) {
                    assert.deepEqual(params, ['store.example.test']);
                    return {rows: [{shop_id: shop.id, active: true, verified_at: true, routed_at: true}]};
                }
                assert.deepEqual(params, [shop.id]);
                return {rows: sql.includes('equipment_rental_shops') ? [shop] : []};
            }},
            sendJson(response, status, data) { Object.assign(response, {status, data}); }
        });
    assert.equal(res.status, 200);
    assert.equal(res.data.shop.production, true);
    assert.equal(res.data.shop.address, shop.location_address);
    assert.deepEqual(res.data.shop.landlines, ['02144556677']);
    assert.match(res.data.shop.directionsUrl, /destination=35\.7%2C51\.4/);
    assert.doesNotMatch(JSON.stringify(res.data), /09121110001/);
});

test('production payloads include the edit controls, scoped save fields and updated Lab Desktop hashes', () => {
    const server = read('dist/api/server.js'), fields = read('scripts/r2183-lab-contact-ui.js.txt');
    assert.equal(patchServer(server), server);
    assert.match(server, /public_landlines=COALESCE\(\$11::text\[\],lab_delivery_settings\.public_landlines\)/);
    assert.match(server, /public_landlines=COALESCE\(\$31::text\[\],public_landlines\)/);
    const portal = read('dist/api/equipment-rental-portal.html');
    assert.equal(patchPortal(portal, '', ''), portal);
    assert.match(portal, /id="addShopPublicLandline"/);
    assert.match(portal, /body\.publicLandlines=/);
    const bundle = 'assets/index-UIRefine-v655-r84.js';
    for (const root of ['dist/web', 'dist/web/lab-desktop-ui']) {
        const ui = read(root + '/' + bundle);
        assert.equal(patchLabUi(ui, fields), ui);
        assert.match(ui, /className:"pb2183LabLandlines"/);
        assert.match(read(root + '/index.html'), /siteContact=r2183/);
    }
    const root = 'dist/web/lab-desktop-ui';
    const items = JSON.parse(read(root + '/manifest.json')).files;
    for (const name of [bundle, 'index.html']) {
        const bytes = fs.readFileSync(root + '/' + name);
        assert.equal(items.find(item => item.name === name).sha256, createHash('sha256').update(bytes).digest('hex'));
    }
});
