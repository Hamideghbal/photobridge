// R2172: late tariff delivery must accept the optimized content-addressed CSS bundle.
export const tariffCssName = 'photobridge-r1792-tariff-photo-options.css';
export function ensureTariffCss(html, source, readBoot) {
    if (!source.includes('/* R2171: identical photo-addon checkbox typography and geometry, inline with paper. */'))
        throw new Error('R2172 retouch stylesheet source missing');
    const direct = /(<link\b[^>]*\bhref\s*=\s*["'](?:\/|\.\/)?photobridge-r1792-tariff-photo-options\.css)(?:\?[^"']*)?(["'][^>]*>)/i;
    if (direct.test(html)) return html.replace(direct, '$1?v=r2173$2');
    const boot = html.match(/<link\b[^>]*\bhref\s*=\s*["'](?:\/|\.\/)?assets\/(photobridge-boot-[a-f0-9]{16}\.css)(?:\?[^"']*)?["'][^>]*>/i);
    if (boot && readBoot(boot[1]).includes(source)) return html;
    // Older/frozen native HTML may not have the source or a boot bundle. Add only
    // the missing stylesheet, using the same URL convention as R1792.
    if (!/<\/head\s*>/i.test(html)) throw new Error('R2172 HTML head missing');
    return html.replace(/<\/head\s*>/i, '<link rel="stylesheet" href="/'+tariffCssName+'?v=r2173">\n</head>');
}
