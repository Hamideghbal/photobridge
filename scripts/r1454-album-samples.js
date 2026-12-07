const PB1454Category=row=>row?.category==='package'?'package':'cover';
const PB1454CategoryName=kind=>kind==='package'?'کیف و باکس':'جلد آلبوم';
async function PB1454SaveSamples(items,hiddenDefaultKeys){
 items=items.map(row=>({...row,name:String(row.name||'').trim()}));if(items.some(row=>!row.name))throw Error('برای همه نمونه‌ها یک عنوان وارد کنید.');
 if(items.length>70)throw Error('کتابخانه حداکثر ۷۰ نمونه ظرفیت دارد. ابتدا نمونه‌های اضافی را حذف کنید.');
 const data=await Me('/api/admin/album-cover-presets',{method:'PUT',body:JSON.stringify({items,hiddenDefaultKeys})});
 if(data.queued||data.operationId||data.ok!==true||!Array.isArray(data.items))throw Error('ذخیره نمونه‌ها توسط سرور تأیید نشد.');
 for(const item of items){const saved=data.items.find(row=>row.key===item.key);if(!saved||saved.name!==item.name||PB1454Category(saved)!==PB1454Category(item)||saved.imageData!==item.imageData)throw Error('پاسخ سرور با نمونه‌های ارسالی یکسان نیست؛ دوباره ذخیره کنید.');}
 if(data.items.length!==items.length)throw Error('فهرست نمونه‌های ذخیره‌شده کامل نیست.');
 return data;
}
function PB1454SampleManager({onDirty}){
 const[items,setItems]=x.useState([]),[hidden,setHidden]=x.useState([]),[category,setCategory]=x.useState('cover'),[busy,setBusy]=x.useState(false),[ready,setReady]=x.useState(false),[error,setError]=x.useState(''),[notice,setNotice]=x.useState(''),[dirty,setDirty]=x.useState(false),[preview,setPreview]=x.useState(null);
 x.useEffect(()=>{onDirty?.(dirty);const warn=event=>{if(dirty){event.preventDefault();event.returnValue=''}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty]);
 const load=async()=>{setError('');try{const data=await Me('/api/admin/album-cover-presets');if(!Array.isArray(data.items))throw Error('دریافت نمونه‌ها کامل نشد.');setItems(data.items);setHidden(data.hiddenDefaultKeys||[]);setReady(true)}catch(err){setError(err.message||'دریافت کتابخانه انجام نشد.')}};
 x.useEffect(()=>{load()},[]);
 const persist=async(next=items,hide=hidden)=>{setBusy(true);setError('');setNotice('');try{const data=await PB1454SaveSamples(next,hide);setItems(data.items);setHidden(data.hiddenDefaultKeys||[]);setDirty(false);setNotice('نمونه‌ها ذخیره شدند و در انتخاب عکس لابراتوار در دسترس‌اند.');return true}catch(err){setError(err?.data?.display||err.message||'ذخیره انجام نشد.');return false}finally{setBusy(false)}};
 const upload=async event=>{const files=[...(event.target.files||[])];event.target.value='';if(!files.length)return;if(items.length+files.length>70){setError('ظرفیت کتابخانه ۷۰ نمونه است؛ تعداد کمتری انتخاب کنید.');return}setBusy(true);setError('');setNotice('');try{const added=[];for(const file of files){const imageData=await PB1383ReadImage(file);added.push({key:'sample-'+crypto.randomUUID(),name:String(file.name).replace(/\.[^.]+$/,'').replace(/[-_]+/g,' ').trim().slice(0,120)||'نمونه جدید',category,imageData,paletteStorage:{}})}const next=[...items,...added];setItems(next);setDirty(true);await persist(next)}catch(err){setError(err.message||'آماده‌سازی تصاویر انجام نشد.')}finally{setBusy(false)}};
 const rows=items.filter(row=>PB1454Category(row)===category);
 return e.jsxs('section',{className:'card panel pb1454SampleManager',children:[e.jsxs('div',{className:'panelHead',children:[e.jsxs('div',{children:[e.jsx('span',{className:'eyebrow',children:'کتابخانه مشترک فوتوبریج'}),e.jsx('h2',{children:'نمونه‌های جلد و کیف آلبوم'}),e.jsx('p',{children:'عکس‌های نمونه را بارگذاری و دسته‌بندی کنید. لابراتوار می‌تواند هنگام انتخاب عکس مدل یا رنگ، از این نمونه‌ها استفاده کند یا عکس خودش را بارگذاری کند.'})]}),e.jsxs('div',{className:'pb1454SampleActions',children:[e.jsxs('label',{className:'pb1454UploadButton',children:[busy?'در حال ذخیره…':'+ افزودن نمونه '+PB1454CategoryName(category),e.jsx('input',{type:'file',multiple:true,accept:'image/jpeg,image/png,image/webp',disabled:busy||!ready,onChange:upload})]}),e.jsx('button',{type:'button',className:'primary',disabled:busy||!ready||!dirty,onClick:()=>persist(),children:'ذخیره تغییرات'})]})]}),e.jsxs('div',{className:'pb1454SampleToolbar',children:[e.jsx('nav',{'aria-label':'دسته نمونه‌ها',children:['cover','package'].map(kind=>e.jsxs('button',{type:'button',className:category===kind?'active':'','aria-pressed':category===kind,disabled:busy,onClick:()=>setCategory(kind),children:[PB1454CategoryName(kind),' · ',V(items.filter(row=>PB1454Category(row)===kind).length)]},kind))}),e.jsx('small',{children:'JPG، PNG یا WebP · هر فایل تا ۸ مگابایت · حداکثر ۷۰ نمونه'})]}),error&&e.jsxs('div',{className:'alert error',role:'alert',children:[error,!ready&&e.jsx('button',{type:'button',onClick:load,children:'تلاش دوباره'})]}),notice&&e.jsx('p',{className:'pb1454SampleNotice',role:'status',children:notice}),!ready&&!error?e.jsx('p',{role:'status',children:'در حال دریافت نمونه‌ها…'}):e.jsx('div',{className:'pb1454SampleGrid',children:rows.length?rows.map(row=>e.jsxs('article',{children:[e.jsx('button',{type:'button',className:'pb1454SamplePreview','aria-label':'پیش‌نمایش '+row.name,onClick:()=>setPreview(row),children:e.jsx('img',{src:row.imageData,alt:row.name,loading:'lazy'})}),e.jsxs('label',{children:['عنوان نمونه',e.jsx('input',{value:row.name,maxLength:120,disabled:busy,onChange:event=>{setItems(old=>old.map(item=>item.key===row.key?{...item,name:event.target.value}:item));setDirty(true)}})]}),e.jsxs('label',{children:['دسته',e.jsx('select',{value:PB1454Category(row),disabled:busy,onChange:event=>{setItems(old=>old.map(item=>item.key===row.key?{...item,category:event.target.value}:item));setDirty(true)},children:['cover','package'].map(kind=>e.jsx('option',{value:kind,children:PB1454CategoryName(kind)},kind))})]}),e.jsxs('div',{className:'pb1454SampleCardFoot',children:[e.jsx('small',{children:row.builtIn?'نمونه داخلی':'نمونه بارگذاری‌شده'}),e.jsx('button',{type:'button',disabled:busy,onClick:async()=>{if(!await pb1452ArchiveDialog('نمونه «'+row.name+'» از انتخاب‌های بعدی حذف شود؟ عکس‌هایی که قبلاً لابراتوارها انتخاب و ذخیره کرده‌اند باقی می‌مانند.',{title:'حذف نمونه از کتابخانه',confirm:true,acceptLabel:'حذف نمونه'}))return;const next=items.filter(item=>item.key!==row.key),hide=row.builtIn?[...new Set([...hidden,row.key])]:hidden;await persist(next,hide)},children:'حذف نمونه'})]})]},row.key)):e.jsx('div',{className:'pb1454SampleEmpty',children:'برای این دسته هنوز نمونه‌ای ثبت نشده است. از «افزودن نمونه» استفاده کنید.'})}),preview&&e.jsx(On,{title:preview.name,onClose:()=>setPreview(null),children:e.jsx('img',{className:'pb1454LargePreview',src:preview.imageData,alt:preview.name})})]});
}
function g0(){const[advanced,setAdvanced]=x.useState(false),[dirty,setDirty]=x.useState(false);const change=async next=>{if(next===advanced)return;if(dirty&&!await pb1452ArchiveDialog('تغییرات نمونه‌ها هنوز ذخیره نشده‌اند. بدون ذخیره از این بخش خارج شوید؟',{title:'تغییرات ذخیره‌نشده',confirm:true,acceptLabel:'خروج بدون ذخیره'}))return;setDirty(false);setAdvanced(next)};return e.jsxs('div',{className:'pb1454SampleWorkspace',children:[e.jsxs('div',{className:'pb1454LibraryMode',children:[e.jsx('button',{type:'button',className:advanced?'':'active',onClick:()=>change(false),children:'مدیریت نمونه‌ها'}),e.jsx('button',{type:'button',className:advanced?'active':'',onClick:()=>change(true),children:'ابزار پیشرفته رنگ‌های جلد'})]}),advanced?e.jsx(PB1454LegacyCoverPresets,{}):e.jsx(PB1454SampleManager,{onDirty:setDirty})]})}
async function PB1454SampleImage(row){
 const source=String(row?.imageData||'');if(!/^data:image\/(?:jpeg|png|webp);base64,/i.test(source)&&!/^\/album-cover-library\/[A-Za-z0-9_./-]+\.(?:jpe?g|png|webp)$/i.test(source))throw Error('عکس نمونه معتبر نیست.');
 const response=await fetch(source,{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error('دریافت عکس نمونه انجام نشد. اتصال را بررسی کنید.');const blob=await response.blob();return PB1383ReadImage(new File([blob],'album-sample',{type:blob.type}));
}
/* R2237: show the current laboratory's saved album photos alongside the shared library.
   Read only; the existing gallery confirmation and save workflow stays unchanged. */
function PB2237LabSamples(settings){
 const items=[];
 for(const category of ['cover','package']){
  for(const row of PB1380Models(settings,category)){
   const add=(entry,label)=>{
    const images=entry?.images??(entry?.imageData?[entry.imageData]:[]);
    for(const [index,imageData] of images.entries()){
     if(!imageData)continue;
     items.push({key:'lab:'+category+':'+items.length,name:'لابراتوار · '+(label||'نمونه')+(images.length>1?' '+(index+1):''),category,imageData});
    }
   };
   const name=[row.title,row.modelName].filter(Boolean).join(' · ');
   add(row,name);
   for(const color of row.colors||row.palette||[])add(color,name+' · '+(color.name||color.colorValue||'رنگ'));
  }
 }
 return items;
}
function PB2237SampleAvailable(row){
 const source=String(row?.imageData||'');
 if(!/^data:image\/(?:jpeg|png|webp);base64,/i.test(source)&&!/^\/album-cover-library\/[A-Za-z0-9_./-]+\.(?:jpe?g|png|webp)$/i.test(source))return Promise.resolve(false);
 return new Promise(resolve=>{
  const img=new Image();
  let timer;
  const finish=ok=>{clearTimeout(timer);img.onload=null;img.onerror=null;resolve(ok)};
  img.onload=()=>finish(img.naturalWidth>0&&img.naturalHeight>0);
  img.onerror=()=>finish(false);
  timer=setTimeout(()=>finish(false),8000);
  img.src=source;
 });
}
async function PB2237LoadSamples(available=PB2237SampleAvailable){
 const results=await Promise.allSettled([
  Me('/api/lab/album-cover-presets').then(data=>{if(!Array.isArray(data.items))throw Error('library');return data.items}),
  Me('/api/lab/album-settings').then(data=>{if(!data.settings)throw Error('settings');return PB2237LabSamples(data.settings)})
 ]);
 const seen=new Set(),rows=[];
 for(const result of results)if(result.status==='fulfilled')for(const row of result.value){
  if(!row?.imageData)continue;
  const key=PB1454Category(row)+'\n'+row.imageData;
  if(seen.has(key))continue;
  seen.add(key);rows.push(row);
 }
 const valid=await Promise.all(rows.map(row=>Promise.resolve().then(()=>available(row)).catch(()=>false)));
 return {items:rows.filter((row,index)=>valid[index]),partial:results.some(result=>result.status==='rejected')};
}
function PB1454SampleChooser({disabled,onChoose}){
 const[open,setOpen]=x.useState(false),[items,setItems]=x.useState(null),[category,setCategory]=x.useState('cover'),[loading,setLoading]=x.useState(false),[error,setError]=x.useState('');
 const load=async()=>{setLoading(true);setError('');try{const data=await PB2237LoadSamples();setItems(data.items);if(data.partial)setError('دریافت نمونه‌ها انجام نشد یا بخشی از گالری در دسترس نیست؛ دوباره تلاش کنید.')}catch(err){setError('دریافت نمونه‌ها انجام نشد؛ اتصال را بررسی و دوباره تلاش کنید.')}finally{setLoading(false)}};
 return e.jsxs('section',{className:'pb1454SampleChooser',children:[e.jsx('button',{type:'button',disabled,onClick:()=>{setOpen(!open);if(!open&&!loading)load()},'aria-expanded':open,children:open?'بستن نمونه‌های فوتوبریج':'انتخاب از نمونه‌های فوتوبریج'}),open&&e.jsxs('div',{children:[e.jsx('p',{children:'نمونه‌های فوتوبریج و عکس‌های ذخیره‌شده همین لابراتوار در دسترس هستند. پس از انتخاب، تأیید گالری و سپس ذخیره تغییرات صفحه را بزنید.'}),e.jsx('nav',{'aria-label':'نوع عکس نمونه',children:['cover','package'].map(kind=>e.jsx('button',{type:'button',disabled:disabled||loading,className:category===kind?'active':'','aria-pressed':category===kind,onClick:()=>setCategory(kind),children:PB1454CategoryName(kind)},kind))}),loading&&e.jsx('p',{role:'status',children:'در حال دریافت نمونه‌ها…'}),error&&e.jsxs('p',{role:'alert',children:[error,e.jsx('button',{type:'button',disabled:loading,onClick:load,children:'تلاش دوباره'})]}),items&&e.jsx('div',{className:'pb1454SampleChoices',children:items.filter(row=>PB1454Category(row)===category).length?items.filter(row=>PB1454Category(row)===category).map(row=>e.jsxs('button',{type:'button',disabled:disabled||loading,onClick:async()=>{setError('');try{await onChoose(row)}catch(err){setError(err.message||'انتخاب نمونه انجام نشد.')}},children:[e.jsx('img',{src:row.imageData,alt:'',loading:'lazy'}),e.jsx('span',{children:row.name})]},row.key)):e.jsx('p',{children:'برای این دسته هنوز نمونه‌ای ثبت نشده است؛ می‌توانید عکس خودتان را اضافه کنید.'})})]})]});
}
