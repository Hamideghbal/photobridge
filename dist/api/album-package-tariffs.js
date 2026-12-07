import { cleanCoverGroupPalette, coverAudienceAmounts } from './album-cover-audiences.js';

const invalid = () => Object.assign(Error('album_package_invalid'), { status: 400 });

export function packageDisplayName(material, model, includeDefault = false) {
    if (!model) return material || '';
    if (!material || (!includeDefault && material === 'کیف / باکس') || model.startsWith(material)) return model;
    return model === 'استاندارد' ? material : material + ' · ' + model;
}

export function readPackageRates(colleague, walkin, sizes) {
    if ([colleague, walkin].some(value => !value || typeof value !== 'object' || Array.isArray(value))) throw invalid();
    const labels = new Set([...Object.keys(colleague), ...Object.keys(walkin)]);
    return [...labels].flatMap(label => {
        if (!sizes.has(label)) throw invalid();
        const price = Object.hasOwn(colleague, label) ? colleague[label] : null;
        const walkinPrice = Object.hasOwn(walkin, label) ? walkin[label] : null;
        if ((price == null || price === '') && (walkinPrice == null || walkinPrice === '')) return [];
        const amounts = coverAudienceAmounts({ price, walkinPrice }, true);
        return [[label, [amounts.price, amounts.walkinPrice]]];
    });
}

export function cleanPackageGroups(groups, models, sizes) {
    if (groups.length > 60) throw invalid();
    const names = new Set();
    const clean = groups.map(group => {
        const name = typeof group?.name === 'string' ? group.name.trim() : '';
        const key = name.toLocaleLowerCase('fa-IR');
        if (!name || name.length > 100 || names.has(key)) throw invalid();
        names.add(key);
        return { name, active: group.active !== false, palette: cleanCoverGroupPalette(group.palette, sizes) };
    });
    const exactNames = new Set(clean.map(group => group.name));
    const seen = new Set();
    for (const model of models) {
        const name = typeof model?.modelName === 'string' ? model.modelName.trim() : '';
        const key = JSON.stringify([model?.materialName, name.toLocaleLowerCase('fa-IR')]);
        if (!exactNames.has(model?.materialName) || !name || name.length > 100 || seen.has(key)) throw invalid();
        seen.add(key);
    }
    return clean;
}

export function projectPackageRates(rows, materialsById, ratesById, audience) {
    const index = audience === 'walkin' ? 1 : 0;
    return rows.flatMap(row => {
        const rate = ratesById.get(row.id);
        if (rate && rate[index] == null) return [];
        const material = materialsById.get(row.id);
        return [{ ...row, modelName: packageDisplayName(material, row.modelName), price: rate ? rate[index] : row.price }];
    });
}
