'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const helper=fs.readFileSync('scripts/r2240-photographer-cover-gallery.js.txt','utf8');
const photos=vm.runInNewContext(helper+'\nPB2240CoverPhotos');
const cover={id:'selected',materialName:'چرم',modelName:'ویژه',imageData:'legacy'};
const settings={imageGalleries:{cover:{'چرم · ویژه':{model:['m1','m2','m1'],colors:{'#112233':['c1','c2','m1'],'#FFFFFF':['wrong-color']}},'چرم · دیگر':{model:['wrong-model']},'§palette:چرم':{colors:{'#112233':['shared'],'#FF0000':['red1','red2']}}},package:{'چرم · ویژه':{model:['wrong-kind']}}}};
test('selected model/color gallery preserves order, deduplicates and never leaks other models/colors',()=>{
 assert.deepEqual(Array.from(photos(settings,cover,{colorValue:'#112233'},'fallback')),['c1','c2','m1','m2']);
 assert.deepEqual(Array.from(photos(settings,cover,{colorValue:'#ff0000'},'fallback')),['red1','red2','m1','m2']);
 assert.deepEqual(Array.from(photos({},cover,{imageData:'exact'},'fallback')),['exact']);
 assert.deepEqual(Array.from(photos({},cover,{},'fallback')),['fallback']);
 assert.deepEqual(Array.from(photos({},null,{},'fallback')),[]);
});
test('standard model title matches saved gallery and no other material appears',()=>{
 const s={imageGalleries:{cover:{'چرم':{model:['a','b']},'پارچه':{model:['c']}}}};
 assert.deepEqual(Array.from(photos(s,{materialName:'چرم',modelName:'استاندارد'},null,'')),['a','b']);
});
test('production web/native viewer opens top-layer dialog, preserves selection and exposes all saved images',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const src=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8');
  assert(src.includes('pb2240Photos=PB2240CoverPhotos(l,At,dn,It)'));
  assert(src.includes('w&&At&&e.jsx(PB2240CoverGallery'));
  assert(src.includes('src:pb2240Photos[0]'));
  assert(src.includes('el.showModal()'));assert(src.includes('photos.map((src,i)=>'));
  assert(src.includes('onChange:id=>Ma(String(id))'));
  assert(src.includes('colorId:Ye?"":String((dn==null?void 0:dn.id)||"")'));
  assert(fs.readFileSync(root+'/index.html','utf8').includes('albumGallery=r2240'));
 }
 const css=fs.readFileSync('dist/web/photobridge-r2231-cover-controls.css','utf8');
 assert(css.includes('dialog.pb2240CoverGallery[open]'));assert(css.includes('object-fit:contain'));
 const api=fs.readFileSync('dist/api/server.js','utf8');
 assert(api.includes('imageGalleries:labPreferences.albumImageGalleries||{}'));
});
