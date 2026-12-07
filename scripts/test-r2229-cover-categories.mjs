import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { cleanCoverGroupPalette, coverAudienceAmounts, projectCoverAudience } from '../dist/api/album-cover-audiences.js';
import { normalizeSharedAlbumPrices } from '../dist/api/album-shared-prices.js';

test('cover price validation and audience projection preserve independent amounts', () => {
    assert.deepEqual(coverAudienceAmounts({ price: '85000' }, false), { price: 85000, walkinPrice: 85000 });
    assert.deepEqual(coverAudienceAmounts({ price: 85000, walkinPrice: 120000 }, true), { price: 85000, walkinPrice: 120000 });
    assert.deepEqual(coverAudienceAmounts({ walkinPrice: 120000 }, true), { price: null, walkinPrice: 120000 });
    for (const price of [-1, 1.5, 9_000_000_001, ' ']) {
        assert.throws(() => coverAudienceAmounts({ price }, true), /album_cover_price_invalid/);
    }
    const catalog = {
        materials: [{ name: 'چرم', groupPalette: [{ colorValue: '#112233' }] }],
        variants: [{ prices: [{ colorId: 'color', price: 85000, walkinPrice: 120000 }, { colorId: 'retail', price: null, walkinPrice: 130000 }] }]
    };
    assert.deepEqual(projectCoverAudience(catalog, 'colleague', false), {
        materials: [{ name: 'چرم' }], variants: [{ prices: [{ colorId: 'color', price: 85000 }] }]
    });
    assert.deepEqual(projectCoverAudience(catalog, 'walkin', false).variants[0].prices.map(row => row.price), [120000, 130000]);
    assert.deepEqual(projectCoverAudience(catalog, 'colleague', true), catalog);
    assert.deepEqual(catalog.variants[0].prices[0], { colorId: 'color', price: 85000, walkinPrice: 120000 });
});

test('bulk defaults validate each audience without altering box shared pricing', () => {
    const sizes = new Set(['۲۰×۳۰']);
    const palette = [{ colorValue: '#abcdef', prices: { colleague: {'۲۰×۳۰': '42000'}, walkin: {'۲۰×۳۰': 66000} } }];
    assert.deepEqual(cleanCoverGroupPalette(palette, sizes), [{ colorValue: '#ABCDEF', prices: { colleague: {'۲۰×۳۰': 42000}, walkin: {'۲۰×۳۰': 66000} } }]);
    assert.throws(() => cleanCoverGroupPalette([...palette, ...palette], sizes), /album_cover_palette_invalid/);
    assert.throws(() => cleanCoverGroupPalette(palette, new Set()), /album_cover_price_reference_invalid/);
    const coverPrices = [{ colorId: 'blue', sizeLabel: '۲۰×۳۰', price: 11, walkinPrice: 22 },
        { colorId: 'red', sizeLabel: '۲۰×۳۰', price: 33, walkinPrice: 44 }];
    const body = { sharedAlbumPricing: true, coverColorPricing: true, coverCatalog: { variants: [{ prices: coverPrices }] },
        packageCatalog: { models: [{ colors: [{ prices: { '۲۰×۳۰': 7000 } }, {}] }] } };
    normalizeSharedAlbumPrices(body);
    assert.deepEqual(body.coverCatalog.variants[0].prices, coverPrices);
    assert.deepEqual(body.packageCatalog.models[0].colors[1].prices, { '۲۰×۳۰': 7000 });
});

