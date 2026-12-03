// R2173: final React render, not delayed DOM relocation.
export function patchTariffHeader(ui, once, region) {
    const toolbar = block => once(block, 'className:"headActions priceCatalogActions"', 'className:"headActions priceCatalogActions pb2173TariffActions"');
    ui = region(ui, 'function tw(', 'function Na(', block => {
        block = toolbar(block);
        block = once(block, 'x.useState({types:[],rates:{}}),pb1539Types=', 'x.useState({types:[],rates:{},pb2173Status:"loading"}),pb1539Types=');
        block = once(block, 'if(alive&&v.catalog)pb1539Set(v.catalog)}).catch(()=>{})', 'if(alive)pb1539Set(v.catalog||{types:[],rates:{},pb2173Status:"error"})}).catch(()=>{if(alive)pb1539Set(current=>({...current,pb2173Status:"error"}))})');
        return once(block, 'return e.jsxs(e.Fragment,{children:[', 'if(pb1539.pb2173Status||pb2167Papers.status!=="ready")return e.jsx(PB2173TariffLoading,{failed:pb1539.pb2173Status==="error"||pb2167Papers.status==="error",retry:()=>{if(pb1539.pb2173Status){pb1539Set(current=>({...current,pb2173Status:"loading"}));pb1539Reload().catch(()=>pb1539Set(current=>({...current,pb2173Status:"error"})))}if(pb2167Papers.status!=="ready")pb2167Papers.retry()}});return e.jsxs(e.Fragment,{children:[');
    });
    return region(ui, 'function Qj(', 'function Zj(', block => {
        block = toolbar(block);
        block = once(block, 'Me("/api/lab/print-catalog").catch(()=>({catalog:{types:[],walkinRates:{}}}))', 'Me("/api/lab/print-catalog").catch(()=>({catalog:{types:[],walkinRates:{},pb2173Status:"error"}}))');
        return once(block, 'return e.jsxs("section",{className:"walkinSettingsWorkspace",children:[', 'if(pb1777Catalog.pb2173Status||pb2167Papers.status!=="ready")return e.jsx(PB2173TariffLoading,{failed:pb1777Catalog.pb2173Status==="error"||pb2167Papers.status==="error",retry:()=>{if(pb1777Catalog.pb2173Status){pb1777SetCatalog(current=>({...current,pb2173Status:"loading"}));g().catch(()=>pb1777SetCatalog(current=>({...current,pb2173Status:"error"})))}if(pb2167Papers.status!=="ready")pb2167Papers.retry()}});return e.jsxs("section",{className:"walkinSettingsWorkspace",children:[');
    });
}
