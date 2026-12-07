'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const read=p=>fs.readFileSync(p,'utf8');
const ctx=vm.runInNewContext(read('scripts/r2241-walkin-album-shared.js.txt')+'\n;({PB2241PublicAlbumCatalog,PB2241AlbumQuote,PB2241BindingRate})');
const tc={albumPricingMode:'separate',types:[{id:'album_binding_price',kind:'binding',active:true},{id:'special',kind:'binding',active:true},{id:'chassis',kind:'chassis'}],rates:{print:{special:30,chassis:900}},walkinRates:{print:{chassis:12}}};
const input={enabled:true,sizes:[{id:'a',printSizeId:'print',luster:900,silk:800,metallic:700,bindingPrice:20},{id:'hidden',printSizeId:'missing',luster:1}],covers:[{id:'c',sizeId:'a',price:100,colors:[{id:'red',price:100},{id:'unpriced',price:null}]},{id:'wrong',sizeId:'hidden',price:999}],packages:[{id:'pkg',sizeId:'a',price:40}],extras:[{id:'extra',price:5,pricingMode:'per_spread'}],printTariffCatalog:tc};
test('direct paper price replaces colleague tariff, keeps shared binding and projected cover/package amounts',()=>{
 const catalog=ctx.PB2241PublicAlbumCatalog(input,[{id:'print',luster:50,silk:null,metallic:70}]);
 assert.equal(catalog.sizes.length,1);const size=catalog.sizes[0];assert.equal(size.luster,50);assert.equal(size.silk,null);
 assert.equal(catalog.covers.length,1);assert.equal(catalog.covers[0].colors.length,1);
 assert.equal(catalog.printTariffCatalog.rates.print.chassis,undefined);
 assert.equal(ctx.PB2241AlbumQuote(catalog,size,'special','luster',2,catalog.covers[0],catalog.covers[0].colors[0],catalog.packages[0],catalog.extras),310);
 assert.equal(ctx.PB2241AlbumQuote(catalog,size,'special','silk',2,catalog.covers[0],null,null,[]),null);
 assert.equal(input.sizes[0].luster,900);
});
test('combined shared album rate charged once, not added to photo rate',()=>{
 const catalog=ctx.PB2241PublicAlbumCatalog({...input,printTariffCatalog:{...tc,albumPricingMode:'combined',albumCombinedRates:{print:{luster:80}}}},[{id:'print',luster:50}]);
 assert.equal(catalog.printTariffCatalog.types.length,1);
 assert.equal(ctx.PB2241AlbumQuote(catalog,catalog.sizes[0],'album_binding_price','luster',2,catalog.covers[0],catalog.covers[0].colors[0],null,[]),260);
 assert.equal(ctx.PB2241BindingRate(catalog,catalog.sizes[0],'album_binding_price','silk'),null);
});
test('shared QR/web intake shows two service choices and keeps previous print path',()=>{
 const js=read('dist/web/assets/index-UIRefine-v655-r84.js');
 const panel=js.slice(js.indexOf('function sw({slug:t})'),js.indexOf('function ',js.indexOf('function sw({slug:t})')+12));
 assert(panel.includes('PB2241WalkinChoice'));assert(panel.includes('PB2241WalkinAlbum'));assert(panel.includes('PB2184WalkinDetails'));
 assert(panel.includes('انتخاب عکس‌ها'));assert(js.includes('ثبت و ارسال آلبوم'));
 assert(js.includes('mode:"album",albumData:input'));assert(js.includes('entry.complete=true'));
 assert(read('dist/web/index.html').includes('walkinAlbum=r2241'));
});
test('public server saves snapshot with forced walk-in pricing and validates every uploaded page before album submit',()=>{
 const api=read('dist/api/server.js');
 assert(api.includes("albumCatalogForLab(labId,false,'walkin')"));
 assert(api.includes("undefined,'walkin',catalog"));
 assert(api.includes("order.mode==='album'"));
 assert(api.includes("Number(expected.spreads)"));
 assert(api.includes("mode:'album',source:'walkin'"));
 assert(api.includes("public_upload_token_hash=$2 FOR UPDATE"));
 assert(api.includes("walkin_customer_name,walkin_customer_mobile,album_data)"));
});
