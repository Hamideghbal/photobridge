import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchStoreSecondaryHeader} from './enable-r2193-store-secondary-center.mjs';

test('R2193: center only equipment desktop secondary tabs and reserve symmetric Office action space',()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8');
 const patched=patchStoreSecondaryHeader(html);
 assert.equal(patchStoreSecondaryHeader(patched),patched);
 const script=patched.match(/<script id="pb917SharedNavigationRuntime">([\s\S]*?)<\/script>/)[1];
 const row=script.slice(script.indexOf(' function row('),script.indexOf(' function sync()'));
 const metrics={desktop:{font:11.1,productFont:11.1,row:40,productRow:40},mobile:{font:12,productFont:14,row:40,productRow:44}};
 const run=new Function('matchMedia','metrics','innerWidth','data','style','visible','qa','fontFamily',row+';return row;');
 function props(id,classes=[],dataset={},mobile=false,category='equipment_rental',opts={}){
  const el={id,dataset,classList:{contains:x=>classes.includes(x),add:x=>classes.push(x)}};
  let result;
  run(()=>({matches:mobile}),metrics,mobile?390:1366,{shop:{business_category:category}},(target,values)=>{if(target===el)result=values},()=>{},()=>[],'Tahoma')(el,true,opts);
  return result;
 }
 const office=props('pb848BookingHeaderTabs');
 assert.equal(office['justify-content'],'safe center');
 assert.equal(office.padding,'0 180px');
 assert.equal(props('other',['pb856FinanceTabs'])['justify-content'],'safe center');
 assert.equal(props('other',[],{pb848ContextTab:'photographers'})['justify-content'],'safe center');
 assert.equal(props('itemsCategoryFilters',[],{},false,'equipment_rental',{product:true})['justify-content'],'flex-start');
 assert.equal(props('other',['pb856FinanceTabs'],{},false,'frame')['justify-content'],'flex-start');
 assert.equal(props('pb848BookingHeaderTabs',[],{},true)['justify-content'],'flex-start');
 assert.equal(props('pb848BookingHeaderTabs',[],{},true).padding,'0 4px');
 assert.equal(props('other',['pb856FinanceTabs'],{},true,'equipment_rental',{fill:true})['justify-content'],'flex-start');
});
