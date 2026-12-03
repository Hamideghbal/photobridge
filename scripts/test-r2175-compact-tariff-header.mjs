import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchLegacyTariffHeader,legacyHeaderName} from './r2174-tariff-single-toolbar.mjs';
import {patchCompactTariffHeader,versionCompactHeader} from './r2175-compact-tariff-header.mjs';
test('R2175 both tariff screens use one fixed header source, no shortened labels',()=>{
 const source=fs.readFileSync('dist/web/'+legacyHeaderName,'utf8');
 const changed=patchCompactTariffHeader(patchLegacyTariffHeader(source));
 const start=changed.indexOf('function buttonSource(root){'),end=changed.indexOf('function clear(root)',start);
 const select=new Function('pb1425CustomersSource','location',changed.slice(start,end)+';return buttonSource')((root,native)=>native,{pathname:'/lab/settings/prices',hash:''});
 for(const kind of ['labPrintPricingCard','walkinPricingCard']){
  const parent={},toolbar={parentElement:parent};
  const data=select({querySelector:s=>s.includes('.'+kind+'>.panelHead>.pb2173TariffActions')?toolbar:null});
  assert.equal(data.source,parent);assert.equal(data.compactTariff,true);assert.equal(data.selector,'.pb2173TariffActions>button');
 }
 assert(changed.includes("if(data.kind==='pricing'&&!data.compactTariff)label="));
 assert(changed.includes('second.getBoundingClientRect().height'));
 assert(changed.includes('root.classList.remove("pb2175FixedTariff")'));
 assert.equal(patchCompactTariffHeader(changed),changed);
 assert.doesNotThrow(()=>new Function(changed));
});
test('R2175 both table headings sticky and original desktop toolbar hidden',()=>{
 const css=fs.readFileSync('dist/web/photobridge-r1792-tariff-photo-options.css','utf8');
 assert.match(css,/priceScroller>\.priceGrid\.head\{\s*position:sticky!important/);
 assert.match(css,/pb1797TariffTable thead th\{\s*position:sticky!important/);
 assert.match(css,/\.panelHead\.pb1372Source:has\(>\.pb2173TariffActions\)\{\s*display:none!important/);
 assert.equal(versionCompactHeader('<script src="/photobridge-r1372-third-header.js?v=r1425&singleTariffToolbar=r2174">'),'<script src="/photobridge-r1372-third-header.js?v=r1425&singleTariffToolbar=r2175">');
});
