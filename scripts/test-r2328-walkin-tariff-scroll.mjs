import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {gunzipSync,brotliDecompressSync} from 'node:zlib';
import {css,patchHtml} from './enable-r2328-walkin-tariff-scroll.mjs';
test('walk-in table overrides legacy overflow and retains both axes and sticky headings',()=>{
 assert.match(css,/\.walkinPricingCard \.priceScroller\.walkinPriceScroller\.pb1797TariffScroll\{[^}]*overflow-x:auto!important;overflow-y:auto!important/);
 assert.match(css,/max-height:var\(--pb2175-table-height/);
 assert.match(css,/thead th\{position:sticky!important;top:0!important/);
 const html='<html><head><style>.walkinPriceScroller{overflow-y:hidden!important}</style></head></html>';
 const out=patchHtml(html);assert(out.indexOf('pb2328WalkinTariffScroll')>out.indexOf('overflow-y:hidden'));assert.equal(patchHtml(out),out);
});
test('both final clients receive scroll fix and native manifest verifies exact index bytes',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const path=root+'/index.html',bytes=fs.readFileSync(path),html=bytes.toString();
  assert(html.includes('id="pb2328WalkinTariffScroll"'));assert(html.includes(css));
  if(fs.existsSync(path+'.gz'))assert.deepEqual(gunzipSync(fs.readFileSync(path+'.gz')),bytes);
  if(fs.existsSync(path+'.br'))assert.deepEqual(brotliDecompressSync(fs.readFileSync(path+'.br')),bytes);
  if(root.endsWith('/lab-desktop-ui')){
   const m=JSON.parse(fs.readFileSync(root+'/manifest.json','utf8')),hash=v=>crypto.createHash('sha256').update(v).digest('hex');
   assert.equal(m.files.find(x=>x.name==='index.html').sha256,hash(bytes));assert.equal(m.build,hash(JSON.stringify(m.files)));
  }
 }
});
