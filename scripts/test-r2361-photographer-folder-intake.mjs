import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync,brotliDecompressSync} from 'node:zlib';
import {pb2361IsPhoto,pb2361ReadDrop,patchBundle} from './enable-r2361-photographer-folder-intake.mjs';
const image=(name,type='image/jpeg',size=100)=>({name,type,size});
const entry=(file,path)=>({isFile:true,fullPath:path,file:resolve=>resolve(file)});
const dir=batches=>({isDirectory:true,createReader(){let index=0;return{readEntries:resolve=>resolve(batches[index++]||[])}}});
const item=e=>({kind:'file',webkitGetAsEntry:()=>e});
test('folder filter honors images and PSD/TIFF while rejecting non-images and empty files',()=>{
 for(const name of ['a.JPG','b.psd','c.TIFF','d.webp'])assert(pb2361IsPhoto(image(name,'',20)));
 assert(pb2361IsPhoto(image('unknown','image/png')));
 for(const file of [image('note.txt','text/plain'),image('empty.jpg','image/jpeg',0),null])assert(!pb2361IsPhoto(file));
});
test('multiple roots, nested paths and more than one Chromium entry batch',async()=>{
 const paths=new WeakMap(),first=image('same.jpg'),second=image('same.jpg'),nested=image('nested.tif','');
 const bulk=Array.from({length:105},(_,i)=>entry(image(i+'.jpg'),'/folder-a/'+i+'.jpg'));
 const files=await pb2361ReadDrop({items:[
  item(dir([[entry(first,'/folder-a/same.jpg'),dir([[entry(nested,'/folder-a/sub/nested.tif')]])],bulk.slice(0,100),bulk.slice(100)])),
  item(dir([[entry(second,'/folder-b/same.jpg'),entry(image('readme.txt','text/plain'),'/folder-b/readme.txt')]]))
 ]},paths);
 assert.equal(files.length,108);
 assert.equal(paths.get(first),'folder-a/same.jpg');
 assert.equal(paths.get(second),'folder-b/same.jpg');
 assert.equal(paths.get(nested),'folder-a/sub/nested.tif');
 assert(files.includes(first)&&files.includes(second));
});
test('file fallback, non-file drag, empty folder and read failure',async()=>{
 const f=image('fallback.png'),paths=new WeakMap();
 assert.deepEqual(await pb2361ReadDrop({files:[f,image('bad.txt','text/plain')]},paths),[f]);
 assert.deepEqual(await pb2361ReadDrop({items:[{kind:'file',getAsFile:()=>f},{kind:'string'}]},paths),[f]);
 assert.deepEqual(await pb2361ReadDrop({items:[item(dir([]))]},paths),[]);
 await assert.rejects(pb2361ReadDrop({items:[item({isDirectory:true,createReader:()=>({readEntries:(_,reject)=>reject(Error('io'))})})]},paths),/io/);
});
test('real compiled web bundle: scoped picker, original multiple files and verified compressed variants',()=>{
 const file=process.env.PB2361_BUNDLE||'dist/web/assets/index-UIRefine-v655-r84.js';
 const bytes=fs.readFileSync(file),source=bytes.toString(),a=source.indexOf('function ej('),b=source.indexOf('function vh(',a),part=source.slice(a,b);
 assert.equal(patchBundle(source),source,'patch is idempotent');
 assert(part.includes('type:"file",multiple:!0,accept:"image/*,.psd,.tif,.tiff"'));
 assert(!part.includes('webkitdirectory:""'));
 assert(part.includes('pb2361FolderZone(ue.id)'));
 assert(part.includes('await _(id,files)'));
 assert(!part.includes('pb2361Mode')&&part.includes('pickPrintItems')&&part.includes('pb2366SetProgress'));
 assert(part.includes('pb2366Indices=new Map()')&&part.includes('pb2366Prepared.get(key)'));
 assert(source.includes('function pb2366PrintPreview('));
 assert(part.includes('context!==PB1854context.current'));
 assert(part.includes('pb1602Draft.current?.id!==id'),'supports a first selection into a pending new size');
 assert(source.includes('pb2361FolderPaths.get(file)||file.webkitRelativePath||file.name'));
 assert(part.includes('relativePath||pb2361FolderPaths.get(oe)||oe.webkitRelativePath||oe.name'));
 for(const [suffix,decode] of [['.gz',gunzipSync],['.br',brotliDecompressSync]])if(fs.existsSync(file+suffix))assert.deepEqual(decode(fs.readFileSync(file+suffix)),bytes);
});
