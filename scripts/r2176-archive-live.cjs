'use strict';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2176 anchor '+a);return s.replace(a,()=>b)}
function pb2176ArchiveInvoiceKeys(rows){
 return (Array.isArray(rows)?rows:[]).filter(row=>row?.invoice_id).map(row=>JSON.stringify([String(row.invoice_id),String(row.order_id||''),row.archive_day||null,String(row.invoice_number??''),String(row.invoice_total??'')])).sort();
}
function pb2176ArchiveLive(snapshot){
 return {...snapshot,archiveSnapshot:{...snapshot.archiveSnapshot,liveSchema:2176,invoiceKeys:pb2176ArchiveInvoiceKeys(snapshot.orders)}};
}
function pb2176VerifyArchive(data,requestedAt=Date.now()){
 const m=data?.archiveSnapshot;
 if(data?.pb2154Offline||m?.source!=='server'||m?.version!==2154||m?.liveSchema!==2176||!Array.isArray(data?.orders)||!Array.isArray(m?.invoiceKeys))return false;
 // Reject stale responses even if a legacy host omits the offline header.
 // Allow two minutes for ordinary clock skew.
 const stamp=Date.parse(m.at);
 if(!Number.isFinite(stamp)||stamp<requestedAt-120000||stamp>Date.now()+120000)return false;
 const keys=pb2176ArchiveInvoiceKeys(data.orders);
 return m.total===data.orders.length&&keys.length===m.invoiceKeys.length&&keys.every((key,i)=>key===m.invoiceKeys[i])&&new Set(keys).size===keys.length;
}
async function pb2176LoadArchive(signal,allowFallback,request=Me){
 // Distinct, stable URL: bypass the native legacy archive overlay without
 // creating unbounded per-request disk cache keys. Both clients use it.
 const requestedAt=Date.now();
 try{
  const data=await request('/api/lab/archive-snapshot',{signal,cache:'no-store'});
  if(!pb2176VerifyArchive(data,requestedAt))throw Error('archive_live_response_unverified');
  return data;
 }catch(error){
  if(signal?.aborted||error?.status===401||error?.status===403||!allowFallback)throw error;
  const previous=await request('/api/lab/archive',{signal});
  if(!Array.isArray(previous?.orders))throw error;
  return {...previous,pb2154Offline:true};
 }
}
function patchServer(s){
 if(s.includes('/* PB2176 live archive snapshot */'))return s;
 s=once(s,"if (req.method === 'GET' && url.pathname === '/api/lab/archive') {","if (req.method === 'GET' && (url.pathname === '/api/lab/archive' || url.pathname === '/api/lab/archive-snapshot')) {");
 s=once(s,'return sendJson(res, 200, pb2154ArchiveSnapshot(await archiveOrdersForLab(c, labId)));',
 'const snapshot = pb2154ArchiveSnapshot(await archiveOrdersForLab(c, labId));\n                if (url.pathname === \'/api/lab/archive-snapshot\') {\n                    res.setHeader(\'Cache-Control\', \'no-store\');\n                    return sendJson(res, 200, pb2176ArchiveLive(snapshot));\n                }\n                return sendJson(res, 200, snapshot);');
 return s+'\n'+[pb2176ArchiveInvoiceKeys,pb2176ArchiveLive].map(f=>f.toString()).join('\n')+'\n/* PB2176 live archive snapshot */\n';
}
function patchUi(s){
 if(s.includes('/* PB2176 live archive UI */'))return s;
 s=once(s,'const data=await Me(M,{signal:controller.signal});','const data=await pb2176LoadArchive(controller.signal,!loaded);');
 s=once(s,'if(t==="/api/lab/archive"&&p&&typeof p==="object")','if((t==="/api/lab/archive"||t==="/api/lab/archive-snapshot")&&p&&typeof p==="object")');
 s=once(s,"'آرشیو تأییدشده سرور'","'آرشیو زنده تأییدشده سرور'");
 s=once(s,"'اطلاعات ذخیره‌شده آفلاین؛ تعداد فعلی سرور تأیید نشده است.'","'نسخه غیرزنده آرشیو؛ ممکن است تعداد با سایت متفاوت باشد. بازخوانی کنید.'");
 return s+'\n'+[pb2176ArchiveInvoiceKeys,pb2176VerifyArchive,pb2176LoadArchive].map(f=>f.toString()).join('\n')+'\n/* PB2176 live archive UI */\n';
}
module.exports={patchServer,patchUi,pb2176ArchiveLive,pb2176VerifyArchive,pb2176LoadArchive};
