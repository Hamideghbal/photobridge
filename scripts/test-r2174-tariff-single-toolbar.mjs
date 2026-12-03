import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { patchLegacyTariffHeader, versionLegacyHeader, legacyHeaderName } from './r2174-tariff-single-toolbar.mjs';
test('R2174 old header generator skips both tariff action rows and preserves other pages',()=>{
 const source=fs.readFileSync('dist/web/'+legacyHeaderName,'utf8');
 const changed=patchLegacyTariffHeader(source);
 const start=changed.indexOf('function buttonSource(root){'),end=changed.indexOf('function clear(root)',start);
 assert(start>=0&&end>start);
 const select=new Function(changed.slice(start,end)+';return buttonSource')();
 for(const kind of ['labPrintPricingCard','walkinPricingCard']){
  const root={querySelector:s=>s.includes('.'+kind+'>.panelHead>.pb2173TariffActions')?{}:s==='.labPrintPricingCard>.panelHead'?{}:null};
  assert.equal(select(root),null);
 }
 for(const [selector,kind] of [['.labCustomerSubnav','customers'],['.albumSettingsInnerTabs','album'],['.financeSectionTabs','finance'],['.labPrintPricingCard>.panelHead','pricing']]){
  const root={querySelector:s=>s===selector?{}:null};
  assert.equal(select(root).kind,kind);
 }
 assert.equal(patchLegacyTariffHeader(changed),changed);
 assert.doesNotThrow(()=>new Function(changed));
});
test('R2174 versioning is idempotent and preserves other query parameters',()=>{
 const html='<script src="/'+legacyHeaderName+'?v=r1376&customerRoutes=r1542"></script>';
 const next=versionLegacyHeader(html);
 assert(next.includes('customerRoutes=r1542&singleTariffToolbar=r2174'));
 assert.equal(versionLegacyHeader(next),next);
 assert.equal(versionLegacyHeader('<html/>'),'<html/>');
});
