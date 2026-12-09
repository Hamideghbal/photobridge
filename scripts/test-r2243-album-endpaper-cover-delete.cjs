'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const read=p=>fs.readFileSync(p,'utf8');
const ctx=vm.runInNewContext(read('scripts/r2243-endpaper.js.txt')+'\n;({PB2243Endpaper,PB2243EndpaperLine,PB2243CleanEndpaperRates})');
test('endpaper is optional, per size, independent for walk-in and colleague, and exactly one invoice line',()=>{
 const c={albumEndpaperRates:{a:500,b:0},walkinAlbumEndpaperRates:{a:750}};
 assert.equal(ctx.PB2243Endpaper(c,{printSizeId:'a'},'colleague'),500);
 assert.equal(ctx.PB2243Endpaper(c,{printSizeId:'a'},'walkin'),750);
 assert.equal(ctx.PB2243EndpaperLine(c,{printSizeId:'b'},'colleague'),null);
 assert.equal(ctx.PB2243EndpaperLine(c,{},'walkin'),null);
 const line=ctx.PB2243EndpaperLine(c,{printSizeId:'a'},'colleague');
 assert.equal(line.quantity,1);assert.equal(line.lineTotal,500);
 assert.deepEqual({...ctx.PB2243CleanEndpaperRates({a:500,b:0,c:-1,d:1.5,e:'',f:null,g:9000000001})},{a:500,b:0});
});
test('final tariff API persists only the requested audience and freezes the fee once before the ordinary extra-line total',()=>{
 const api=read('dist/api/server.js'),catalog=read('dist/api/lab-print-catalog.js');
 assert(catalog.includes('albumEndpaperRates:PB2243CleanEndpaperRates(data.albumEndpaperRates)'));
 assert(api.includes('const feeField=audience==="walkin"?"walkinAlbumEndpaperRates":"albumEndpaperRates"'));
 assert(api.includes('if(Object.hasOwn(row,"endpaperPrice"))'));
 assert(api.includes('if(pb2243EndpaperLine)extraLines.push(pb2243EndpaperLine);'));
 assert(api.includes('endpaperPrice:pb2243EndpaperLine?.unitPrice||0'));
 const start=api.indexOf('const PB2241Papers='),end=api.indexOf('async function pb2241AlbumForWalkin(',start);
 assert(start>=0&&end>start);
 const f=vm.runInNewContext(read('scripts/r2243-endpaper.js.txt')+'\n'+api.slice(start,end)+'\n;({PB2241PublicAlbumCatalog,PB2241AlbumQuote})');
 const input={enabled:true,sizes:[{id:'size',printSizeId:'a',bindingPrice:999,luster:900}],covers:[{id:'cover',sizeId:'size',price:100,colors:[{id:'red',price:100}]}],printTariffCatalog:{albumPricingMode:'separate',types:[{id:'album_binding_price',kind:'binding'},{id:'model',kind:'binding'}],rates:{a:{model:999}},walkinAlbumBindingRates:{a:{album_binding_price:20,model:30}},albumEndpaperRates:{a:400},walkinAlbumEndpaperRates:{a:60}}};
 const p=f.PB2241PublicAlbumCatalog(input,[{id:'a',luster:50}]),size=p.sizes[0],cover=p.covers[0];
 assert.equal(size.bindingPrice,20);
 assert.equal(f.PB2241AlbumQuote(p,size,'model','luster',2,cover,cover.colors[0],null,[]),320);
 assert.equal(f.PB2241AlbumQuote(p,size,'model','luster',10,cover,cover.colors[0],null,[]),960);
 const combined=f.PB2241PublicAlbumCatalog({...input,printTariffCatalog:{...input.printTariffCatalog,albumPricingMode:'combined',albumCombinedRates:{a:{luster:999}},walkinAlbumCombinedRates:{a:{luster:60}},walkinAlbumCombinedModelRates:{a:{model:{luster:80}}}}},[{id:'a',luster:50}]);
 assert.equal(f.PB2241AlbumQuote(combined,combined.sizes[0],'model','luster',2,combined.covers[0],combined.covers[0].colors[0],null,[]),320);
});
test('web and native use body portal for the cover/package inputs and guard destructive group actions',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=read(root+'/assets/index-UIRefine-v655-r84.js'),manual=read(root+'/photobridge-r1137-lab-local-intake.js');
  assert(ui.includes('children:"بدرقه"'));assert(ui.includes('endpaperPrice:clean(entry.endpaperPrice)'));
  assert(ui.includes('ma+_a+Ha+Ia+fa+pb2243Fee'));
  assert(ui.includes('open&&position&&ra.createPortal'));
  assert(ui.includes('await PB2243ConfirmDelete(P.files.length)'));
  assert(ui.includes('await PB2243ConfirmDelete(E.current.reduce'));
  assert(manual.includes('await PB2243ConfirmDelete(count)'));assert(manual.includes('group.items.length!==count'));
  assert(!manual.includes('pb2243ClearPhotos'));
  assert(manual.includes("await PB2243ConfirmDelete(1,false,'single')"));
  assert(manual.includes('!group.items.includes(item)'));
  assert(ui.includes('await PB2243ConfirmDelete(1,false,"single")'));
  assert(ui.includes("await PB2243ConfirmDelete(1,false,'queued')"));
  assert(read(root+'/index.html').includes('photoDelete=r2246'));
  assert(read(root+'/index.html').includes('manualSize=r2247'));
  assert(manual.includes('function pb2247SizeReady()'));
  assert(manual.includes("add.onclick=async()=>{if(!pb2247SizeReady())return;"));
  assert(manual.includes("if(event.target===fileInput&&!pb2247SizeReady())"));
  assert(manual.includes("if(!albumMode&&!String(size||'').trim())throw Error"));
  assert(manual.includes('total+=pb2243Fee'));
  assert(read(root+'/index.html').includes('albumEndpaper=r2243'));
 }
});
