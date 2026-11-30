'use strict';

function CoverColorCopy({catalog, source, setCatalog, label, isPlaceholder}) {
 const [open, setOpen] = x.useState(false);
 const [colors, setColors] = x.useState([]);
 const [targets, setTargets] = x.useState([]);
 const variants = catalog.variants || [];
 const names = new Map(catalog.types.map(type => [type.id, type]));
 const materials = new Map(catalog.materials.map(material => [material.id, material.name]));
 const choices = catalog.colors.filter(color => source.attachedColorIds?.includes(color.id));
 const models = variants.filter(row => row.id !== source.id && names.has(row.typeId) && !isPlaceholder(names.get(row.typeId)));
 const toggle = (setter,id) => setter(old => old.includes(id) ? old.filter(value => value !== id) : [...old,id]);
 function copy() {
  setCatalog(current => {
   const origin = current.variants.find(row => row.id === source.id);
   const ids = colors.filter(id => origin?.attachedColorIds?.includes(id) && current.colors.some(color => color.id === id));
   return {...current, variants:current.variants.map(row => targets.includes(row.id) && row.id !== source.id
    ? {...row, attachedColorIds:[...new Set([...(row.attachedColorIds || []), ...ids])]} : row)};
  });
  setOpen(false);
 }
 const check = (id,name,values,setter,swatch) => e.jsxs('label',{style:{display:'flex',gap:6,alignItems:'center'},children:[
  e.jsx('input',{type:'checkbox',checked:values.includes(id),onChange:()=>toggle(setter,id)}),
  swatch && e.jsx('i',{style:{backgroundColor:swatch,width:16,height:16,border:'1px solid #bbb',borderRadius:3}}),name]},id);
 return e.jsxs('div',{children:[
  e.jsx('button',{type:'button',className:'pbActionButton compact secondary',disabled:!choices.length||!models.length,onClick:()=>{setColors(choices.map(c=>c.id));setTargets([]);setOpen(!open)},children:'کپی رنگ‌های این مدل'}),
  open && e.jsxs('section',{dir:'rtl',style:{padding:8,background:'white'},children:[
   e.jsx('b',{children:'رنگ‌های انتخابی'}),...choices.map(c=>check(c.id,label(c),colors,setColors,c.colorValue)),
   e.jsx('b',{children:'مدل‌های مقصد'}),...models.map(row=>check(row.id,[materials.get(row.materialId),names.get(row.typeId).name].filter(Boolean).join(' · '),targets,setTargets)),
   e.jsx('button',{type:'button',disabled:!colors.length||!targets.length,onClick:copy,children:'افزودن رنگ‌ها'}),
   e.jsx('button',{type:'button',onClick:()=>setOpen(false),children:'انصراف'})]})]});
}

function patch(source){
 if(source.includes('function CoverColorCopy('))return source;
 const anchor='e.jsxs("label",{className:"albumCoverModelLibraryName"';
 const start=source.indexOf('className:"albumCoverInlineModelsV407"');
 const index=source.indexOf(anchor,start);
 if(start<0||index<start||index-start>18000)throw Error('cover_color_card_missing');
 return source.slice(0,index)+"Ue&&e.jsx(CoverColorCopy,{catalog:s,source:Ue,setCatalog:r,label:Xn,isPlaceholder:ki}),"+source.slice(index)+'\n'+CoverColorCopy.toString()+'\n';
}
module.exports={patch,CoverColorCopy};
