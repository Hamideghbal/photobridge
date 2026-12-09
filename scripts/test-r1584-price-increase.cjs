'use strict';const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const context={};vm.runInNewContext(fs.readFileSync('scripts/r1584-price-increase.js.txt','utf8')+';globalThis.plan=pb1584PlanIncrease;',context);const plan=context.plan;
test('percentage arithmetic is exact, localized decimals work and default matches whole-toman storage',()=>{const r=plan([{id:'s',luster:12345,silk:8000}],{fields:['luster','silk'],percent:'۱۲٫۵'});assert.equal(r.rows[0].luster,13888);assert.equal(r.rows[0].silk,9000);assert.equal(plan([{id:'s',luster:100}],{fields:['luster'],percent:'0.5'}).rows[0].luster,101)});
test('up/down rounding uses the selected unit and a price can never fall below its original value',()=>{const rows=[{id:'s',luster:12345,chassis:1500}];assert.equal(plan(rows,{fields:['luster'],percent:10,mode:'up',step:1000}).rows[0].luster,14000);assert.equal(plan(rows,{fields:['luster'],percent:10,mode:'down',step:1000}).rows[0].luster,13000);const protectedValue=plan(rows,{fields:['chassis'],percent:10,mode:'down',step:1000});assert.equal(protectedValue.rows[0].chassis,1500);assert.equal(protectedValue.protectedCount,1);assert.equal(protectedValue.changes.length,0)});
test('blank/zero tariffs, inventory and unselected fields are preserved without mutating the draft',()=>{const rows=[{id:'s',luster:1000,silk:null,metallic:'',chassis:2000,chassis_stock:7,frame_stock:null,frame:0,album_binding_price:3000,pb1539_binding_custom:5000}],before=JSON.stringify(rows);const r=plan(rows,{fields:['luster','silk','metallic','frame','pb1539_binding_custom'],percent:20});assert.equal(r.rows[0].luster,1200);assert.equal(r.rows[0].pb1539_binding_custom,6000);assert.equal(r.rows[0].silk,null);assert.equal(r.rows[0].metallic,'');assert.equal(r.rows[0].frame,0);assert.equal(r.rows[0].chassis_stock,7);assert.equal(r.rows[0].frame_stock,null);assert.equal(r.rows[0].chassis,2000);assert.equal(r.rows[0].album_binding_price,3000);assert.equal(r.empty,2);assert.equal(JSON.stringify(rows),before);assert.equal(plan(rows,{fields:['luster'],percent:20}).rows[0].luster,1200)});
test('invalid percentages, inventory selection, bad units and unsafe amounts cannot produce a plan',()=>{const row=[{id:'s',luster:1000}];for(const percent of ['0','-10','1.234','Infinity','12,5'])assert.throws(()=>plan(row,{fields:['luster'],percent}));assert.throws(()=>plan(row,{fields:['chassis_stock'],percent:10}));assert.throws(()=>plan(row,{fields:[],percent:10}));for(const step of [0,-1,'1.5'])assert.throws(()=>plan(row,{fields:['luster'],percent:10,mode:'up',step}));assert.throws(()=>plan([{id:'s',luster:Number.MAX_SAFE_INTEGER}],{fields:['luster'],percent:100}));assert.throws(()=>plan([{id:'s',luster:'invalid'}],{fields:['luster'],percent:10}));});
test('manual preview edits keep the typed amount without re-rounding and never mutate the source plan',()=>{const original=plan([{id:'s',luster:1000,chassis:3000,chassis_stock:7,frame:null}],{fields:['luster'],percent:10,mode:'up',step:1000}),before=JSON.stringify(original);const edited=context.pb1585EditPrice(original,0,'۱٬۵۵۰');assert.equal(edited.rows[0].luster,1550);assert.equal(edited.entries[0].after,1550);assert.equal(edited.rows[0].chassis,3000);assert.equal(edited.rows[0].chassis_stock,7);assert.equal(edited.rows[0].frame,null);assert.equal(JSON.stringify(original),before);assert.equal(context.pb1585EditPrice(edited,0,'1000').changes.length,0)});
test('manual preview edits reject blank, negative, fractional, unsafe and below-original amounts',()=>{const original=plan([{id:'s',luster:1000}],{fields:['luster'],percent:10});for(const value of ['',-1,'1.5','999','9007199254740992'])assert.throws(()=>context.pb1585EditPrice(original,0,value));assert.throws(()=>context.pb1585EditPrice(original,9,2000));assert.equal(original.rows[0].luster,1100)});


