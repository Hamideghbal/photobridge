'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { protectedWrite, blocked } = require('../subscription-guard.cjs');

test('local write access ends at the exact cached subscription boundary', () => {
    const expires = '2026-12-05T20:30:00Z';
    const end = Date.parse(expires);
    const shop = { active:true, activation_status:'approved', active_until:expires };
    assert.equal(blocked(shop, {active:true}, end - 1), null);
    assert.equal(blocked(shop, {active:true}, end).error, 'subscription_inactive');
    assert.equal(blocked({...shop,active_until:null}, {}, end), null);
    assert.equal(blocked({...shop,active_until:null,active:false}, {}, end).error, 'rental_shop_inactive');
    assert.equal(blocked({...shop,active_until:undefined}, {}, end).error, 'subscription_unverified');
});

test('expired Store still has read, renewal and availability routes', () => {
    assert.equal(protectedWrite('GET', '/api/rental/accounting'), false);
    assert.equal(protectedWrite('POST', '/api/rental/subscription/renewals'), false);
    assert.equal(protectedWrite('POST', '/api/rental/subscription/zibal/request'), false);
    assert.equal(protectedWrite('POST', '/api/rental/bookings/id/edit/availability'), false);
    for (const path of ['/api/rental/bookings','/api/rental/bookings/id/status',
        '/api/rental/accounting/manual-invoices','/api/rental/accounting/entries','/desktop/print-commitment','/desktop/resolve']) {
        assert.equal(protectedWrite('POST',path), true, path);
    }
});