test('editor round-trips existing unequal color prices and independent model overrides', () => {
    const code = readFileSync(new URL('./r2229-album-cover-editor.js.txt', import.meta.url), 'utf8');
    const helpers = vm.runInNewContext(code + '\n;({PB2229CoverRows, PB2229CatalogPayload, PB2229VerifyCoverSave})', {
        PB1380Title: (category, model) => category + ' · ' + model,
        PB2229LegacyPayload: () => ({ sharedAlbumPricing: true }),
        PB1384CollectGalleries: () => ({}), PB1383CollectImages: () => ({})
    });
    const settings = { coverGroupsRevision: 7, sizes: [{ id: 'm', label: '۲۰×۳۰' }],
        coverCatalog: {
            materials: [{ id: 'group', name: 'چرم', groupPalette: [{ colorValue: '#000000', prices: { colleague: {'۲۰×۳۰': 100}, walkin: {'۲۰×۳۰': 150} } }] }],
            types: [{ id: 'type', name: 'طرح یک' }],
            variants: [{ id: 'variant', materialId: 'group', typeId: 'type', attachedColorIds: ['white', 'black'], colorIds: ['white', 'black'],
                prices: [{ colorId: 'white', sizeId: 'm', price: 150, walkinPrice: 210 }, { colorId: 'black', sizeId: 'm', price: 100, walkinPrice: 150 }] }],
            colors: [{ id: 'black', colorValue: '#000000' }, { id: 'white', colorValue: '#FFFFFF' }]
        }
    };
    const rows = helpers.PB2229CoverRows(settings, [{ id: 'variant', colors: settings.coverCatalog.colors }]);
    assert.equal(rows[1].colors[0].colorValue, '#FFFFFF');
    assert.doesNotThrow(() => helpers.PB2229VerifyCoverSave(rows, settings));
    rows[1].colors[1].prices.walkin['۲۰×۳۰'] = 300;
    const updated = helpers.PB2229CatalogPayload(settings, rows, []);
    assert.equal(updated.coverGroupsRevision, 7);
    assert.equal(updated.coverCatalog.variants[0].prices[1].walkinPrice, 300);
    assert.equal(updated.coverCatalog.variants[0].prices[1].price, 100);
    assert.equal(updated.coverCatalog.materials[0].groupPalette[0].prices.walkin['۲۰×۳۰'], 150);
    assert.throws(() => helpers.PB2229VerifyCoverSave(rows, settings), /پیش‌نویس/);
});

test('cover-only payload omits legacy package data and retains shared color galleries', () => {
    const code = readFileSync(new URL('./r2229-album-cover-editor.js.txt', import.meta.url), 'utf8');
    const helpers = vm.runInNewContext(code + '\n;({PB2229CoverRows, PB2229CatalogPayload})', {
        PB2229LegacyPayload: () => ({}), PB1383CollectImages: () => ({}),
        PB1384CollectGalleries: (covers, packages) => Object.fromEntries([['cover', covers], ['package', packages]].map(([kind, rows]) =>
            [kind, Object.fromEntries(rows.map(row => [row.title, { colors: Object.fromEntries(row.colors.map(color => [color.colorValue, color.images])) }]))]))
    });
    const settings = { coverCatalog: { materials: [{ name: 'چرم', groupPalette: [{ colorValue: '#112233' }] }] },
        imageGalleries: { cover: { '§palette:چرم': { colors: { '#112233': ['photo'] } } } } };
    const covers = helpers.PB2229CoverRows(settings, []);
    // This orphan package could not be serialized as part of a cover save.
    const packages = [{ categoryId: 'missing', modelName: 'مدل قدیمی' }];
    const payload = helpers.PB2229CatalogPayload(settings, covers, packages, true);
    assert.equal(payload.preservePackages, true);
    assert.equal(payload.packageCatalog, undefined);
    assert.equal(payload.imageGalleries.cover['§palette:چرم'].colors['#112233'][0], 'photo');
    assert.equal(Object.keys(payload.imageGalleries.package).length, 0);
});

test('package draft detection keeps explicitly edited and unreadable legacy drafts', () => {
    const code = readFileSync(new URL('./r2229-album-cover-editor.js.txt', import.meta.url), 'utf8');
    const hasDraft = vm.runInNewContext(code + '\n;PB2234HasPackageDraft', {
        PB1380Models: () => [], PB1384CollectGalleries: () => ({ package: {} })
    });
    const settings = { sizes: [] };
    const orphan = [{ categoryId: 'old', modelName: 'مدل قدیمی' }];
    assert.equal(hasDraft(settings, orphan, { package: true }), true);
    assert.equal(hasDraft(settings, orphan, { package: false }), false);
    assert.equal(hasDraft(settings, orphan, {}), true);
    assert.equal(hasDraft(settings, [], {}), false);
});