test('R2250 variant increase scopes the selected audience, models and sizes without mutating unrelated data',()=>{
 const rows=[{id:'a',categoryOnly:true,title:'category',palette:[{id:'c',colorValue:'#fff',images:['unchanged'],prices:{colleague:{S:100,T:200,U:null},walkin:{S:300}}}]},{id:'b',title:'model',colors:[{id:'d',prices:{colleague:{S:400}}}]}];
 const before=JSON.stringify(rows),projection=context.pb2250AlbumVariantRows(rows,['a'],['S','U'],'colleague');
 const staged=plan(projection,{fields:['album_variant_price'],percent:10});
 const applied=context.pb2250ApplyAlbumVariantRows(rows,['a'],['S','U'],'colleague',staged.rows);
 assert.equal(applied[0].palette[0].prices.colleague.S,110);assert.equal(applied[0].palette[0].prices.colleague.T,200);assert.equal(applied[0].palette[0].prices.colleague.U,null);assert.equal(applied[0].palette[0].prices.walkin.S,300);assert.equal(applied[0].palette[0].images[0],'unchanged');assert.equal(applied[1],rows[1]);assert.equal(JSON.stringify(rows),before);
 assert.throws(()=>context.pb2250ApplyAlbumVariantRows(rows,['a'],['S','U'],'colleague',staged.rows.slice(1)));
 assert.throws(()=>context.pb2250ApplyAlbumVariantRows(rows,['a'],['S','U'],'colleague',[{...staged.rows[0],album_variant_price:9000000001},staged.rows[1]]));
 assert.throws(()=>context.pb2250ApplyAlbumVariantRows(rows,['a'],['S','U'],'colleague',[staged.rows[0],{...staged.rows[1],album_variant_price:123}]));
});


test('R2251 print increase includes all active chassis/frame models, never binding, inventory or archived models',()=>{
 const models=[{id:'f1',kind:'frame'},{id:'f2',kind:'frame'},{id:'c1',kind:'chassis'},{id:'c2',kind:'chassis'},{id:'b1',kind:'binding'},{id:'old',kind:'frame',active:false},{id:'frame',kind:'frame',legacy:true}];
 const groups=context.pb2251PrintRateGroups(models);
 assert.equal(JSON.stringify(groups.map(g=>g.label)),JSON.stringify(['چاپ','شاسی','قاب']));
 assert.equal(JSON.stringify(groups[1].fields),JSON.stringify(['chassis','pb1539_c1','pb1539_c2']));
 assert.equal(JSON.stringify(groups[2].fields),JSON.stringify(['frame','pb1539_f1','pb1539_f2']));
 const rows=[{id:'s',frame:1000,chassis:3000,pb1539_f1:2000,frame_stock:8,pb1789_stock_f2:4,album_binding_price:400,pb1539_b1:600}],before=JSON.stringify(rows);
 for(const offset of [0,1000]){
  const projected=context.pb2251ProjectPrintRates(rows,models,(_row,m)=>({f1:100,f2:4000+offset,c1:5000+offset,c2:null}[m.id]));
  const frame=plan(projected,{fields:groups[2].fields,percent:10});
  assert.equal(frame.rows[0].frame,1100);assert.equal(frame.rows[0].pb1539_f1,2200);assert.equal(frame.rows[0].pb1539_f2,4400+offset*1.1);assert.equal(frame.rows[0].chassis,3000);
  const chassis=plan(frame.rows,{fields:groups[1].fields,percent:10});
  assert.equal(chassis.rows[0].chassis,3300);assert.equal(chassis.rows[0].pb1539_c1,5500+offset*1.1);assert.equal(chassis.rows[0].pb1539_c2,null);
  assert.equal(chassis.rows[0].pb1539_f1,2200);assert.equal(chassis.rows[0].frame_stock,8);assert.equal(chassis.rows[0].pb1789_stock_f2,4);assert.equal(chassis.rows[0].album_binding_price,400);assert.equal(chassis.rows[0].pb1539_b1,600);assert(!Object.hasOwn(chassis.rows[0],'pb1539_old'));
 }
 assert.equal(JSON.stringify(rows),before);
});
