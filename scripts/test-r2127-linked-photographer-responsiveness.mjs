import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { beginAccountChecks, patchServer, placeLogoutAfterViewport } from './enable-r2127-linked-photographer-responsiveness.mjs';

test('a verified photographer is offered before a slow linked portal completes', async () => {
    let finishShop;
    const shop = new Promise(resolve => { finishShop = resolve; });
    const state = beginAccountChecks(['photographer', 'rental', 'lab'], portal =>
        portal === 'rental' ? shop : portal === 'lab' ? null : { portal, name: 'Studio' }
    );
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(state.pending, true);
    assert.deepEqual(state.accounts.map(account => account.portal), ['photographer']);
    finishShop({ portal: 'rental', uncertain: true });
    await state.done;
    assert.equal(state.pending, false);
    assert.equal(state.uncertain, true);
    assert.deepEqual(state.accounts.map(account => account.portal), ['photographer']);
});

test('Gallery billing completes with one available client for a linked admin number', async () => {
    const generated = fs.readFileSync('dist/api/server.js', 'utf8');
    const start = generated.indexOf('async function isUnlimitedAdminPhotographer(');
    const end = generated.indexOf('function galleryInlineUrl', start);
    assert(start >= 0 && end > start);
    let released = false;
    const calls = [];
    const client = {
        release() { released = true; },
        async query(statement) {
            calls.push(statement);
            if (statement.includes('WHERE id=$1')) return { rows: [{ mobile: '09121111111' }] };
            assert.match(statement, /platform_role='platform_admin' AND active=true/);
            return { rows: [{ mobile: '+989121111111' }] };
        }
    };
    const snapshot = vm.runInNewContext(generated.slice(start, end) + ';photographerGalleryBillingSnapshot', {
        pool: { connect: async () => client, query: () => assert.fail('borrowed a second client') },
        photographerWalletEnsure: async db => assert.equal(db, client),
        photographerEffectivePrice: async db => {
            assert.equal(db, client);
            return { enabled: true, customer_enabled: true, effective_price: 200 };
        },
        normalizeMobile: value => value.replace(/^\+98/, '0'),
        CLIENT_GALLERY_SERVICE_KEY: 'client_gallery',
        galleryCreationOffer: async (db, _, { unlimited, standardFee }) => {
            assert.equal(db, client); assert.equal(unlimited, true); assert.equal(standardFee, 0);
            return { balance: 0, fee: 0 };
        },
        galleryServiceMaxPhotos: () => 100, galleryPreviewMaxEdge: () => 1280,
        galleryPreviewQuality: () => 58, galleryLifetimeDays: () => 45, galleryPostCompletionDays: () => 7
    });
    const result = await snapshot('linked-viewer');
    assert.equal(result.unlimited, true);
    assert.equal(result.canCreate, true);
    assert.equal(calls.length, 2);
    assert.equal(released, true);
    assert.match(generated, /const cfg = await serviceWalletSettings\(c\);\s+if \(cfg.customerInitialCredit/);
});

test('photographer logout revokes only the selected cookie without loading the role', async () => {
    const generated = fs.readFileSync('dist/api/server.js', 'utf8');
    const start = generated.indexOf('/* PB2127 scoped photographer logout */');
    const end = generated.indexOf('// PB2110 scoped mobile rental logout:', start);
    const cookieStart = generated.indexOf('function sessionCookieName(');
    const namesEnd = generated.indexOf('function isAdminImpersonationRequest(', cookieStart);
    const cookieEnd = generated.indexOf('function tokenHash(');
    const clearStart = generated.indexOf('function clearSessionCookie(');
    assert(start > 0 && end > start && start < generated.indexOf('const a = await auth(req);', end));
    assert.equal(patchServer(generated), generated);
    const entries = [];
    let expired;
    const revoke = vm.runInNewContext(generated.slice(cookieStart, namesEnd) + generated.slice(clearStart, cookieEnd) +
        '\n(async function(req,res,url){' + generated.slice(start, end) + '})',
        {
            process: { env: { NODE_ENV: 'production' } },
            requestPortal: req => req.headers['x-photobridge-portal'],
            bearerToken: req => req.headers.authorization,
            pb2079PreviewScope: req => req.preview ? {} : null,
            cookie: (req, key) => req.cookies?.[key],
            tokenHash: value => 'hash:' + value,
            pool: { query: async (...args) => entries.push(args) },
            sendJson: (_, status, data) => ({ status, data })
        });
    const response = { setHeader: (_, value) => { expired = value; } }, url = { pathname: '/api/auth/logout' };
    const req = { method: 'POST', headers: { 'x-photobridge-portal': 'photographer' },
        cookies: { photobridge_photographer_session: 'photo', photobridge_admin_session: 'admin', lablink_session: 'legacy' } };
    const result = await revoke(req, response, url);
    assert.equal(result.status, 200); assert.equal(result.data.ok, true);
    assert.equal(entries.length, 1); assert.equal(entries[0][1][0], 'hash:photo');
    assert.equal(expired.length, 1); assert.match(expired[0], /^photobridge_photographer_session=;/);
    for (const other of [{ ...req, preview: true }, { ...req, method: 'GET' },
        { ...req, headers: { ...req.headers, authorization: 'Bearer temporary' } },
        { ...req, headers: { 'x-photobridge-portal': 'admin' } }]) {
        assert.equal(await revoke(other, response, url), undefined);
    }
    assert.equal(entries.length, 1);
});

test('the mobile logout handler reads the viewport after the mobile viewport tag', () => {
    const input = '<head><script id="pb2112PhotographerLogout">install()</script><meta name="viewport" content="width=device-width"></head>';
    const moved = placeLogoutAfterViewport(input);
    assert(moved.indexOf('name="viewport"') < moved.indexOf('id="pb2112PhotographerLogout"'));
    assert.equal(placeLogoutAfterViewport(moved), moved);
    const built = fs.readFileSync('dist/web/index.html', 'utf8');
    assert.match(built, /<meta[^>]+name="viewport"[^>]*><script id="pb2112PhotographerLogout">/);
});
