// R2174: React owns the lower toolbar. Do not generate legacy proxy buttons.
export const legacyHeaderName = 'photobridge-r1372-third-header.js';
export function patchLegacyTariffHeader(source) {
    const marker = '/* PB2174 single tariff toolbar */';
    if (source.includes(marker)) return source;
    const anchor = 'function buttonSource(root){';
    if (source.split(anchor).length !== 2) throw new Error('R2174 legacy header source changed');
    // Both tariff audiences now render the same dedicated action row. The
    // existing render() clear(root) removes any stale proxy row and source flags.
    return source.replace(anchor, anchor + '\n '+marker+'\n if(root.querySelector(".labPrintPricingCard>.panelHead>.pb2173TariffActions,.walkinPricingCard>.panelHead>.pb2173TariffActions"))return null;');
}
export function versionLegacyHeader(html) {
    const url = /photobridge-r1372-third-header\.js(?:\?[^"'\s>]*)?/;
    if (!url.test(html)) return html;
    return html.replace(url, value => {
        if (/[?&]singleTariffToolbar=/.test(value)) return value.replace(/([?&]singleTariffToolbar=)[^&"'\s>]*/, '$1r2174');
        return value+(value.includes('?')?'&':'?')+'singleTariffToolbar=r2174';
    });
}
