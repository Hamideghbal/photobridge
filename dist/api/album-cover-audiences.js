const invalid = code => Object.assign(Error(code), { status: 400 });
const audiences = ['colleague', 'walkin'];

function amount(value) {
    if (value == null || value === '') return null;
    if (!['string', 'number'].includes(typeof value) || !/^\d+$/.test(String(value)) ||
        !Number.isSafeInteger(Number(value)) || Number(value) > 9_000_000_000) {
        throw invalid('album_cover_price_invalid');
    }
    return Number(value);
}

export function coverAudienceAmounts(row, independent) {
    const price = amount(row.price);
    const walkinPrice = independent ? amount(row.walkinPrice) : price;
    if (price == null && walkinPrice == null) throw invalid('album_cover_price_invalid');
    return { price, walkinPrice };
}

export function cleanCoverGroupPalette(input, sizeLabels) {
    if (input == null) return [];
    if (!Array.isArray(input) || input.length > 180) throw invalid('album_cover_palette_invalid');
    const seen = new Set();
    return input.map(color => {
        const colorValue = String(color?.colorValue || '').trim().toUpperCase();
        if (!/^#[0-9A-F]{6}$/.test(colorValue) || seen.has(colorValue)) throw invalid('album_cover_palette_invalid');
        seen.add(colorValue);
        const prices = {};
        for (const audience of audiences) {
            const rows = color.prices?.[audience] ?? {};
            if (!rows || typeof rows !== 'object' || Array.isArray(rows) || Object.keys(rows).length > 40)
                throw invalid('album_cover_palette_invalid');
            prices[audience] = Object.fromEntries(Object.entries(rows).flatMap(([size, value]) => {
                if (!sizeLabels.has(size)) throw invalid('album_cover_price_reference_invalid');
                const price = amount(value);
                return price == null ? [] : [[size, price]];
            }));
        }
        return { colorValue, prices };
    });
}

// Public or photographer responses contain only the selected audience's amounts.
export function projectCoverAudience(catalog, audience, includeInactive) {
    if (includeInactive) return catalog;
    return {
        ...catalog,
        variants: catalog.variants.map(variant => ({
            ...variant,
            prices: variant.prices.flatMap(({ price, walkinPrice, ...row }) => {
                const amount = audience === 'walkin' ? walkinPrice : price;
                return amount == null ? [] : [{ ...row, price: amount }];
            })
        })),
        materials: catalog.materials.map(({ groupPalette, ...material }) => material)
    };
}
