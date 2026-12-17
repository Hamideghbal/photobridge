import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {imageList,catalogKey,chooseCatalog,pb834ShopUrls,pb2327PhotoCandidates,patchServer,patchBook,style,mobileRuntime} from './enable-r2327-mobile-rental-images.mjs';
test('older gallery representations and project local image paths resolve without inventing image URLs',()=>{
 assert.deepEqual(imageList('["/equipment-demo/camera.jpg","https://example.com/image.jpg"]'),[{objectKey:'public:/equipment-demo/camera.jpg'},'https://example.com/image.jpg']);
 assert.equal(imageList([{imageObjectKey:'equipment-rental/shop/items/a',imageName:'a.webp'}])[0].objectKey,'equipment-rental/shop/items/a');
 assert.equal(imageList(['/equipment-demo/../private.jpg','//other.example/a.jpg','javascript:alert(1)']).length,0);
 assert.deepEqual(pb834ShopUrls({image_urls:['/a.jpg','/b.jpg'],thumbnail_urls:['/a-small.jpg','/b-small.jpg']}),['/a.jpg','/b.jpg']);
 assert.deepEqual(pb2327PhotoCandidates({thumbnail_url:'/thumb.jpg',image_url:'/full.jpg'}),['/thumb.jpg','/full.jpg']);
 assert.deepEqual(pb834ShopUrls({thumbnail_urls:['/thumb.jpg']}),['/thumb.jpg']);
});
test('catalog fallback matches exact brand, category and model; refuses wrong generation and ambiguity',()=>{
 const row={category:'camera',brand:'Sony 7III همکار',model:'Sony 7III همکار'};
 const correct={id:'a',category_code:'camera',brand_name:'Sony',model:'Alpha 7 III',image_urls:['/equipment-demo/a.jpg']};
 const wrong={...correct,id:'b',model:'Alpha 7R III'};
 assert.equal(catalogKey('camera','Sony','Sony 7III همکار'),catalogKey('camera','Sony','Alpha 7 III'));
 assert.equal(chooseCatalog(row,[wrong,correct]).id,'a');
 assert.equal(chooseCatalog(row,[wrong]),null);
 assert.equal(chooseCatalog(row,[correct,{...correct,id:'duplicate'}]),null);
 assert.equal(chooseCatalog({...row,catalog_product_id:'linked'},[correct]),null);
 assert.equal(chooseCatalog({category:'lens',brand:'Sony',model:'70-200'},[{...correct,category_code:'lens',model:'FE 70-200mm F2.8 GM II'}]),null);
});
test('mobile sticky filter has opaque background and zero top gap; native and frame layouts isolated',()=>{
 assert.match(style,/@media\(max-width:820px\)/);
 assert.match(style,/not\(\.frameCustomerStore\).*rentalFilterDockV809\{position:sticky!important;top:0!important/);
 assert.match(style,/rentalFilterDockV809\{[^}]*background:#fff!important/);
 assert.match(style,/pb2327RentalAligned.*top:var\(--pb2327RentalTop\)/);
 assert.match(mobileRuntime.toString(),/nav\.getBoundingClientRect\(\)\.bottom/);
 assert.match(mobileRuntime.toString(),/pb2327PhotoCandidates\(row\)/);
});
test('final build scopes API patch to authenticated rental catalog and compiles browser runtime',()=>{
 const s=fs.readFileSync('dist/api/server.js','utf8'),b=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 const start=s.indexOf("url.pathname === '/api/customer/equipment-rental/items'"),end=s.indexOf("url.pathname === '/api/customer/equipment-rental/sale-items'",start),part=s.slice(start,end);
 assert.match(part,/equipmentRentalPhotographerCanAccessShop/);
 assert.match(part,/R2327 customer rental image parity/);
 assert.match(part,/const candidates=await pool.query/);
 assert.match(b,/id="pb2327MobileRentalStyle"/);
 assert.match(b,/pb853ShopPrimaryThumb\(i\)\?/);
 assert.equal(patchServer(s),s);assert.equal(patchBook(b),b);
 for(const m of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
});
