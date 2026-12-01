'use strict';
function once(s,a,b,label){if(s.split(a).length!==2)throw Error('[R2153] '+label+' anchor count '+(s.split(a).length-1));return s.replace(a,()=>b)}
function patchServer(s){
 if(s.includes('/* PB2153 complete laboratory archive */'))return s;
 const a=s.indexOf('async function archiveOrdersForLab('),b=s.indexOf('async function financeDocumentsForCustomer(',a);
 if(a<0||b<=a)throw Error('[R2153] archive query boundary');
 let q=s.slice(a,b);
 // Retain the existing response contract and customer scope. The lab calendar
 // requires the complete set, not a silently truncated recent-history window.
 q=once(q,'ORDER BY completed_at DESC,o.updated_at DESC\n    LIMIT 1000','ORDER BY completed_at DESC,o.updated_at DESC,o.id DESC\n    ${customerId ? "LIMIT 1000" : ""} /* PB2153 complete laboratory archive */','archive history cap');
 return s.slice(0,a)+q+s.slice(b);
}
function inlinePicker(source){
 const end=source.indexOf('function pb2091ArchiveResult(');if(end<0)throw Error('[R2153] picker source');
 let p=source.slice(0,end);
 p=once(p,"function pb2091ChooseArchivePhotos(detail,invoiceRequired){\n return new Promise(resolve=>{\n  const dialog=document.createElement('dialog');dialog.className='pb2091ArchivePicker';dialog.dir='rtl';","function pb2153MountArchivePhotos(detail,host,submit){\n  const dialog=host;dialog.className='pb2091ArchivePicker pb2153InlineArchive';dialog.dir='rtl';",'inline host');
 p=once(p,"let closed=false,observer=null,loading=Promise.resolve(),rootTask=null,catalog=null;","let closed=false,observer=null,loading=Promise.resolve(),rootTask=null,catalog=null,busy=false;",'submit state');
 p=once(p,"const finish=value=>{if(closed)return;closed=true;observer?.disconnect();for(const url of urls)URL.revokeObjectURL(url);urls.clear();dialog.close();dialog.remove();resolve(value)};","const finish=()=>{if(closed)return;closed=true;observer?.disconnect();for(const url of urls)URL.revokeObjectURL(url);urls.clear();dialog.replaceChildren()};",'cleanup');
 p=once(p,"head.append(heading,button('×','pb2091Close',()=>finish(null)));","head.append(heading);",'no secondary dialog close');
 p=once(p,"+(invoiceRequired?' · با فاکتور جدید':' · بدون فاکتور')","",'billing choice moved to bottom');
 p=once(p,"confirm=button('ثبت چاپ مجدد','primary',()=>{","run=async invoiceRequired=>{",'submit function');
 p=once(p,"if(!selected.size||!catalog)return;","if(closed||busy||!selected.size||!catalog)return;",'double submission guard');
 p=once(p,"   finish(rows);\n  });","   busy=true;sync();try{await submit(invoiceRequired,rows)}finally{busy=false;if(!closed)sync()}\n  };\n  const confirm=button('چاپ مجدد','secondary',()=>run(false)),invoice=button('چاپ مجدد + فاکتور','primary',()=>run(true));",'both inline actions');
 p=once(p,"confirm.disabled=!catalog||!selected.size","confirm.disabled=invoice.disabled=busy||!catalog||!selected.size;grid.inert=busy;tools.inert=busy",'shared button guard');
 p=once(p,"foot.append(button('انصراف','',()=>finish(null)),confirm);","foot.append(confirm,invoice);",'bottom actions');
 p=once(p,"dialog.append(head,tools,status,grid,foot);dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null)});\n  document.body.append(dialog);dialog.showModal();sync();","dialog.replaceChildren(head,tools,status,grid,foot);sync();",'no popup');
 p=once(p,"{root:grid,rootMargin:'90px'}","{root:null,rootMargin:'90px'}",'lazy preview viewport');
 p=once(p,"else if(index<12)schedule(file,img,fallback);","else schedule(file,img,fallback);",'fallback previews all files');
 p=once(p,"fields.append(field('سایز چاپ',size),field('نوع کاغذ',type),field('تعداد',copies),field('شاسی',chassis),field('قاب',frame),field('رنگ قاب',color));","fields.append(field('سایز',size),field('کاغذ',type),field('تعداد',copies),field('شاسی',chassis),field('قاب',frame),field('رنگ قاب',color));fields.hidden=true;",'compact controls only on selection');
 p=once(p,"check.checked=value;card.classList.toggle('selected',value);","check.checked=value;fields.hidden=!value;card.classList.toggle('selected',value);",'selection controls');
 p=once(p,"اتصال را بررسی و دوباره پنجره را باز کنید.","اتصال را بررسی و دوباره جزئیات سفارش را باز کنید.",'catalog failure wording');
 p=once(p," });\n}\n"," return finish;\n}\n",'inline teardown');
 return p;
}
function PB2153InlineArchive({detail,submit}){
 const host=x.useRef(null),callback=x.useRef(submit);callback.current=submit;
 x.useEffect(()=>{if(!host.current)return;return pb2153MountArchivePhotos(detail,host.current,(invoice,selection)=>callback.current(invoice,selection))},[detail]);
 return e.jsx('section',{ref:host,className:'pb2153InlineArchive','aria-label':'انتخاب عکس‌های چاپ مجدد'});
}
function pb2153UniqueOrders(rows){const seen=new Set();return (Array.isArray(rows)?rows:[]).filter(row=>{const id=String(row?.order_id||'');if(!id||seen.has(id))return false;seen.add(id);return true});}
function patchUi(s,helper){
 if(s.includes('/* PB2153 inline archive reprint */'))return s;
 const a=s.indexOf('function hb('),b=s.indexOf('function ',a+15);if(a<0||b<=a)throw Error('[R2153] archive component');
 let p=s.slice(a,b);
 p=once(p,'Me(M).then(K=>s(Array.isArray(K.orders)?K.orders:[]))','Me(M).then(K=>s(t==="lab"?pb2153UniqueOrders(K.orders):Array.isArray(K.orders)?K.orders:[]))','one row per lab order');
 p=once(p,'ie=async K=>{','ie=async(K,inlineSelection)=>{','reprint handler');
 p=once(p,'const selection=await pb2091ChooseArchivePhotos(m,K);','const selection=inlineSelection;if(!Array.isArray(selection)||!selection.length)return;','direct selected files');
 p=once(p,'e.jsxs("div",{className:"archiveRecoveryActions",children:[','m.order.mode==="album"&&e.jsxs("div",{className:"archiveRecoveryActions",children:[','hide print action above photos');
 p=once(p,'e.jsx("div",{className:"archiveFileList",children:','m.order.mode!=="album"?e.jsx(PB2153InlineArchive,{detail:m,submit:ie,key:m.order.id}):e.jsx("div",{className:"archiveFileList",children:','inline photo grid');
 return s.slice(0,a)+p+s.slice(b)+'\n'+inlinePicker(helper)+'\n'+PB2153InlineArchive.toString()+'\n'+pb2153UniqueOrders.toString()+'\n/* PB2153 inline archive reprint */\n';
}
module.exports={patchServer,patchUi,inlinePicker,pb2153UniqueOrders};
