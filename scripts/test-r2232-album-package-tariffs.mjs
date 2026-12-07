import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanPackageGroups, projectPackageRates, readPackageRates } from '../dist/api/album-package-tariffs.js';
import { normalizeSharedAlbumPrices } from '../dist/api/album-shared-prices.js';
import { applyAlbumColorImages } from '../dist/api/album-color-images.js';

test('independent package prices keep zero, missing prices and legacy prices distinct', () => {
    const sizes = new Set(['۲۰×۳۰', '۳۰×۴۰']);
    const rates = readPackageRates({ '۲۰×۳۰': 0 }, { '۲۰×۳۰': 12000, '۳۰×۴۰': 30000 }, sizes);
    assert.deepEqual(rates, [['۲۰×۳۰', [0, 12000]], ['۳۰×۴۰', [null, 30000]]]);
    assert.throws(() => readPackageRates({ missing: 100 }, {}, sizes), /album_package_invalid/);
    const rows = [{ id: 'legacy', modelName: 'مدل قدیمی', price: 25000 }, { id: 'first', modelName: 'مدل یک', price: 0 },
        { id: 'second', modelName: 'مدل دو', price: 30000 }];
    const materials = new Map([['first', 'باکس چوبی'], ['second', 'باکس چوبی']]);
    const amounts = new Map([['first', rates[0][1]], ['second', rates[1][1]]]);
    assert.deepEqual(projectPackageRates(rows, materials, amounts, 'colleague').map(row => [row.modelName, row.price]),
        [['مدل قدیمی', 25000], ['باکس چوبی · مدل یک', 0]]);
    assert.deepEqual(projectPackageRates(rows, materials, amounts, 'walkin').map(row => row.price), [25000, 12000, 30000]);
});

test('package groups retain empty groups and upcoming model defaults without flattening color prices', () => {
    const groups = [{ name: 'باکس چوبی', palette: [{ colorValue: '#112233', prices: { walkin: { small: 60000 } } }] },
        { name: 'کیف', palette: [] }];
    const models = [{ materialName: 'باکس چوبی', modelName: 'مدل یک', colors: [
        { prices: { small: 40000 }, walkinPrices: { small: 60000 } },
        { prices: { small: 20000 }, walkinPrices: {} }
    ] }];
    assert.deepEqual(cleanPackageGroups(groups, models, new Set(['small'])), [
        { name: 'باکس چوبی', active: true, palette: [{ colorValue: '#112233', prices: { colleague: {}, walkin: { small: 60000 } } }] },
        { name: 'کیف', active: true, palette: [] }
    ]);
    const body = { sharedAlbumPricing: true, coverColorPricing: true, packageCatalog: { groups, models } };
    normalizeSharedAlbumPrices(body);
    assert.deepEqual(models[0].colors.map(color => color.prices.small), [40000, 20000]);
});

test('both package audiences display a color photo before the default model photo', () => {
    const packages = ['#112233', '#445566'].map(colorValue => ({ modelName: 'مدل', colorValue, imageData: 'model-photo' }));
    const walkinPackages = structuredClone(packages);
    const projected = applyAlbumColorImages({ packages, walkinPackages }, { package: { 'مدل': { '#112233': 'color-photo' } } });
    assert.deepEqual(projected.packages.map(row => row.imageData), ['color-photo', 'model-photo']);
    assert.deepEqual(projected.walkinPackages.map(row => row.imageData), ['color-photo', 'model-photo']);
});
