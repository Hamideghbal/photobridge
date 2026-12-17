import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {cartKey,removePick,renderRows,patchBook,style} from './enable-r2328-rental-cart-edit.mjs';
test('remove only selected row, preserve other quantities and cart identity',()=>{
 const picks=[{value:'a',checked:true,quantity:2},{value:'b',checked:true,quantity:3}];
 assert.equal(removePick(picks,'a'),true);assert.equal(picks[0].checked,false);assert.equal(picks[1].checked,true);assert.equal(picks[1].quantity,3);
 assert.equal(removePick(picks,'a'),false);assert.equal(removePick(picks,'unknown'),false);
 const body={shopId:'s',startDate:'2026-12-17',endDate:'2026-12-18',items:[{itemId:'a',quantity:2},{itemId:'b',quantity:3}]};
 assert.notEqual(cartKey(body),cartKey({...body,items:body.items.slice(1)}));
 assert.notEqual(cartKey(body),cartKey({...body,shopId:'other'}));
 assert.equal(cartKey(body),cartKey({...body,items:[...body.items].reverse()}));
});
test('cart has accessible remove buttons and explicit empty state',()=>{
 const esc=s=>String(s).replaceAll('"','&quot;'),q={rentalDays:2,items:[{itemId:'a',title:'Camera "A"',requested:2,dailyPrice:100,subtotal:400}]};
 const html=renderRows(q,esc,String,String);
 assert.match(html,/data-pb2328-remove="a"/);assert.match(html,/Camera &quot;A&quot;/);assert.match(html,/400/);assert.match(renderRows({items:[]},esc,String,String),/سبد آفیش خالی است/);
 assert.match(style,/position:sticky;bottom:0/);
});
test('final shared page protects against stale quote responses and empty or duplicate submission',()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 assert.equal(patchBook(html),html);
 assert.match(html,/id="pb2328CartBack"[^>]*>بازگشت به تجهیزات/);
 assert.match(html,/epoch!==pb2328QuoteEpoch/);
 assert.match(html,/cartKey\(body\)!==cartKey\(requestBody\(\)\)/);
 assert.match(html,/if\(!body.items.length\)\{renderRentalRequestV809\(rentalRequestLocalQuoteV809\(body\)\);return\}/);
 assert.match(html,/if\(pb2328Sending\|\|!\$\('#rentalRequestConsentV809'\)\?\.checked\|\|!selected\(\).length\)return/);
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
});
test('late server quote cannot restore deleted equipment; back retains surviving selection',async()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 const start=html.indexOf('function cartKey(body){'),end=html.indexOf("$('#rentalCategoryBtnR68')?.addEventListener",start);
 const source=html.slice(start,end);
 const picks=[{value:'a',checked:true,quantity:2},{value:'b',checked:true,quantity:3}];
 const deferred=[],classes=new Set(),nodes={};
 function node(id){return nodes[id]??={value:'date',checked:false,disabled:false,hidden:false,innerHTML:'',textContent:'',classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},setAttribute(){}}}
 const body=()=>({shopId:'s',startDate:'2026-12-17',endDate:'2026-12-18',items:picks.filter(x=>x.checked).map(x=>({itemId:x.value,quantity:x.quantity}))});
 const quote=b=>({rentalDays:2,totalAmount:b.items.reduce((n,x)=>n+x.quantity*200,0),depositAmount:b.items.reduce((n,x)=>n+x.quantity*10,0),items:b.items.map(x=>({itemId:x.itemId,title:x.itemId,requested:x.quantity,dailyPrice:100,subtotal:x.quantity*200}))});
 let count=0,sends=0;
 const ctx={shopId:'s',rentalDateConfirmedKeyV811:'',rentalDateKeyV811:()=>'',rentalDaysV809:()=>2,requestBody:body,selected:()=>body().items,rentalRequestLocalQuoteV809:quote,selectedShopRecord:()=>({name:'shop'}),msg(){},$:node,$$:()=>picks,document:{body:{style:{}},querySelectorAll:()=>[]},esc:String,money:String,fa:String,updateRentalCartCountV810(){count=body().items.reduce((n,x)=>n+x.quantity,0)},api:(_url,opts)=>new Promise(resolve=>deferred.push(()=>resolve(quote(JSON.parse(opts.body))))),submitRentalBooking:async()=>{sends++}};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 const first=ctx.openRentalRequestV809();assert.equal(deferred.length,1);
 ctx.pb2328Remove({preventDefault(){},target:{closest:()=>({dataset:{pb2328Remove:'a'}})}});
 assert.equal(count,3);assert.equal(deferred.length,2);assert.equal(nodes['#rentalRequestTotalV809'].textContent,'600');assert.equal(nodes['#rentalRequestDepositV809'].textContent,'30');
 deferred[0]();await first;assert.equal(nodes['#rentalRequestTotalV809'].textContent,'600');assert.doesNotMatch(nodes['#rentalRequestLinesV809'].innerHTML,/data-pb2328-remove="a"/);
 deferred[1]();await Promise.resolve();await Promise.resolve();assert.equal(nodes['#rentalRequestTotalV809'].textContent,'600');
 ctx.pb2328Back();assert.equal(classes.has('open'),false);assert.equal(picks[1].checked,true);assert.equal(picks[1].quantity,3);
 const third=ctx.openRentalRequestV809();ctx.pb2328Remove({preventDefault(){},target:{closest:()=>({dataset:{pb2328Remove:'b'}})}});
 assert.equal(count,0);assert.equal(nodes['#rentalRequestTotalV809'].textContent,'0');assert.equal(nodes['#rentalRequestSubmitV809'].disabled,true);assert.match(nodes['#rentalRequestLinesV809'].innerHTML,/سبد آفیش خالی است/);
 deferred[2]();await third;assert.equal(nodes['#rentalRequestTotalV809'].textContent,'0');
 nodes['#rentalRequestConsentV809'].checked=true;await ctx.pb2328Send();assert.equal(sends,0);
});
