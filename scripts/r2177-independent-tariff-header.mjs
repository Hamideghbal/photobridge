// R2177: real React portal; never place tariff action buttons in the secondary nav.
export function patchIndependentTariffUi(ui,once,region,component) {
    if(ui.includes('function PB2177TariffActions('))return ui;
    const toolbar=part=>once(part,'e.jsxs("div",{className:"headActions priceCatalogActions pb2173TariffActions",children:[','e.jsxs(PB2177TariffActions,{children:[');
    ui=region(ui,'function tw(','function Na(',toolbar);
    ui=region(ui,'function Qj(','function Zj(',toolbar);
    return ui+'\n'+component+'\n';
}
export function suppressLegacyTariff(source){
    const anchor='function buttonSource(root){';
    if(source.includes('/* PB2177 no legacy tariff proxy */'))return source;
    if(source.split(anchor).length!==2)throw Error('R2177 legacy header anchor');
    return source.replace(anchor,anchor+'\n /* PB2177 no legacy tariff proxy */\n if(root.querySelector(".pb2177TariffMarker,.pb2177TariffThirdHeader"))return null;');
}
export function versionIndependentTariff(html){
    return html.replace(/(photobridge-r1372-third-header\.js[^"'\s>]*[?&]singleTariffToolbar=)r217[45]/g,'$1r2177');
}
