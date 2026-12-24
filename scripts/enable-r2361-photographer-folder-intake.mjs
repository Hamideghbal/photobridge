function pb2367Browse(files,accept,mobile=false){
 const dialog=document.createElement('dialog');
 dialog.className='pb2367Browser';dialog.dir='rtl';
 dialog.setAttribute('aria-label','افزودن به سفارش');
 const el=(tag,parent,label)=>{const node=document.createElement(tag);if(label)node.textContent=label;parent.append(node);return node};
 const button=(parent,label,action)=>{const b=el('button',parent,label);b.type='button';b.onclick=action;return b};
 const root={name:'همه',children:new Map(),photos:[]},picked=new Set();
 function append(batch){for(const file of batch){
  let folder=root;
  const path=(file.webkitRelativePath||file.name).split('/');path.pop();
  for(const name of path){
   if(!folder.children.has(name))folder.children.set(name,{name,parent:folder,children:new Map(),photos:[]});
   folder=folder.children.get(name);
  }
  folder.photos.push(file);
 }}
 append(files);
 function* photos(folder){yield* folder.photos;for(const child of folder.children.values())yield* photos(child)}
 const header=el('header',dialog),back=button(header,'بازگشت',()=>render(current.parent)),heading=el('strong',header);
 el('p',dialog,'یک یا چند پوشه را تیک بزنید تا همهٔ عکس‌هایشان اضافه شوند. برای انتخاب عکس‌های خاص، روی نام پوشه بزنید.');
 const all=el('label',dialog),toggle=el('input',all);toggle.type='checkbox';el('span',all,'همهٔ عکس‌های این مسیر');
 const list=el('section',dialog),footer=el('footer',dialog);
 button(footer,'انصراف',()=>dialog.close());
 const submit=button(footer,'افزودن',()=>{const result=files.filter(f=>picked.has(f));dialog.close();accept(result)});
 let current,rows=[];
 function update(){
  let count=0,total=0;
  for(const {box,items} of rows){
   let n=0;for(const file of items)if(picked.has(file))n++;
   box.checked=n===items.length;box.indeterminate=n>0&&!box.checked;count+=n;total+=items.length;
  }
  toggle.checked=count===total;toggle.indeterminate=count>0&&count<total;
  submit.disabled=!picked.size;submit.textContent='افزودن '+picked.size.toLocaleString('fa-IR')+' عکس';
 }
 function select(items,checked){for(const file of items)checked?picked.add(file):picked.delete(file);update()}
 toggle.onchange=()=>select(photos(current),toggle.checked);
 function render(folder){
  all.hidden=!files.length;list.hidden=!files.length;current=folder;back.hidden=!folder.parent;heading.textContent=folder.name;rows=[];list.replaceChildren();list.scrollTop=0;
  function row(name,items,child){
   const line=el('div',list),box=el('input',line);box.type='checkbox';box.setAttribute('aria-label',name);
   box.onchange=()=>select(items,box.checked);rows.push({box,items});
   const b=button(line,name,()=>child?render(child):box.click());b.dir='auto';
   if(child)el('small',line,items.length.toLocaleString('fa-IR')+' عکس ‹');
  }
  for(const child of folder.children.values())row(child.name,[...photos(child)],child);
  for(const file of folder.photos)row(file.name,[file]);
  update();
 }
 if(mobile){
  const toolbar=el('nav',dialog);dialog.insertBefore(toolbar,all);
  const message=el('small',toolbar);message.setAttribute('role','status');
  function source(directory){
   const input=el('input',toolbar);input.type='file';input.multiple=true;input.hidden=true;
   if(directory)input.webkitdirectory=true;else input.accept='image/*,.psd,.tif,.tiff';
   const trigger=button(toolbar,directory?'باز کردن مسیر':'گالری',()=>input.click());
   trigger.className=directory?'pb2368Path':'pb2368Gallery';
   input.onchange=()=>{
    if(!dialog.isConnected)return;
    const batch=Array.from(input.files||[]).filter(pb2361IsPhoto);input.value='';
    if(!batch.length){message.textContent='عکس قابل استفاده‌ای پیدا نشد.';return}
    const known=new Set(files.map(identity));
    const fresh=batch.filter(file=>{const key=identity(file);if(known.has(key))return false;known.add(key);return true});
    files=files.concat(fresh);append(fresh);
    if(!directory){const byKey=new Map(files.map(f=>[identity(f),f]));for(const file of batch)picked.add(byKey.get(identity(file)))}
    message.textContent=directory&&!batch.some(file=>file.webkitRelativePath)?'این دستگاه فقط فایل‌ها را برگرداند. عکس‌ها را تیک بزنید.':'';
    render(root);
   };
  }
  function identity(file){return JSON.stringify([file.webkitRelativePath||file.name,file.size,file.lastModified])}
  source(true);source(false);
 }
 render(root);document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
 return ()=>dialog.remove();
}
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
 const pb2361FolderInput=x.useRef(null),pb2361FolderTarget=x.useRef(""),pb2361FolderBusy=x.useRef(false),pb2367Close=x.useRef(null),[pb2366Progress,pb2366SetProgress]=x.useState(null);
 x.useEffect(()=>()=>pb2367Close.current?.(),[s,t?.lab?.id]);
 const pb2361Locked=W||ie||c||!!PB1854snapshot?.orderId||!PB1854ready;
 const pb2361OpenFolder=id=>{
  if(!id||pb2361Locked||pb2361FolderBusy.current)return;
  if(!("webkitdirectory" in pb2361FolderInput.current)||typeof HTMLDialogElement==="undefined"||!HTMLDialogElement.prototype.showModal){m.current?.click();return}
  if(window.matchMedia("(pointer:coarse)").matches||window.PBAndroidTransfer){
   const context=PB1854context.current;
   pb2367Close.current=pb2367Browse([],selected=>{if(context===PB1854context.current)void pb2361AddFolder(id,()=>selected)},true);return
  }
  pb2361FolderTarget.current={id,context:PB1854context.current};
  pb2361FolderInput.current?.click();
 };
 const pb2361AddFolder=async(id,read)=>{
  if(!id||pb2361Locked||pb2361FolderBusy.current)return;
  const context=PB1854context.current;
  pb2361FolderBusy.current=true;pb2366SetProgress(null);K(true);
  try{
   const files=(await read()).filter(pb2361IsPhoto);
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
  children:[e.jsx("small",{children:"عکس‌ها یا چند پوشه را هم‌زمان اینجا رها کنید."})]
 });
 const pb2361Choice=e.jsx("p",{className:"pb2367Help",children:window.matchMedia("(pointer:coarse)").matches?"پس از انتخاب سایز، از گالری عکس بردارید یا در دستگاه‌های سازگار مسیر پوشه‌ها را باز کنید.":"پس از انتخاب سایز، پوشهٔ مادر را باز کنید. می‌توانید چند پوشه را تیک بزنید یا وارد پوشه شوید و عکس‌ها را جداگانه انتخاب کنید."});
 const ot=T.reduce(`);
 // Keep size selection and explain the shared browser.
 part=once(part,'options:z,value:C,onClose:()=>M(!1),onChoose:Pe','options:z,value:C,onClose:()=>M(!1),onChoose:Pe,pb2361Extra:pb2361Choice');
 const rangeStart=part.indexOf('Pe=ue=>{'),rangeEnd=part.indexOf('d=pb1602PreparePhotos',rangeStart);
 if(rangeStart<0||rangeEnd<=rangeStart||!part.slice(rangeStart,rangeEnd).includes('je=ue=>{'))throw Error('R2367 picker handlers missing');
 part=part.slice(0,rangeStart)+'Pe=ue=>{if(pb2361Locked||pb2361FolderBusy.current)return;w(ue);if(ue==="__custom__"){L(!0);return}const id=_e(ue);if(id)pb2361OpenFolder(id)},je=ue=>{if(pb2361Locked||pb2361FolderBusy.current)return;const id=_e("__custom__",ue);if(id){w("__custom__");pb2361OpenFolder(id)}},'+part.slice(rangeEnd);
 // R1178 groups repeated photos as copies. Folder-relative paths distinguish
 // different photos with identical name, size and timestamps in separate roots.
 part=once(part,'const identifier=oe=>[oe.name,oe.size,oe.lastModified]', 'const identifier=(oe,relativePath)=>[relativePath||pb2361FolderPaths.get(oe)||oe.webkitRelativePath||oe.name,oe.size,oe.lastModified]');
 part=part.replaceAll('identifier(old.file)','identifier(old.file,old.relativePath)').replaceAll('identifier(item.file)','identifier(item.file,item.relativePath)');
 // Folder selection is attached to one group id, not to the current global size.
 part=once(part,'e.jsx("input",{ref:g,hidden:!0,type:"file",',String.raw`e.jsx("input",{ref:pb2361FolderInput,hidden:!0,type:"file",multiple:!0,webkitdirectory:"","data-pb2361-folder":"true",onChange:event=>{const files=Array.from(event.currentTarget.files||[]),target=pb2361FolderTarget.current;event.currentTarget.value="";pb2361FolderTarget.current=null;if(!target||target.context!==PB1854context.current)return;const photos=files.filter(pb2361IsPhoto);if(!photos.length){Ze("در این مسیر عکسی پیدا نشد.");return}pb2367Close.current=pb2367Browse(photos,selected=>{if(target.context===PB1854context.current)void pb2361AddFolder(target.id,()=>selected)})}}),e.jsx("input",{ref:g,hidden:!0,type:"file",`);
 part=once(part,'ue.open&&e.jsx("div",{className:"simplePrintSizeBody"','pb2361FolderZone(ue.id),ue.open&&e.jsx("div",{className:"simplePrintSizeBody"');
 const addStart=part.indexOf('N=ue=>{'),addEnd=part.indexOf('pe=(ue,P)=>',addStart);
 if(addStart<0||addEnd<0||!part.slice(addStart,addEnd).includes('m.current'))throw Error('R2367 group picker missing');
 part=part.slice(0,addStart)+'N=ue=>{if(pb2361Locked||pb2361FolderBusy.current)return;ae(ue);$(null);pb2361OpenFolder(ue)},'+part.slice(addEnd);
 part=once(part,'qe=()=>{','qe=()=>{if(pb2361FolderBusy.current)return;');
 // Prevent selecting additional photos or deleting a group during folder enumeration.
 part=part.replace(/(className:"simplePrint(?:PhotoAddCard|EmptyGroup|GroupDelete)",disabled:)W(?!\|\|ie)/g,'$1W||ie||!!PB1854snapshot?.orderId');
 // Report progress without changing the existing recovery and submit transaction.
 part=once(part,'d=pb1602PreparePhotos','d=files=>{const ctx=PB1854context.current;return pb1602PreparePhotos(files,progress=>{if(ctx===PB1854context.current)pb2366SetProgress(progress)})}');
 part=once(part,'children:"در حال آماده‌کردن پیش‌نمایش عکس‌ها…"','children:pb2366Progress?.total?"در حال آماده‌سازی عکس‌ها… "+pb2366Progress.done.toLocaleString("fa-IR")+" از "+pb2366Progress.total.toLocaleString("fa-IR"):"در حال خواندن فایل‌ها…"');
 part=once(part,'catch{Ze("خواندن یکی از فایل‌ها انجام نشد.")}','catch(error){if(PB1854photoContext===PB1854context.current)Ze(error?.pb2366File?"آماده‌سازی فایل "+error.pb2366File+" بیش از حد طول کشید. این فایل را بررسی و دوباره انتخاب کنید.":"خواندن یکی از فایل‌ها انجام نشد.")}');
 // Use maps rather than repeatedly scanning all previous and new files.
 part=once(part,'const fresh=[...groups.values()].filter(row=>!existing.some(old=>identifier(old.file,old.relativePath)===identifier(row.file)));','const pb2366Existing=new Set(existing.map(old=>identifier(old.file,old.relativePath)));const fresh=[...groups.values()].filter(row=>!pb2366Existing.has(identifier(row.file)));');
 part=once(part,'const files=[...Q.files];','const files=[...Q.files],pb2366Indices=new Map(),pb2366Prepared=new Map();files.forEach((item,index)=>{const key=identifier(item.file,item.relativePath);if(!pb2366Indices.has(key))pb2366Indices.set(key,index)});oe.forEach(item=>{const key=identifier(item.file,item.relativePath);if(!pb2366Prepared.has(key))pb2366Prepared.set(key,item)});');
 part=once(part,'const old=files.find(item=>identifier(item.file,item.relativePath)===identifier(row.file));','const key=identifier(row.file),index=pb2366Indices.get(key),old=index===undefined?undefined:files[index];');
 part=once(part,'files[files.indexOf(old)]','files[index]');
 part=once(part,'const candidate=oe.find(item=>identifier(item.file,item.relativePath)===identifier(row.file));','const candidate=pb2366Prepared.get(key);');
 const helper=pb2367Browse.toString()+'\n'+'const pb2361FolderPaths=new WeakMap();'+pb2361IsPhoto.toString()+'\n'+pb2361ReadDrop.toString()+'\n';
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
  count++;return all.includes('folderIntake=r2368')?all:all.includes('folderIntake=r2361')?all.replace('folderIntake=r2361','folderIntake=r2368'):name+(query?query+'&':'?')+'folderIntake=r2368';
 });
 if(!count)throw Error('R2361 web bundle cache key missing');
 const htmlBytes=Buffer.from(updated.replace('photobridge-r1602-photographer-orders.css?v=r1602','photobridge-r1602-photographer-orders.css?v=r2368'));fs.writeFileSync(htmlFile,htmlBytes);
 for(const [suffix,compress] of [['.gz',gzipSync],['.br',brotliCompressSync]])if(fs.existsSync(htmlFile+suffix))fs.writeFileSync(htmlFile+suffix,compress(htmlBytes));
 console.log('[R2361] photographer folder intake ready for web and frozen native shell');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
