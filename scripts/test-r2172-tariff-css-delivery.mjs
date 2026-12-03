import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ensureTariffCss, tariffCssName } from './r2172-tariff-css-delivery.mjs';
const source = fs.readFileSync('dist/web/'+tariffCssName,'utf8');
const direct = '<link rel="stylesheet" href="/'+tariffCssName+'?v=r1792">';
const boot = '<link rel="stylesheet" href="/assets/photobridge-boot-0123456789abcdef.css">';
const page = link => '<html><head>'+link+'</head><body></body></html>';
const fallback = '<link rel="stylesheet" href="/'+tariffCssName+'?v=r2177">';
test('R2172 optimized boot already includes tariff CSS: no extra link',()=>{
    assert.equal(ensureTariffCss(page(boot),source,()=> '/* bundle */\n'+source),page(boot));
});
test('R2172 direct native stylesheet is versioned without duplicate links',()=>{
    assert.equal(ensureTariffCss(page(direct),source,()=>assert.fail('unexpected boot read')),page(fallback));
});
test('R2172 frozen native missing link: inject and keep idempotent',()=>{
    const result = ensureTariffCss(page(''),source,()=> '');
    assert(result.includes(fallback));
    assert.equal(ensureTariffCss(result,source,()=> ''),result);
});
test('R2172 stale boot missing tariff source: inject only missing CSS',()=>{
    const result=ensureTariffCss(page(boot),source,()=> 'old boot');
    assert(result.includes(boot));assert(result.includes(fallback));
});
test('R2172 reject missing actual source or broken HTML head',()=>{
    assert.throws(()=>ensureTariffCss(page(boot),'',()=>''),/source missing/);
    assert.throws(()=>ensureTariffCss('<html>',source,()=>''),/head missing/);
});
