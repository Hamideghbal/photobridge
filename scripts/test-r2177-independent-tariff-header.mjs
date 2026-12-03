import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchIndependentTariffUi,suppressLegacyTariff,versionIndependentTariff} from './r2177-independent-tariff-header.mjs';
const component=fs.readFileSync('scripts/r2177-tariff-header-react.js.txt','utf8');
test('third row geometry starts exactly at second row bottom and matches its height',()=>{
 const geometry=new Function(component+';return pb2177TariffGeometry')();
 assert.deepEqual(geometry({bottom:112,height:44},900),{top:112,height:44,bottom:156});
 assert.deepEqual(geometry({bottom:136,height:48},900),{top:136,height:48,bottom:184});
 assert.equal(geometry({bottom:0,height:0},900),null);
});
test('both tariff components render only one action portal and keep the original handlers',()=>{
 const fixture='function tw(){return e.jsxs("div",{className:"headActions priceCatalogActions pb2173TariffActions",children:[e.jsx("button",{onClick:T})]})}function Na(){}function Qj(){return e.jsxs("div",{className:"headActions priceCatalogActions pb2173TariffActions",children:[e.jsx("button",{onClick:h})]})}function Zj(){}';
 const once=(s,a,b)=>{assert.equal(s.split(a).length,2);return s.replace(a,b)};
 const region=(s,a,b,f)=>{const i=s.indexOf(a),j=s.indexOf(b,i);return s.slice(0,i)+f(s.slice(i,j))+s.slice(j)};
 const result=patchIndependentTariffUi(fixture,once,region,component);
 assert.equal((result.match(/e\.jsxs\(PB2177TariffActions,/g)||[]).length,2);
 assert(result.includes('onClick:T'));assert(result.includes('onClick:h'));
 assert(result.includes('scroll.parentElement.insertBefore(node,scroll)'));
 assert(result.includes('host?bi.createPortal(actions,host):actions'));
 assert(result.includes("x.cloneElement(child,{children:'ذخیره',title:child.props.children})"));
 assert.equal(patchIndependentTariffUi(result,once,region,component),result);
 assert.doesNotThrow(()=>new Function(result));
});
test('both final clients suppress legacy proxies and ship the new portal',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),nav=fs.readFileSync(root+'/photobridge-r1372-third-header.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
  assert.equal((ui.match(/e\.jsxs\(PB2177TariffActions,/g)||[]).length,2);
  assert(nav.includes('PB2177 no legacy tariff proxy'));
  assert.equal(suppressLegacyTariff(nav),nav);
  assert(!nav.includes('PB2175 fixed tariff'));
  assert(html.includes('singleTariffToolbar=r2177'));assert(html.includes('tariffExtras=r2177'));
 }
});
