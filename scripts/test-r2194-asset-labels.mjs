import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import jsQR from 'jsqr';
import {patch2194} from './enable-r2194-asset-labels.mjs';
import '../dist/web/photobridge-r2194-asset-labels.js';
const {matrix,collect,pages,sheetCSS}=globalThis.pb2194AssetLabels;
test('R2194 QR decodes to the existing system code format with leading zeroes',()=>{
 for(const code of ['00000001','12345678','99999999','00000000']){
  const m=matrix(code),scale=8,width=29*scale,rgba=new Uint8ClampedArray(width*width*4).fill(255);
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){if(m[Math.floor(y/scale)-4]?.[Math.floor(x/scale)-4]){const i=(y*width+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=0}}
  assert.equal(jsQR(rgba,width,width)?.data,'PB|'+code+'|');
 }
});
test('R2194 60 per A4, all units including inactive, no deleted or missing codes',()=>{
 const assets=Array.from({length:121},(_,i)=>({id:String(i),system_code:String(i).padStart(8,'0'),item_title:'Battery <test>',active:i!==0}));
 const r=collect([...assets,{id:'missing'},{id:'deleted',deleted_at:'2026',system_code:'99999999'}]);
 assert.equal(r.rows.length,121);assert.equal(r.skipped,1);assert.equal(r.inactive,1);
 const html=pages(r.rows);assert.equal((html.match(/class="pb2194Sheet"/g)||[]).length,3);assert.equal((html.match(/class="pb2194Label"/g)||[]).length,121);assert(html.includes('Battery &lt;test&gt;'));
 assert.throws(()=>collect([assets[0],assets[0]]),/duplicate_asset_code/);assert(sheetCSS.includes('size:A4 portrait'));assert(sheetCSS.includes('18mm'));
});
test('A4 code and serial share the detachable QR column',()=>{
 const html=pages([{code:'00123456',name:'Camera',serial:'SERIAL1'}]);
 assert.match(html,/<div class="pb2194Sticker"><svg.*?<\/svg><b>00123456<\/b><small>SERIAL1<\/small><\/div><div class="pb2194Info"><span>Camera<\/span>/);
 assert.match(sheetCSS,/\.pb2194Sticker\{[^}]*flex-direction:column/);
});
test('R2194 output is wired once into shared portal and desktop manifest build',()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8'),js=fs.readFileSync('dist/web/photobridge-r2194-asset-labels.js','utf8'),css=fs.readFileSync('dist/web/photobridge-r2194-asset-labels.css','utf8');
 const patched=patch2194(html,js,css);assert.equal(patch2194(patched,js,css),patched);assert(patched.includes('id="pb2194AllAssetLabels"'));assert(js.includes("api('/api/rental/assets')"));assert(!js.includes('api.qrserver.com'));assert(patched.includes('id="pb2194RollAssetLabels"'));assert(js.includes('application/pdf'));assert(!js.includes('contentWindow.print()'));
});

test('image-only PDF uses exact physical media sizes and never splits labels',()=>{
 const {layout,makePDF}=globalThis.pb2194AssetLabels;
 const a=layout(121,'a4'),r=layout(121,'roll');
 assert.deepEqual(a.map(p=>p.labels.length),[60,60,1]);
 assert.equal(r.length,1);assert.equal(r[0].width,100);assert.equal(r[0].height,14+61*23+60*.5);
 assert.equal(layout(1000,'roll').flatMap(p=>p.labels).length,1000);
 assert(layout(1000,'roll').every(p=>p.height<=5000));
 const pdf=makePDF([{code:'00123456'}],'roll',()=>({width:8,height:1,bits:Uint8Array.of(255)}));
 assert(pdf.startsWith('%PDF-1.4'));assert(pdf.includes('/Subtype /Image'));assert(pdf.includes('/BitsPerComponent 1'));assert(pdf.includes('/MediaBox [0 0 283.46457'));assert(!pdf.includes('/Font'));assert(!pdf.includes('00123456'));
 const start=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(start,start+4),'xref');
});
