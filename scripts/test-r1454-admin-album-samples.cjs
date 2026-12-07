const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const ui=fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8'),server=fs.readFileSync('dist/api/server.js','utf8'),helpers=fs.readFileSync('scripts/r1454-album-samples.js','utf8');
function ctx(extra={}){const c=vm.createContext({console,crypto:require('node:crypto').webcrypto,...extra});vm.runInContext(helpers,c);return c}
function sanitizer(){const a=server.indexOf('function albumCoverPresetState(raw)'),b=server.indexOf('function albumCoverPaletteUrls(',a),c=vm.createContext({crypto:require('node:crypto').webcrypto,DEFAULT_ALBUM_COVER_PRESETS:[{key:'builtin',name:'جلد ساده',imageData:'/album-cover-library/x.jpg'}],PREBUILT_ALBUM_COVER_PALETTE_KEYS:new Set(['builtin']),sanitizeAlbumCoverPaletteStorage:v=>v||{},prebuiltAlbumCoverPaletteStorage:()=>({})});vm.runInContext(server.slice(a,b),c);return c.albumCoverPresetState}
const photo='data:image/jpeg;base64,YQ==';
test('server normalizes cover/package categories, retains legacy covers and preserves hidden defaults',()=>{const clean=sanitizer();const result=clean({items:[{key:'bag',name:'کیف',imageData:photo,category:'package'},{key:'old',name:'جلد',imageData:photo},{key:'bad-kind',name:'جلد',imageData:photo,category:'unexpected'}],hiddenDefaultKeys:['builtin']});assert.equal(result.items.length,3);assert.equal(result.items.find(r=>r.key==='bag').category,'package');assert.equal(result.items.find(r=>r.key==='old').category,'cover');assert.equal(result.items.find(r=>r.key==='bad-kind').category,'cover');assert.equal(result.hiddenDefaultKeys[0],'builtin')});
test('invalid external images are still rejected by the existing server sanitizer',()=>{const rows=sanitizer()({items:[{key:'bad',name:'bad',category:'package',imageData:'https://outside.invalid/x.jpg'}]});assert(!rows.items.some(r=>r.key==='bad'))});
test('save validates persisted names/images/categories and refuses queued or incomplete success',async()=>{const item={key:'bag',name:'کیف',category:'package',imageData:photo};const c=ctx({Me:async(_,opts)=>{assert.equal(JSON.parse(opts.body).items[0].category,'package');return {ok:true,items:[item],hiddenDefaultKeys:[]}}});assert.equal((await c.PB1454SaveSamples([item],[])).items[0].name,'کیف');for(const result of [{queued:true},{ok:true,items:[]},{ok:true,items:[{...item,category:'cover'}]},{ok:true,items:[{...item,imageData:''}]}]){c.Me=async()=>result;await assert.rejects(c.PB1454SaveSamples([item],[]))}await assert.rejects(c.PB1454SaveSamples(Array(71).fill(item),[]),/۷۰/)});
test('sample selection materializes a local gallery copy through the normal image pipeline',async()=>{let copied=false;const c=ctx({File:class{constructor(parts,name,options){this.parts=parts;this.type=options.type}},fetch:async source=>{assert.equal(source,photo);return {ok:true,blob:async()=>({type:'image/jpeg'})}},PB1383ReadImage:async file=>{copied=true;assert.equal(file.type,'image/jpeg');return 'data:image/jpeg;base64,COPY'}});assert.equal(await c.PB1454SampleImage({imageData:photo}),'data:image/jpeg;base64,COPY');assert(copied);await assert.rejects(c.PB1454SampleImage({imageData:'https://outside.invalid/x.jpg'}),/معتبر/)});
test('sample chooser handles network errors and defers changes until gallery confirmation',()=>{assert(ui.includes('e.jsx(PB1454SampleChooser,{disabled:loading||photos.length>=12'));assert(ui.includes('const image=await PB1454SampleImage(row);setPhotos'));assert(ui.includes("onClick:()=>onCommit(photos)"));assert(helpers.includes('دریافت نمونه‌ها انجام نشد'));assert(helpers.includes("Me('/api/lab/album-cover-presets')"));assert(helpers.includes('key===item.key'))});
test('all existing admin tab handlers remain direct children and are grouped without replacing actions',()=>{const a=ui.indexOf('className:"adminTabs adminTabsUnified"'),b=ui.indexOf('className:"adminInternalScrollArea',a),nav=ui.slice(a,b);for(const key of ['labs','photographers','renewals','plans','finance','services','storage','sms','public-ai','contact','ai','guides','lab-defaults','cover-presets','account'])assert(nav.includes('I==="'+key+'"'),key);assert(nav.includes('/admin/domain-orders'));assert(nav.includes('PB771OpenAppearance'));assert(nav.includes('pb1454NavGroup'));assert(nav.indexOf('I==="cover-presets"')<nav.indexOf('I==="storage"'));assert(ui.includes('function PB1454LegacyCoverPresets()'))});
test('admin scrollbars override old hidden-scrollbar rules while styles remain scoped',()=>{const css=fs.readFileSync('scripts/r1454-admin-layout.css','utf8');assert(css.includes('overflow-x:auto!important'));assert(css.includes('scrollbar-width:thin!important'));assert(css.includes('::-webkit-scrollbar{display:block!important;height:10px!important}'));assert(css.includes('flex:1 1 auto!important;min-height:0!important'));assert(!css.includes('.labRoleWorkspace'));assert(fs.readFileSync('scripts/r1454-admin-navigation.js','utf8').includes("if(!location.pathname.startsWith('/admin'))return"))});
test('transform is idempotent and copied into the final native snapshot pipeline',()=>{const before=fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8');execFileSync(process.execPath,['scripts/enable-r1454-admin-album-samples.mjs']);assert.equal(fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8'),before);const build=fs.readFileSync('scripts/liara-fast-build.mjs','utf8');assert(build.indexOf('enable-r1454-admin-album-samples')<build.indexOf('prepare-lab-desktop-ui.mjs?final-after-r1344'))});

