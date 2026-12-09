import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {runtime,patchPortal} from './enable-r2245-store-gallery-performance.mjs';
function harness(){
 const code=runtime+';return {urls:pb837RowImageUrls,thumb:pb853PrimaryThumb,lookup:pb837CatalogProductForRow,card:pb834CardImageFail,edit:pb834ThumbFail};';
 const data={catalog:{products:Array.from({length:90},(_,i)=>({id:String(i),brand_name:'B',model:'M'+i}))}};
 const rows=Array.from({length:8},(_,i)=>'/api/full/'+i),thumbs=rows.map((_,i)=>'/api/thumb/'+i),item={id:'item',image_urls:rows,thumbnail_urls:thumbs};
 const itemGallery=[{url:'/api/full/0'}],saleGallery=[];
 const f=new Function('data','item','itemGallery','saleGallery',[
  "let pb834Urls=r=>r?.image_urls||[],pb837RowImageUrls=()=>['/preset'],pb853PrimaryThumb=()=>'/preset-thumb',pb853ThumbForFull=()=>'',pb842ImageSourceAttrs=()=>'',pb834CardImageFail=()=>{},pb834ThumbFail=()=>{},pb834RenderGallery=()=>{},pb834GalleryStep=()=>{},pb837CatalogProductForRow=()=>null;",
  "const pb834ItemBy=()=>item,pb854GalleryUrls=()=>item.image_urls,pb842FallbackImage=()=>'/fallback.svg',pb832Norm=s=>String(s||'').toLowerCase(),pb833ModelCore=s=>String(s||'').toLowerCase();",code].join('\n'));
 return {h:f(data,item,itemGallery,saleGallery),item,itemGallery,data};
}
test('all eight saved photos take priority; correct thumbnail mapping; catalogue index handles 90 rows and refresh',()=>{
 const {h,item,data}=harness();assert.deepEqual(h.urls(item),item.image_urls);assert.equal(h.thumb(item),'/api/thumb/0');assert.equal(h.lookup({catalog_product_id:'89'}).model,'M89');assert.equal(h.lookup({brand:'b',model:'m80'}).id,'80');data.catalog.products=[{id:'new',brand_name:'X',model:'Y'}];assert.equal(h.lookup({catalog_product_id:'new'}).model,'Y');
});
test('failed thumbnail tries original of the same photo; failed edit preview never deletes saved gallery',()=>{
 const {h,itemGallery}=harness();const img={isConnected:true,src:'/api/thumb/0',dataset:{},getAttribute(){return this.src},closest(){return {classList:{add(){}}}}};
 h.card(img,'items','item');assert.equal(img.src,'/api/full/0');h.card(img,'items','item');assert.equal(img.src,'/api/thumb/1');
 const edit={...img,src:'/broken'};h.edit(edit,'item',0);assert.equal(edit.src,'/api/full/0');h.edit(edit,'item',0);assert.equal(itemGallery.length,1);
});
test('final deployed portal contains the shared patch, lazy gallery and original build guards',()=>{
 const html=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8');
 assert.ok(html.includes('id="pb2245StoreGalleryPerformance"'));
 assert.ok(!html.includes("if(!native||!data?.shop||data.staffMode||['frame','chassis','frame_chassis']"));
 assert.ok(html.includes('cardAttempts=new WeakMap()'));assert.ok(html.includes('pb2205StableCards'));assert.ok(html.includes('pb2206StableFilter'));
 assert.equal(patchPortal(html),html);
});
