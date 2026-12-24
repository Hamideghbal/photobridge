import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('scripts/r1602-prepare-photos.js.txt','utf8');
const jpeg=(name='test.jpg',rotated=false)=>{
 const exif=rotated?[255,225,0,30,69,120,105,102,0,0,73,73,42,0,8,0,0,0,1,0,18,1,3,0,1,0,0,0,6,0,0,0]:[];
 const data=Uint8Array.from([255,216,...exif,255,192,0,11,8,11,184,15,160,1,1,17,0,255,218,0,8]);
 return new File([data,new Uint8Array(300000)],name,{type:'image/jpeg'});
};
function harness(overrides={}){
 let bitmapCalls=[],fallbacks=[],revoked=[],uid=0;
 const ctx=vm.createContext({Uint8Array,DataView,Math,Date,Promise,Error,URL:{createObjectURL:()=> 'blob:'+ ++uid,revokeObjectURL:url=>revoked.push(url)},crypto:{randomUUID:()=>String(++uid)},setTimeout,clearTimeout,
  Iv:async()=>({x:300,y:300}),Hc:async file=>{fallbacks.push(file.name);return {width:3000,height:4000,dpi:300,thumbUrl:'fallback'}},
  createImageBitmap:async(file,opts)=>{bitmapCalls.push(opts);return {width:opts.resizeWidth,height:opts.resizeHeight,close(){}}},
  document:{createElement:()=>({getContext:()=>({drawImage(){}}),toBlob:done=>done(new Blob(['thumb']))})},
  zs:()=>{},...overrides});
 vm.runInContext(source,ctx);return {ctx,bitmapCalls,fallbacks,revoked};
}
test('large JPEG preview keeps original file and print dimensions; resize requested',async()=>{
 const {ctx,bitmapCalls}=harness(),file=jpeg(),progress=[];
 const [photo]=await ctx.pb1602PreparePhotos([file],p=>progress.push([p.done,p.total]));
 assert.equal(photo.file,file);assert.equal(photo.width,4000);assert.equal(photo.height,3000);assert.equal(photo.dpi,300);
 assert.equal(bitmapCalls[0].resizeWidth,360);assert.equal(bitmapCalls[0].resizeHeight,270);assert.deepEqual(progress,[[0,1],[1,1]]);
});
test('orientation and unsupported formats retain existing decoder',async()=>{
 const {ctx,bitmapCalls,fallbacks}=harness();
 const files=[jpeg('rotated.jpg',true),new File(['test'],'img.png',{type:'image/png'})];
 const out=await ctx.pb1602PreparePhotos(files);
 assert.equal(out[0].file,files[0]);assert.equal(out[1].file,files[1]);assert.equal(bitmapCalls.length,0);assert.deepEqual(fallbacks.sort(),['img.png','rotated.jpg']);
});
test('timeout identifies offending photo and frees late thumbnail',async()=>{
 const {ctx,revoked}=harness();
 const promise=ctx.pb2366PreviewDeadline(jpeg(),()=>new Promise(resolve=>setTimeout(()=>resolve({thumbUrl:'late'}),30)),5);
 await assert.rejects(promise,error=>error.pb2366File==='test.jpg');
 await new Promise(resolve=>setTimeout(resolve,45));assert.deepEqual(revoked,['late']);
});
test('preview processing keeps at most two workers, order and final count',async()=>{
 let active=0,peak=0;const {ctx}=harness({Hc:async()=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,5));active--;return {width:1,height:1}}});
 const files=Array.from({length:12},(_,i)=>new File(['x'],i+'.png',{type:'image/png'}));const counts=[];
 const result=await ctx.pb1602PreparePhotos(files,p=>counts.push(p.done));
 assert.equal(peak,2);assert.equal(result.length,files.length);result.forEach((p,i)=>assert.equal(p.file,files[i]));assert.equal(counts.at(-1),12);
});

test('493 JPEGs retain originals and metadata without eager bitmap work',async()=>{
 const {ctx,bitmapCalls}=harness({IntersectionObserver:class {}});
 const file=jpeg(),out=await ctx.pb1602PreparePhotos(Array(493).fill(file));
 assert.equal(out.length,493);assert.equal(bitmapCalls.length,0);
 assert(out.every(p=>p.pb2372Lazy&&p.file===file&&p.width===4000&&p.height===3000&&p.dpi===300));
});

test('bulk feedback exposes first photos before the first read and reuses a short JPEG header',async()=>{
 const reads=[],events=[];
 const file=jpeg(),slice=file.slice.bind(file);
 file.slice=(a,b)=>{reads.push(b);return slice(a,b)};
 const {ctx}=harness({IntersectionObserver:class {},Iv:async h=>{
   const data=await h.slice(0,2097152).arrayBuffer();
   assert.equal(data.byteLength,32768);return {x:300,y:300};
 }});
 const pending=ctx.pb1602PreparePhotos(Array(24).fill(file),p=>events.push(p));
 assert.equal(events[0].first.length,6);assert.equal(events[0].first[0],file);assert.equal(reads.length,0);
 const out=await pending;assert.equal(out[0].dpi,300);assert.equal(reads.length,24);
 assert(reads.every(n=>n===32768));assert.equal(events.at(-1).done,24);
});
test('only embedded native print previews move to the outer window',()=>{
 const top={document:{body:{}}},body={},window={top,frameElement:{closest:s=>s.includes('print')}};
 const {ctx}=harness({window,document:{body,documentElement:{classList:{contains:()=>true}}}});
 assert.equal(ctx.pb2373PreviewRoot(),top.document.body);
 window.frameElement=null;assert.equal(ctx.pb2373PreviewRoot(),body);
});
test('200 JPEGs including rotated EXIF keep original order without full decodes',async()=>{
 const {ctx,bitmapCalls,fallbacks}=harness({IntersectionObserver:class {}});
 const inputs=Array.from({length:200},(_,i)=>jpeg(i+'.jpg',!!(i%2)));
 const out=await ctx.pb1602PreparePhotos(inputs);
 assert.equal(out.length,200);
 out.forEach((v,i)=>{assert.equal(v.file,inputs[i]);assert.equal(v.width,i%2?3000:4000);assert.equal(v.height,i%2?4000:3000)});
 assert.equal(bitmapCalls.length,0);assert.equal(fallbacks.length,0);
});
test('bulk non-JPEG fallback never decodes more than two images simultaneously',async()=>{
 let peak=0,active=0;
 const {ctx}=harness({IntersectionObserver:class {},Hc:async()=>{peak=Math.max(peak,++active);await new Promise(r=>setTimeout(r,3));active--;return {width:20,height:30}}});
 const out=await ctx.pb1602PreparePhotos(Array.from({length:40},(_,i)=>new File(['test'],i+'.png')));
 assert.equal(peak,2);assert.equal(out.length,40);
});
