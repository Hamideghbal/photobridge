'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {test}=require('node:test');
const helper=fs.readFileSync('scripts/r2239-photographer-cover-selection.js.txt','utf8');
const select=vm.runInNewContext(helper+'\nPB2239CoverSelection',{ci:color=>String(color.colorValue||color.name)});
const cover=(id,model,colors,more={})=>({id,modelName:model,materialName:'چرم',sizeId:'20',colors,...more});
const color=(id,key,price,more={})=>({id,colorValue:key,price,...more});
const rows=[cover('std','استاندارد',[color('r','red',100),color('g','green',200)]),cover('special','خاص',[color('b','blue',350),color('off','black',999,{active:false})]),cover('other','سایز دیگر',[color('a','red',800)],{sizeId:'30'}),cover('inactive','غیرفعال',[color('q','red',50)],{active:false}),cover('wood','چوب',[color('w','brown',500)],{materialName:'چوب'})];
test('model list is not filtered by current color, size and active rules remain',()=>{
 const s=select(rows,'20','چرم','std','red');
 assert.deepEqual(Array.from(s.Ot,r=>r.id),['std','special']);
 assert.deepEqual(Array.from(s.Tn,c=>c.id),['r','g']);
 assert.equal(s.dn.price,100);
});
test('selecting another model picks a valid color with its own real order IDs and price',()=>{
 const s=select(rows,'20','چرم','special','red');
 assert.equal(s.At.id,'special');assert.equal(s.dn.id,'b');assert.equal(s.dn.price,350);
 assert.deepEqual(Array.from(s.Tn,c=>c.id),['b']);
 const t=select(rows,'20','چرم','std','green');
 assert.equal(t.At.id,'std');assert.equal(t.dn.id,'g');
 assert.equal(t.dn.price,200);
 const wood=select(rows,'20','چوب','','');
 assert.equal(wood.At.id,'wood');assert.equal(wood.dn.id,'w');
});
test('custom sizes retain actual IDs and do not duplicate same model',()=>{
 const duplicate=cover('std30','استاندارد',[color('new','pink',600)],{sizeId:'30'});
 const s=select([...rows,duplicate],'__custom__','چرم','std30','pink');
 assert.equal(s.Ot.filter(r=>r.modelName==='استاندارد').length,1);
 assert.equal(s.At.id,'std30');assert.equal(s.dn.id,'new');
 assert.equal(select([],'20','','','').At,null);
});
test('production web/native editors only zoom on explicit click, defer image decoding, keep original submit IDs',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const src=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8');
  assert.equal(src.split(helper).length,2);
  const a=src.indexOf('function Kv('),b=src.indexOf('function ',a+12),kv=src.slice(a,b);
  assert(a>=0&&b>a);
  assert(kv.includes('Ot=Wt.Ot,At=Wt.At'));
  assert(kv.includes('onChange:id=>Ma(String(id))'));
  assert(!kv.includes('onChange:id=>{Ma(String(id)),F(!0)}'));
  assert(kv.includes('aria-label":"نمایش بزرگ جلد انتخاب‌شده",onClick:()=>F(!0)'));
  assert(kv.includes('loading:"lazy",decoding:"async"'));
  assert(kv.includes('coverId:Ye?"":String((At==null?void 0:At.id)||"")'));
  assert(kv.includes('colorId:Ye?"":String((dn==null?void 0:dn.id)||"")'));
  assert(fs.readFileSync(root+'/index.html','utf8').includes('albumModel=r2239'));
 }
});

test('legacy plain covers stay orderable, but covers with only disabled colors stay hidden',()=>{
 const s=select([cover('plain','بدون رنگ',[],{price:400}),cover('off','غیرفعال',[color('off','black',500,{active:false})])],'20','چرم','plain','');
 assert.deepEqual(Array.from(s.Ot,r=>r.id),['plain']);assert.equal(s.At.id,'plain');assert.equal(s.At.price,400);assert.equal(s.dn,null);
});
