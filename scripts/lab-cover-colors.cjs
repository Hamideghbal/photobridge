'use strict';

function CoverColorCopy({catalog, materialId, setCatalog, label, isPlaceholder}) {
 const [open, setOpen] = x.useState(false);
 const [colors, setColors] = x.useState([]);
 const [targets, setTargets] = x.useState([]);
 const variants = catalog.variants || [];
 const names = new Map(catalog.types.map(type => [type.id, type]));
 const materials = new Map(catalog.materials.map(material => [material.id, material.name]));
 const sources=variants.filter(row=>names.has(row.typeId)&&!isPlaceholder(names.get(row.typeId)));
 const [sourceId,setSourceId]=x.useState('');
 const source=sources.find(row=>row.id===sourceId)||sources.find(row=>row.materialId===materialId&&row.attachedColorIds?.length)||sources[0];
 const choices = catalog.colors.filter(color => source?.attachedColorIds?.includes(color.id));
 const models = variants.filter(row => row.id !== source?.id && names.has(row.typeId) && !isPlaceholder(names.get(row.typeId)));
 const toggle = (setter,id) => setter(old => old.includes(id) ? old.filter(value => value !== id) : [...old,id]);
 function copy() {
  setCatalog(current => {
   const origin = current.variants.find(row => row.id === source?.id);
   const ids = colors.filter(id => origin?.attachedColorIds?.includes(id) && current.colors.some(color => color.id === id));
   return {...current, variants:current.variants.map(row => targets.includes(row.id) && row.id !== source?.id
    ? {...row, attachedColorIds:[...new Set([...(row.attachedColorIds || []), ...ids])]} : row)};
  });
  setOpen(false);
 }
 const check = (id,name,values,setter,swatch) => e.jsxs('label',{style:{display:'flex',gap:6,alignItems:'center'},children:[
  e.jsx('input',{type:'checkbox',checked:values.includes(id),onChange:()=>toggle(setter,id)}),
  swatch && e.jsx('i',{style:{backgroundColor:swatch,width:16,height:16,border:'1px solid #bbb',borderRadius:3}}),name]},id);
 return e.jsxs('div',{children:[
  e.jsx('button',{type:'button',className:'pbActionButton compact secondary',onClick:()=>{setColors(choices.map(c=>c.id));setTargets([]);setOpen(!open)},children:'کپی رنگ‌ها به جلدهای دیگر'}),
  open && e.jsxs('section',{dir:'rtl',style:{padding:8,background:'white'},children:[
   e.jsxs('label',{children:['مدل جلد مبدأ',e.jsx('select',{value:source?.id||'',onChange:event=>{const row=sources.find(item=>item.id===event.target.value);setSourceId(row?.id||'');setColors(row?.attachedColorIds||[]);setTargets([])},children:sources.map(row=>e.jsx('option',{value:row.id,children:[materials.get(row.materialId),names.get(row.typeId).name].filter(Boolean).join(' · ')},row.id))})]}),
   !choices.length&&e.jsx('p',{children:'برای مدل مبدأ رنگی تعریف نشده است.'}),
   !models.length&&e.jsx('p',{children:'برای کپی، یک مدل مقصد هم تعریف کنید.'}),
   e.jsx('b',{children:'رنگ‌های انتخابی'}),...choices.map(c=>check(c.id,label(c),colors,setColors,c.colorValue)),
   e.jsx('b',{children:'مدل‌های مقصد'}),...models.map(row=>check(row.id,[materials.get(row.materialId),names.get(row.typeId).name].filter(Boolean).join(' · '),targets,setTargets)),
   e.jsx('button',{type:'button',disabled:!colors.length||!targets.length,onClick:copy,children:'افزودن رنگ‌ها'}),
   e.jsx('button',{type:'button',onClick:()=>setOpen(false),children:'انصراف'})]})]});
}

function patch(source){
 if(source.includes('function CoverColorCopy('))return source;
 const anchor='ge&&e.jsx("button",{type:"button",className:"pbActionButton compact secondary albumCoverInlineAddColorV407"';
 if(source.split(anchor).length!==2)throw Error('cover_color_toolbar_missing');
 return source.replace(anchor,'e.jsx(CoverColorCopy,{catalog:s,materialId:ge?.id,setCatalog:r,label:Xn,isPlaceholder:ki}),'+anchor)+'\n'+CoverColorCopy.toString()+'\n';
}
module.exports={patch,CoverColorCopy};
