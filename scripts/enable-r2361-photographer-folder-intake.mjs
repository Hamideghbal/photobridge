import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';

// Keep file objects intact: the existing print composer owns previews, pricing,
// durable recovery and upload. Only folder enumeration is new.
export function pb2361IsPhoto(file){
 return !!file && file.size>0 && (/^image\//i.test(file.type||'') ||
  /\.(?:jpe?g|jfif|png|webp|gif|bmp|tiff?|psd|heic|heif|avif|ico|svg)$/i.test(file.name||''));
}
export async function pb2361ReadDrop(transfer,paths){
 const result=[],sources=[];
 // Read the drag data store synchronously before the first await.
 const items=Array.from(transfer.items||[]).filter(item=>item.kind==='file');
 for(const item of items){
  const entry=item.webkitGetAsEntry?.();
  if(entry)sources.push(entry);
  else {const file=item.getAsFile?.();if(pb2361IsPhoto(file))result.push(file)}
 }
 if(!items.length)return Array.from(transfer.files||[]).filter(pb2361IsPhoto);
 async function visit(entry){
  if(entry.isFile){
   const file=await new Promise((resolve,reject)=>entry.file(resolve,reject));
   if(pb2361IsPhoto(file)){
    if(entry.fullPath)paths.set(file,entry.fullPath.replace(/^\/+/, ''));
    result.push(file);
   }
  }else if(entry.isDirectory){
   const reader=entry.createReader();
   // Chromium returns directory entries in batches (often just 100).
   for(;;){
    const batch=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));
    if(!batch.length)break;
    for(const child of batch)await visit(child);
   }
  }
 }
 for(const entry of sources)await visit(entry);
 return result;
}
const pathOf='assets/index-UIRefine-v655-r84.js';
const once=(text,from,to)=>{
 if(text.split(from).length!==2)throw Error('R2361 anchor missing or ambiguous: '+from.slice(0,125));
 return text.replace(from,()=>to);
};
export function patchBundle(source){
 if(source.includes('const pb2361FolderPaths=new WeakMap'))return source;
 const start=source.indexOf('function ej('),end=source.indexOf('function vh(',start);
 if(start<0||end<=start)throw Error('R2361 print component missing');
 let part=source.slice(start,end);
 part=once(part,'const ot=T.reduce(',String.raw`
 const pb2361FolderBusy=x.useRef(false),[pb2366Progress,pb2366SetProgress]=x.useState(null);
 const pb2361Locked=W||ie||c||!!PB1854snapshot?.orderId||!PB1854ready;
 const [pb2372Folder,setFolder2373]=x.useState(false);
 const pb2372Mobile=!window.photoBridgeQueue?.pickPrintItems&&typeof matchMedia==="function"&&matchMedia("(pointer:coarse), (max-width:820px)").matches&&"webkitdirectory" in document.createElement("input");
 const pb2361OpenFolder=async (id,folder=pb2372Folder)=>{
  if(!id||pb2361Locked||pb2361FolderBusy.current)return;
  const input=m.current,bridge=window.photoBridgeQueue,context=PB1854context.current;
  if(!bridge?.pickPrintItems){
   if(!folder||!pb2372Mobile){input?.click();return}
   setFolder2373(false);
   const picker=document.createElement("input");
   picker.type="file";picker.multiple=true;picker.webkitdirectory=true;
   picker.onchange=()=>{if(context===PB1854context.current&&picker.files?.length)void pb2361AddFolder(id,()=>Array.from(picker.files))};
   picker.click();return
  }
  pb2361FolderBusy.current=true;
  const token=crypto.randomUUID();
  input.dataset.pbPrintTarget=token;
  try{
   pb2366SetProgress(null);K(true);
   const paths=await bridge.pickPrintItems(token);
   await new Promise(resolve=>setTimeout(resolve,0));
   if(context!==PB1854context.current||!input.isConnected||!paths)return;
   if(!paths.length){Ze("در انتخاب شما عکسی پیدا نشد.");return}
   const files=Array.from(input.files);
   if(files.length!==paths.length||files.some((file,i)=>paths[i].split("/").pop()!==file.name))throw Error("selection_changed");
   files.forEach((file,i)=>pb2361FolderPaths.set(file,paths[i]));
   pb2361FolderBusy.current=false;
   await pb2361AddFolder(id,()=>files);
  }catch{if(context===PB1854context.current)Ze("خواندن انتخاب انجام نشد. دسترسی به مسیر را بررسی کنید.")}
  finally{delete input.dataset.pbPrintTarget;input.value="";pb2361FolderBusy.current=false;if(context===PB1854context.current)K(false)}
 };
 const pb2361AddFolder=async(id,read)=>{
  if(!id||pb2361Locked||pb2361FolderBusy.current)return;
  const context=PB1854context.current;
  pb2361FolderBusy.current=true;pb2366SetProgress(null);K(true);
  try{
   const selection=await read();
   await new Promise(resolve=>setTimeout(resolve,0));
   const files=selection.filter(pb2361IsPhoto);
   // R1602 creates a new size group only when the first photos are added.
   if(context!==PB1854context.current||(!E.current.some(group=>group.id===id)&&pb1602Draft.current?.id!==id))return;
   if(!files.length){Ze("در پوشه انتخاب‌شده فایل تصویری قابل استفاده پیدا نشد.");return}
   await _(id,files);
  }catch{if(context===PB1854context.current)Ze("خواندن پوشه انجام نشد. دوباره انتخاب کنید.")}
  finally{pb2361FolderBusy.current=false;if(context===PB1854context.current)K(false)}
 };
 const pb2361FolderZone=id=>e.jsxs("div",{
  className:"pb2361FolderZone",dir:"rtl",
  
  onDragOver:event=>{if(Array.from(event.dataTransfer.types||[]).includes("Files")){event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect=pb2361Locked?"none":"copy"}},
  onDrop:event=>{if(!Array.from(event.dataTransfer.types||[]).includes("Files"))return;event.preventDefault();event.stopPropagation();if(!pb2361Locked)void pb2361AddFolder(id,()=>pb2361ReadDrop(event.dataTransfer,pb2361FolderPaths))},
  children:[pb2372Mobile?e.jsx("button",{type:"button",className:"pb2372Pick",disabled:pb2361Locked,onClick:ev=>{ev.stopPropagation();pb2361OpenFolder(id,true)},children:"افزودن پوشه"}):e.jsx("small",{children:"عکس‌ها یا چند پوشه را هم‌زمان اینجا رها کنید."})]
 });
 const pb2361Choice=window.photoBridgeQueue?.pickPrintItems?e.jsx("p",{className:"pb2367Help",children:"برای افزودن پوشه آن را انتخاب کنید. برای انتخاب عکس‌های داخلش، روی پوشه دابل‌کلیک کنید."}):pb2372Mobile?e.jsx("button",{type:"button",className:"pb2372Pick","aria-pressed":pb2372Folder,onClick:()=>setFolder2373(!pb2372Folder),children:pb2372Folder?"✓ پس از انتخاب سایز، پوشه را انتخاب کنید":"انتخاب پوشه به‌جای عکس"}):null;
 const ot=T.reduce(`);
 // Keep size selection and explain the shared browser.
 part=once(part,'options:z,value:C,onClose:()=>M(!1),onChoose:Pe','options:z,value:C,onClose:()=>M(!1),onChoose:Pe,pb2361Extra:pb2361Choice');
 part=once(part,'Be.thumbUrl?e.jsx("img",{src:Be.thumbUrl,alt:""})','Be.pb2372Lazy?e.jsx(PB2372Thumb,{file:Be.file},Be.id):Be.thumbUrl?e.jsx("img",{src:Be.thumbUrl,alt:""})');
 // Isolate both native pickers even when a legacy stylesheet overrides [hidden].
 for(const ref of ['m','g']){
  const marker='e.jsx("input",{ref:'+ref+',hidden:!0,type:"file"';
  const start=part.indexOf(marker);
  if(start<0)throw Error('Missing internal print input '+ref);
  const end=part.indexOf('ue.currentTarget.value=""}})',start);
  if(end<0)throw Error('Missing end of print input '+ref);
  const stop=end+'ue.currentTarget.value=""}})'.length;
  part=part.slice(0,start)+'e.jsx("div",{hidden:!0,className:"pb2375InternalPicker",style:{display:"none"},children:'+part.slice(start,stop)+'})'+part.slice(stop);
 }
 const previewStart=part.indexOf('className:"simplePrintPreviewOverlay"');
 if(previewStart<0)throw Error('Missing print preview');
 const target=part.indexOf(',document.body)',previewStart);
 if(target<0)throw Error('Missing print preview target');
 part=part.slice(0,target)+',pb2373PreviewRoot()'+part.slice(target+',document.body'.length);
 const rangeStart=part.indexOf('Pe=ue=>{'),rangeEnd=part.indexOf('d=pb1602PreparePhotos',rangeStart);
 if(rangeStart<0||rangeEnd<=rangeStart||!part.slice(rangeStart,rangeEnd).includes('je=ue=>{'))throw Error('R2367 picker handlers missing');
 part=part.slice(0,rangeStart)+'Pe=ue=>{if(pb2361Locked||pb2361FolderBusy.current)return;w(ue);if(ue==="__custom__"){L(!0);return}const id=_e(ue);if(id)pb2361OpenFolder(id)},je=ue=>{if(pb2361Locked||pb2361FolderBusy.current)return;const id=_e("__custom__",ue);if(id){w("__custom__");pb2361OpenFolder(id)}},'+part.slice(rangeEnd);
 // R1178 groups repeated photos as copies. Folder-relative paths distinguish
 // different photos with identical name, size and timestamps in separate roots.
 part=once(part,'const identifier=oe=>[oe.name,oe.size,oe.lastModified]', 'const identifier=(oe,relativePath)=>[relativePath||pb2361FolderPaths.get(oe)||oe.webkitRelativePath||oe.name,oe.size,oe.lastModified]');
 part=part.replaceAll('identifier(old.file)','identifier(old.file,old.relativePath)').replaceAll('identifier(item.file)','identifier(item.file,item.relativePath)');
 // Folder selection is attached to one group id, not to the current global size.
 part=once(part,'_(p.current||J,ue.target.files),ue.currentTarget.value=""','ue.currentTarget.dataset.pbPrintTarget||(_(p.current||J,ue.target.files),ue.currentTarget.value="")');
 part=once(part,'ue.open&&e.jsx("div",{className:"simplePrintSizeBody"','pb2361FolderZone(ue.id),ue.open&&e.jsx("div",{className:"simplePrintSizeBody"');
 const addStart=part.indexOf('N=ue=>{'),addEnd=part.indexOf('pe=(ue,P)=>',addStart);
 if(addStart<0||addEnd<0||!part.slice(addStart,addEnd).includes('m.current'))throw Error('R2367 group picker missing');
 part=part.slice(0,addStart)+'N=ue=>{if(pb2361Locked||pb2361FolderBusy.current)return;ae(ue);$(null);pb2361OpenFolder(ue)},'+part.slice(addEnd);
 part=once(part,'qe=()=>{','qe=()=>{if(pb2361FolderBusy.current)return;');
 // Prevent selecting additional photos or deleting a group during folder enumeration.
 part=part.replace(/(className:"simplePrint(?:PhotoAddCard|EmptyGroup|GroupDelete)",disabled:)W(?!\|\|ie)/g,'$1W||ie||!!PB1854snapshot?.orderId');
 // Report progress without changing the existing recovery and submit transaction.
 part=once(part,'d=pb1602PreparePhotos','d=files=>{const ctx=PB1854context.current;return pb1602PreparePhotos(files,progress=>{if(ctx===PB1854context.current)pb2366SetProgress(progress)})}');
 part=once(part,'children:"در حال آماده‌کردن پیش‌نمایش عکس‌ها…"','children:pb2366Progress?.first?e.jsxs("div",{className:"pb2373Early",children:[e.jsx("div",{children:"در حال آماده‌سازی عکس‌ها… "+pb2366Progress.done.toLocaleString("fa-IR")+" از "+pb2366Progress.total.toLocaleString("fa-IR")}),e.jsx("div",{className:"pb2373Strip",children:pb2366Progress.first.map((file,i)=>e.jsx(PB2372Thumb,{file},i))},pb2366Progress.batch)]}):pb2366Progress?.total?"در حال آماده‌سازی عکس‌ها… "+pb2366Progress.done.toLocaleString("fa-IR")+" از "+pb2366Progress.total.toLocaleString("fa-IR"):"در حال خواندن فایل‌ها…"');
 part=once(part,'catch{Ze("خواندن یکی از فایل‌ها انجام نشد.")}','catch(error){if(PB1854photoContext===PB1854context.current)Ze(error?.pb2366File?"آماده‌سازی فایل "+error.pb2366File+" بیش از حد طول کشید. این فایل را بررسی و دوباره انتخاب کنید.":"خواندن یکی از فایل‌ها انجام نشد.")}');
 // Use maps rather than repeatedly scanning all previous and new files.
 part=once(part,'const fresh=[...groups.values()].filter(row=>!existing.some(old=>identifier(old.file,old.relativePath)===identifier(row.file)));','const pb2366Existing=new Set(existing.map(old=>identifier(old.file,old.relativePath)));const fresh=[...groups.values()].filter(row=>!pb2366Existing.has(identifier(row.file)));');
 part=once(part,'const files=[...Q.files];','const files=[...Q.files],pb2366Indices=new Map(),pb2366Prepared=new Map();files.forEach((item,index)=>{const key=identifier(item.file,item.relativePath);if(!pb2366Indices.has(key))pb2366Indices.set(key,index)});oe.forEach(item=>{const key=identifier(item.file,item.relativePath);if(!pb2366Prepared.has(key))pb2366Prepared.set(key,item)});');
 part=once(part,'const old=files.find(item=>identifier(item.file,item.relativePath)===identifier(row.file));','const key=identifier(row.file),index=pb2366Indices.get(key),old=index===undefined?undefined:files[index];');
 part=once(part,'files[files.indexOf(old)]','files[index]');
 part=once(part,'const candidate=oe.find(item=>identifier(item.file,item.relativePath)===identifier(row.file));','const candidate=pb2366Prepared.get(key);');
 const helper='const pb2361FolderPaths=new WeakMap();'+pb2361IsPhoto.toString()+'\n'+pb2361ReadDrop.toString()+'\n';
 source=source.slice(0,start)+helper+part+source.slice(end);
 // R1602's parallel decoder is the single original-file preparation path.
 source=once(source,'relativePath:String(file.webkitRelativePath||file.name)','relativePath:String(pb2361FolderPaths.get(file)||file.webkitRelativePath||file.name)');
 // Extra mode controls are present only for print, not any other use of this chooser.
 source=once(source,'function zv({title:t,subtitle:a,options:s,value:r,onChoose:o,onClose:l})','function zv({title:t,subtitle:a,options:s,value:r,onChoose:o,onClose:l,pb2361Extra})');
 const modalStart=source.indexOf('function zv('),modalEnd=source.indexOf('function sb(',modalStart);
 let modal=source.slice(modalStart,modalEnd);
 modal=once(modal,'e.jsx("div",{className:"uploadChoiceGrid",','pb2361Extra,e.jsx("div",{className:"uploadChoiceGrid",');
 return source.slice(0,modalStart)+modal+source.slice(modalEnd);
}
export function run(){
 const root='dist/web/',file=root+pathOf;
 const bytes=Buffer.from(patchBundle(fs.readFileSync(file,'utf8')));
 fs.writeFileSync(file,bytes);
 for(const [suffix,compress] of [['.gz',gzipSync],['.br',brotliCompressSync]])if(fs.existsSync(file+suffix))fs.writeFileSync(file+suffix,compress(bytes));
 execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
 const htmlFile=root+'index.html',html=fs.readFileSync(htmlFile,'utf8');
 let count=0;
 const updated=html.replace(/(index-UIRefine-v655-r84\.js)(\?[^"'<>\s]*)?/g,(all,name,query)=>{
  count++;return all.includes('folderIntake=r2375')?all:all.includes('folderIntake=r2361')?all.replace('folderIntake=r2361','folderIntake=r2375'):name+(query?query+'&':'?')+'folderIntake=r2375';
 });
 if(!count)throw Error('R2361 web bundle cache key missing');
 const htmlBytes=Buffer.from(updated.replace('photobridge-r1602-photographer-orders.css?v=r1602','photobridge-r1602-photographer-orders.css?v=r2375'));fs.writeFileSync(htmlFile,htmlBytes);
 for(const [suffix,compress] of [['.gz',gzipSync],['.br',brotliCompressSync]])if(fs.existsSync(htmlFile+suffix))fs.writeFileSync(htmlFile+suffix,compress(htmlBytes));
 console.log('[R2361] photographer folder intake ready for web and frozen native shell');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
