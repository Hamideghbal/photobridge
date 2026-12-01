function ArchiveFileThumb({file,open}) {
 const ref=x.useRef(null),[src,setSrc]=x.useState('');
 x.useEffect(()=>{
  let closed=false,url='',observer;
  async function load(){try{url=await pb1183PreviewFile(file.id);if(!closed)setSrc(url);else if(url?.startsWith('blob:'))URL.revokeObjectURL(url)}catch{}}
  if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void load()}},{rootMargin:'100px'});observer.observe(ref.current)}else void load();
  return ()=>{closed=true;observer?.disconnect();if(url?.startsWith('blob:'))URL.revokeObjectURL(url)};
 },[file.id]);
 return e.jsx('button',{ref,type:'button',onClick:open,'aria-label':'مشاهده '+file.original_name,style:{width:64,height:54,padding:2},children:src?e.jsx('img',{src,alt:file.original_name,style:{width:'100%',height:'100%',objectFit:'contain'}}):'مشاهده'});
}
export function archiveRows(s){
 const key='className:"archiveFileRow",children:[e.jsxs("div",{children:[e.jsx("b",{children:K.original_name})';
 if(!s.includes(key))throw Error('archive row missing');
 return s.replace(key,key.replace('children:[e.jsxs','children:[t==="lab"&&e.jsx(ArchiveFileThumb,{file:K,open:()=>re(m,K)}),e.jsxs'))+'\n'+ArchiveFileThumb.toString()+'\n';
}
export function intakeSms(s){
 const key='controls.append(smsChoice);';
 if(!s.includes(key))throw Error('intake SMS control missing');
 return s.replace(key,'if(c.registrationPending)controls.append(smsChoice);else model.sendInvoiceSms=false;');
}