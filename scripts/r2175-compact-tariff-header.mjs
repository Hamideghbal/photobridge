// R2175: a single compact fixed desktop tariff row; original React actions retain their handlers.
export function patchCompactTariffHeader(source) {
    if(source.includes('/* PB2175 fixed tariff */'))return source;
    const one=(a,b)=>{if(source.split(a).length!==2)throw Error('R2175 header anchor '+a);source=source.replace(a,()=>b)};
    one('if(root.querySelector(".labPrintPricingCard>.panelHead>.pb2173TariffActions,.walkinPricingCard>.panelHead>.pb2173TariffActions"))return null;',
        '/* PB2175 fixed tariff */\n const tariff=root.querySelector(".labPrintPricingCard>.panelHead>.pb2173TariffActions,.walkinPricingCard>.panelHead>.pb2173TariffActions");if(tariff)return {source:tariff.parentElement,kind:"pricing",compactTariff:true,selector:".pb2173TariffActions>button"};');
    one('function clear(root){','function clear(root){root.classList.remove("pb2175FixedTariff");');
    one("row.classList.toggle('pb1376ActionRow',data.kind==='pricing');",
        "row.classList.toggle('pb1376ActionRow',data.kind==='pricing');row.classList.toggle('pb2175TariffFixed',!!data.compactTariff);root.classList.toggle('pb2175FixedTariff',!!data.compactTariff);if(data.compactTariff){row.style.setProperty('--pb2175-row-height',Math.max(1,second.getBoundingClientRect().height)+'px');row.setAttribute('aria-label','عملیات تعرفه چاپ')}else{row.style.removeProperty('--pb2175-row-height');row.setAttribute('aria-label','زیرگزینه‌های بخش')}");
    one("if(data.kind==='pricing')label=","if(data.kind==='pricing'&&!data.compactTariff)label=");
    one("root.classList.add('pb1372HasThird');","root.classList.add('pb1372HasThird');if(data.compactTariff)requestAnimationFrame(()=>requestAnimationFrame(()=>pb2175FitTariff(root,data.source)));");
    one('function schedule(){',"function pb2175FitTariff(root,source){\n if(!root.classList.contains('pb2175FixedTariff')||!source.isConnected)return;\n const scroller=source.parentElement?.querySelector('.priceScroller');if(!scroller)return;\n const viewport=scroller.closest('.labRolePageScrollArea');\n const bounds=viewport?.getBoundingClientRect();\n const bottom=bounds?Math.min(innerHeight,bounds.bottom):innerHeight;\n const height=Math.max(150,Math.floor(bottom-scroller.getBoundingClientRect().top-18));\n if(scroller.style.getPropertyValue('--pb2175-table-height')!==height+'px')scroller.style.setProperty('--pb2175-table-height',height+'px');\n}\nfunction schedule(){");
    return source;
}
export function versionCompactHeader(html) {
    return html.replace(/(photobridge-r1372-third-header\.js[^"'\s>]*[?&]singleTariffToolbar=)r2174/g,'$1r2175');
}
