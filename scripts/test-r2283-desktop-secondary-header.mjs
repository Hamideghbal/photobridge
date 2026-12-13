import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {pb2283SecondaryBlocked} from './enable-r2283-desktop-secondary-header.mjs';

function doc({search='',chooser=false,shop=false,storeChooser=false}={}){
 return {
  body:{classList:{contains:cls=>cls==='pbR96ChoosingStore'&&storeChooser}},
  defaultView:{location:{search},getComputedStyle:()=>({display:'block'})},
  querySelector(sel){
   if(sel==='#pbR99LabChooser')return chooser?{hidden:false}:null;
   if(sel==='#frameCustomerNav,#pbR1123StoreDesktopNav')return shop?{}:null;
   return null;
  }
 };
}
test('gallery and unready tab never expose a previous header, even with cached lab controls',()=>{
 assert.equal(pb2283SecondaryBlocked('gallery',doc(),false,false,true),true);
 assert.equal(pb2283SecondaryBlocked('print',doc(),true,false,true),true);
 assert.equal(pb2283SecondaryBlocked('print',doc(),false,true,true),true);
 assert.equal(pb2283SecondaryBlocked('print',doc({search:'?pbLabChooser=1'}),false,false,true),true);
 assert.equal(pb2283SecondaryBlocked('print',doc({chooser:true}),false,false,true),true);
 assert.equal(pb2283SecondaryBlocked('print',doc(),false,false,false),true);
 assert.equal(pb2283SecondaryBlocked('print',doc({search:'?pbEntryDone=lab'}),false,false,true),false);
 assert.equal(pb2283SecondaryBlocked('store',doc({shop:true,storeChooser:true})),true);
 assert.equal(pb2283SecondaryBlocked('store',doc()),true);
 assert.equal(pb2283SecondaryBlocked('store',doc({shop:true})),false);
 assert.equal(pb2283SecondaryBlocked('crm',null),false);
});
test('final browser assets guard renderer and chooser before paint',()=>{
 const path='dist/web/photobridge-r1126-desktop-navigation.js',htmlPath='dist/web/index.html';
 const js=fs.readFileSync(path,'utf8'),html=fs.readFileSync(htmlPath,'utf8');
 new Function(js);
 assert.match(js,/function render\(\)\{pb2283ApplyGate\(\);try\{return pb2283RenderChrome\(\)\}finally\{pb2283ApplyGate\(\)\}\}/);
 assert.match(js,/const sources=choosing\|\|active==='gallery'\?\[\]:/);
 assert.match(js,/pb2283BlockFor\(active,doc,false\)/);
 assert.match(html,/id="pb2283SecondaryOwnership"/);
 assert.match(html,/\.pb2283SecondaryBlocked body #pb1126ChromeHost #pb1126DesktopHeader > :is\(\.pb1126Secondary,\.pb1632FinanceTabs\)/);
 assert.match(html,/photobridge-r1126-desktop-navigation\.js\?[^"]*&secondaryOwner=r2283/);
 for(const f of [path,htmlPath]){
  const b=fs.readFileSync(f);
  assert.deepEqual(zlib.gunzipSync(fs.readFileSync(f+'.gz')),b);
  assert.deepEqual(zlib.brotliDecompressSync(fs.readFileSync(f+'.br')),b);
 }
});
