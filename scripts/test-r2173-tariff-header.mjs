import test from 'node:test';
import assert from 'node:assert/strict';
import { patchTariffHeader } from './r2173-tariff-header.mjs';
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b)};
const region=(s,a,b,f)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(0,i)+f(s.slice(i,j))+s.slice(j)};
test('R2173 both tariff toolbars and readiness gates are patched in render',()=>{
 const fixture='function tw(){const [pb1539,pb1539Set]=x.useState({types:[],rates:{}}),pb1539Types=pb1539.types||[];x.useEffect(()=>{let alive=true;Me("/api/lab/print-catalog").then(v=>{if(alive&&v.catalog)pb1539Set(v.catalog)}).catch(()=>{});return()=>{alive=false}},[]);return e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"headActions priceCatalogActions",children:[]})]})}function Na(){}function Qj(){const g=()=>Me("/api/lab/print-catalog").catch(()=>({catalog:{types:[],walkinRates:{}}}));return e.jsxs("section",{className:"walkinSettingsWorkspace",children:[e.jsxs("div",{className:"headActions priceCatalogActions",children:[]})]})}function Zj(){}';
 const result=patchTariffHeader(fixture,once,region);
 assert.equal((result.match(/pb2173TariffActions/g)||[]).length,2);
 assert.equal((result.match(/pb2167Papers.status!=="ready"\)return e.jsx\(PB2173TariffLoading/g)||[]).length,2);
 assert.doesNotThrow(()=>new Function(result));
});
