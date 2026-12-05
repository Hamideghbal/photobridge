import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchPortal,patchServer} from './enable-r2195-instant-equipment-scan.mjs';
const helper=fs.readFileSync('scripts/r2195-scan-index.js.txt','utf8');
const index=new Function(helper+';return globalThis.pb2195ScanIndex.index')();
test('R2195 known QR and serial are matched synchronously, with strict account, active and availability checks',()=>{
 const rows=[{system_code:'00000001',item_id:'camera',shop_id:'a',active:true,serial_number:'SN1'},{system_code:'00000002',item_id:'battery',shop_id:'a',active:false},{system_code:'00000003',item_id:'battery',shop_id:'a',already_out:true},{system_code:'00000004',item_id:'battery',shop_id:'b',active:true},{system_code:'00000005',item_id:'battery',shop_id:'a',serial_number:'SN1'},{system_code:'00000006',item_id:'battery',shop_id:'a',deleted_at:'2026'}];
 const lookup=index(rows,'a').lookup;
 assert.equal(lookup('00000001').asset,rows[0]);assert.equal(lookup('SN1').error,'ambiguous');assert.equal(lookup('SN1',true).error,'unknown');
 assert.equal(lookup('00000002').error,'inactive');assert.equal(lookup('00000003').error,'already-out');assert.equal(lookup('00000004').error,'unknown');assert.equal(lookup('00000006').error,'unknown');
 const large=Array.from({length:10000},(_,i)=>({system_code:String(i).padStart(8,'0'),item_id:'camera',shop_id:'a'}));
 const fast=index(large,'a');for(let i=0;i<1000;i++)assert.equal(fast.lookup(String(i).padStart(8,'0')).asset,large[i]);
});
test('R2195 final portal validates locally before compatibility fetch; existing final PATCH stays authoritative',()=>{
 const p=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8'),s=fs.readFileSync('dist/api/server.js','utf8');
 assert.equal(patchPortal(p,helper),p);assert.equal(patchServer(s),s);
 assert(p.includes('localIndex.lookup(code,systemOnly)'));assert(p.includes("if(hit.error!=='unknown'||completeIndex||systemOnly)"));assert(p.includes('Array.isArray(j.scanAssets)'));
 assert(p.includes("method:'PATCH',body:JSON.stringify(body)"));assert(s.includes("asset_already_out"));assert(s.includes("a.shop_id=$1 AND a.deleted_at IS NULL AND a.item_id=ANY($2::uuid[])"));
});

test('R2196 pickup uses the same parsed code and system-only flag as the return reader, with no network for known codes',()=>{
 const readerSource=fs.readFileSync('scripts/r2082-equipment-reader.js.txt','utf8');
 const win={};new Function('window',readerSource)(win);
 const local=index([{system_code:'10000139',item_id:'camera',shop_id:'a',active:true},{system_code:'10000140',item_id:'camera',shop_id:'a',serial_number:'10000141'}],'a');
 for(const raw of [']Q3PB|10000139|','حذژ۱۰۰۰۰۱۳۹ژ','\x02PB:10000139:\x03','*PB~10000139~*']){
  const parsed=win.pb2082QrReader.parseCode(raw);
  assert.equal(local.lookup(parsed.value,parsed.systemOnly).asset.system_code,'10000139');
 }
 const unknown=win.pb2082QrReader.parseCode(']Q3PB|10000141|');assert.equal(local.lookup(unknown.value,unknown.systemOnly).error,'unknown');
 for(const path of ['dist/api/equipment-rental-portal.html','dist/web/desktop-ui/equipment-rental-portal.html']){
  const html=fs.readFileSync(path,'utf8');
  assert(html.includes('const parsed=window.pb2082QrReader.parseCode(rawText);code=parsed.value;const systemOnly=parsed.systemOnly;'));
  assert(html.includes('localIndex.lookup(code,systemOnly)'));
 }
});
