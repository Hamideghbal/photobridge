'use strict';
function once(s,a,b,label){if(s.split(a).length!==2)throw Error('[R2154] '+label+' count '+(s.split(a).length-1));return s.replace(a,()=>b)}
function pb2154ArchiveSnapshot(input,now=new Date()){
 const formatter=new Intl.DateTimeFormat('en-US-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
 const seen=new Set(),orders=[],dayCounts={};let undated=0;
 for(const row of Array.isArray(input)?input:[]){
  const id=String(row?.order_id||'');if(!id||seen.has(id))continue;seen.add(id);
  const date=new Date(row.invoice_issued_at||row.completed_at||row.issued_at||'');
  let day=null;if(Number.isFinite(date.getTime())){const parts=Object.fromEntries(formatter.formatToParts(date).map(p=>[p.type,p.value]));day=[parts.year,parts.month.padStart(2,'0'),parts.day.padStart(2,'0')].join('-');dayCounts[day]=(dayCounts[day]||0)+1;}else undated++;
  orders.push({...row,archive_day:day});
 }
 return {orders,archiveSnapshot:{version:2154,source:'server',timeZone:'Asia/Tehran',basis:'invoice_issued_at_or_completed_at',at:now.toISOString(),total:orders.length,undated,dayCounts}};
}
function pb2154ArchiveDay(row){
 if(/^\d{4}-\d{2}-\d{2}$/.test(row?.archive_day||''))return row.archive_day;
 const date=row?.invoice_issued_at||row?.completed_at||row?.issued_at;
 if(!date)return null;try{return Wi(date)}catch{return null}
}
function pb2154ArchiveMeta(data,rows){
 const m=data?.archiveSnapshot;
 const counts={};let undated=0;for(const row of rows){const day=pb2154ArchiveDay(row);if(day)counts[day]=(counts[day]||0)+1;else undated++}
 const valid=m?.version===2154&&m.source==='server'&&m.timeZone==='Asia/Tehran'&&m.total===rows.length&&m.undated===undated&&Number.isFinite(Date.parse(m.at))&&Object.keys(counts).length===Object.keys(m.dayCounts||{}).length&&Object.entries(counts).every(([day,count])=>m.dayCounts?.[day]===count);
 return {state:data?.pb2154Offline?'offline':valid?'live':'unverified',at:valid?m.at:null,total:rows.length,undated,counts};
}
function PB2154ArchiveStatus({meta,busy,refresh}){
 const stamp=meta?.at?new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',dateStyle:'short',timeStyle:'short'}).format(new Date(meta.at)):'';
 const status=busy?'در حال بازخوانی آرشیو…':meta?.state==='live'?'آرشیو تأییدشده سرور':meta?.state==='offline'?'اطلاعات ذخیره‌شده آفلاین؛ تعداد فعلی سرور تأیید نشده است.':meta?.state==='error'?'ارتباط با سرور برقرار نشد؛ آخرین فهرست موجود نمایش داده می‌شود.':'تعداد آرشیو هنوز از سرور تأیید نشده است.';
 return e.jsxs('div',{className:'pb2154ArchiveStatus',role:'status',children:[e.jsxs('span',{children:[status,meta?.total!=null?' · '+V(meta.total)+' سفارش در کل آرشیو':'',stamp?' · آخرین پاسخ سرور: '+stamp:'',meta?.undated?' · '+V(meta.undated)+' سفارش بدون تاریخ معتبر':'']}),e.jsx('button',{type:'button',disabled:busy,onClick:refresh,children:'بازخوانی آرشیو'})]});
}
function patchServer(s){
 if(s.includes('/* PB2154 authoritative archive snapshot */'))return s;
 const anchor='return sendJson(res, 200, { orders: await archiveOrdersForLab(c, labId) });';
 s=once(s,anchor,'return sendJson(res, 200, pb2154ArchiveSnapshot(await archiveOrdersForLab(c, labId)));','lab archive response');
 return s+'\n'+pb2154ArchiveSnapshot.toString()+'\n/* PB2154 authoritative archive snapshot */\n';
}
function patchUi(s){
 if(s.includes('/* PB2154 authoritative archive UI */'))return s;
 const raw=s.includes('async function pb1567RawMe(')?'async function pb1567RawMe(':'async function Me(';
 const i=s.indexOf(raw),j=s.indexOf('const V=',i);if(i<0||j<=i)throw Error('[R2154] request helper boundary');
 let req=s.slice(i,j);
 req=once(req,'return p}','if(t==="/api/lab/archive"&&p&&typeof p==="object"){p.pb2154Offline=g.headers.get("X-PhotoBridge-Offline")==="1";}return p}','preserve native offline provenance');
 s=s.slice(0,i)+req+s.slice(j);
 const a=s.indexOf('function hb('),b=s.indexOf('function ',a+15);if(a<0||b<=a)throw Error('[R2154] archive component');
 let p=s.slice(a,b);
 const route='M=t==="lab"?"/api/lab/archive":"/api/customer/archive";';
 const hook='const [pb2154Meta,pb2154SetMeta]=x.useState(null),[pb2154Busy,pb2154SetBusy]=x.useState(false),pb2154Reload=x.useRef(null);x.useEffect(()=>{if(t!=="lab")return;let stopped=false,flight=false,loaded=false;const controller=new AbortController();const load=async()=>{if(stopped||flight)return;flight=true;pb2154SetBusy(true);try{const data=await Me(M,{signal:controller.signal});if(stopped)return;if(!Array.isArray(data?.orders))throw Error("archive_response_invalid");const rows=pb2153UniqueOrders(data.orders),meta=pb2154ArchiveMeta(data,rows);s(rows);pb2154SetMeta(meta);c(false);if(!loaded){const dates=rows.map(pb2154ArchiveDay).filter(Boolean).sort();if(dates.length){const day=dates[dates.length-1],parts=day.split("-").map(Number);C({year:parts[0],month:parts[1]});F(day);}loaded=true;}}catch(error){if(!stopped){if(error?.status===401||error?.status===403){s([]);loaded=false;pb2154SetMeta(null);}else pb2154SetMeta(previous=>({...previous,state:"error"}));if(!loaded)c(true);}}finally{flight=false;if(!stopped){o(false);pb2154SetBusy(false);}}};pb2154Reload.current=load;void load();const tick=setInterval(()=>{if(document.visibilityState!=="hidden")void load()},60000);const online=()=>void load();window.addEventListener("online",online);return()=>{stopped=true;controller.abort();clearInterval(tick);window.removeEventListener("online",online);pb2154Reload.current=null;};},[M,t]);';
 p=once(p,route,route+hook,'lab archive live loading');
 p=once(p,'x.useEffect(()=>{o(!0),c(!1),Me(M)','x.useEffect(()=>{if(t==="lab")return;o(!0),c(!1),Me(M)','preserve customer archive loader');
 p=once(p,'const Z=Wi(be);','const Z=t==="lab"?pb2154ArchiveDay(fe):Wi(be);if(!Z)continue;','server day key');
 p=once(p,'e.jsxs("div",{className:"archiveLayout",children:[','t==="lab"&&e.jsx(PB2154ArchiveStatus,{meta:pb2154Meta,busy:pb2154Busy,refresh:()=>pb2154Reload.current?.()}),e.jsxs("div",{className:"archiveLayout",children:[','archive status and refresh');
 return s.slice(0,a)+p+s.slice(b)+'\n'+[pb2154ArchiveDay,pb2154ArchiveMeta,PB2154ArchiveStatus].map(f=>f.toString()).join('\n')+'\n/* PB2154 authoritative archive UI */\n';
}
module.exports={patchServer,patchUi,pb2154ArchiveSnapshot,pb2154ArchiveMeta};