test('built-in reference overrides retain category, name and safe image persistence',()=>{const clean=sanitizer(),saved=clean({items:[{key:'builtin',name:'نمونه کیف',category:'package',imageData:'/album-cover-library/x.jpg'}]});assert.equal(saved.items[0].category,'package');assert.equal(saved.items[0].name,'نمونه کیف');assert.equal(clean({items:saved.items}).items[0].category,'package')});


test('R2237 sample selection merges only current-lab and shared photos, suppresses broken choices and preserves categories',async()=>{
 const old='data:image/jpeg;base64,b2xk', local='data:image/jpeg;base64,bG9jYWw=', palette='data:image/png;base64,cGFs', broken='/album-cover-library/missing.jpg';
 const settings={cover:[{title:'جلد',images:[local],colors:[{name:'سفید',images:[old]}]},{title:'چرم',categoryOnly:true,palette:[{name:'مشکی',images:[palette]}]}],package:[{title:'کیف',images:[old]}]};
 const before=JSON.stringify(settings),calls=[];
 const c=ctx({PB1380Models:(s,k)=>s[k],Me:async path=>{calls.push(path);return path.endsWith('presets')?{items:[{key:'shared',category:'cover',imageData:old},{key:'missing',category:'cover',imageData:broken}]}:{settings}}});
 const result=await c.PB2237LoadSamples(async row=>row.imageData!==broken);
 assert.equal(result.partial,false);
 assert.equal(result.items.length,4);
 assert.equal(result.items.filter(row=>row.imageData===old&&row.category==='cover').length,1);
 assert(result.items.some(row=>row.imageData===palette&&row.name.startsWith('لابراتوار')));
 assert(result.items.some(row=>row.imageData===old&&row.category==='package'));
 assert(!result.items.some(row=>row.imageData===broken));
 assert.deepEqual(calls,['/api/lab/album-cover-presets','/api/lab/album-settings']);
 assert.equal(JSON.stringify(settings),before);
 c.Me=async path=>{if(path.endsWith('presets'))throw Error('offline');return {settings}};
 const partial=await c.PB2237LoadSamples(async()=>true);
 assert.equal(partial.partial,true);
 assert.equal(partial.items.length,4);
});
test('R2237 binding header and selected tariff state stay explicitly readable',()=>{
 const css=fs.readFileSync('dist/web/photobridge-r2231-cover-controls.css','utf8');
 assert(css.includes('button[aria-pressed="false"]:not(:disabled):hover'));
 assert(css.includes('button[aria-pressed="true"]:focus'));
 assert(css.includes('color: #fff !important;'));
 assert(css.includes('.pb1810AlbumModalLayer .pb1810AlbumModalHead'));
 assert(css.includes('position: relative !important;'));
});
