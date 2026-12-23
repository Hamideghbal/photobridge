import test from 'node:test';
import assert from 'node:assert/strict';
import {renderLabPage} from '../dist/api/lab-site-content.js';
import {handleLabDomain} from '../dist/api/lab-storefront.js';
const lab={id:'one',name:'نمونه',city:'کرج',slug:'sample',walkin_enabled:true,walkin_show_prices:true};
const prices=[{label:'20×30',luster:123456,silk:null},{label:'10×15',silk:'35000',metallic:null}];
const render=(over={},rows=prices)=>renderLabPage({...lab,...over},{metaTitle:'عنوان اختصاصی'},'https://photobridge.ir',{hostname:'print.example.com',prices:rows}).html;
test('public catalogue uses actual minimum, matching size and paper, preserving custom SEO',()=>{
 const html=render();assert.ok(html.includes('۳۵٬۰۰۰ تومان</strong> برای اندازهٔ 10×15 روی کاغذ سیلک'));
 assert.ok(html.includes('<title>عنوان اختصاصی</title>'));assert.ok(html.includes('href="/walkin/sample?returnTo=%2F"'));
 const block=html.split('id="public-print-catalogue">')[1].split('</div>')[0];
 assert.ok(block.includes('href="/prices"'));assert.ok(!block.includes('متالیک'));
 assert.ok(!render({},[{label:'<bad>',silk:1}]).includes('<bad>'));
});
test('hidden, closed and unavailable tariffs never advertise a price',()=>{
 for(const html of [render({walkin_enabled:false}),render({walkin_show_prices:false}),render({},[]),render({},[{label:'test',silk:null}])]){
 assert.ok(!html.includes('public-print-catalogue'));assert.ok(!html.includes('۳۵٬۰۰۰'));
 }
});
test('home uses only its own public, active, visible sizes',async()=>{
 for(const show of [true,false]){
 let reads=0;
 const pool={async query(sql,args){
 if(sql.includes('FROM platform_settings'))return {rows:[{value:{siteEnabled:true}}]};
 if(sql.includes('AS paid_subscription'))return {rows:[{id:lab.id,paid_subscription:true}]};
 if(sql.includes('FROM labs'))return {rows:[{...lab,walkin_show_prices:show}]};
 if(sql.includes('lab_public_site_content'))return {rows:[]};
 if(sql.includes('walkin_prices')){reads++;assert.deepEqual(args,[lab.id]);assert.ok(sql.includes('w.lab_id=$1')&&sql.includes('lab_hidden_print_sizes')&&sql.includes('s.active=true'));return {rows:prices};}
 throw Error(sql);
 }};
 const res={setHeader(){},writeHead(status){this.status=status},end(html){this.html=html}};
 await handleLabDomain({method:'GET',headers:{}},res,new URL('https://print.example.com/'),{lab_id:lab.id,hostname:'print.example.com'},{pool,publicOrigin:'https://photobridge.ir'});
 assert.equal(res.status,200);assert.equal(reads,Number(show));assert.equal(res.html.includes('۳۵٬۰۰۰'),show);
 }
});
