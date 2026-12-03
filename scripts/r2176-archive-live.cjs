'use strict';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2176 anchor '+a);return s.replace(a,()=>b)}
function pb2176ArchiveInvoiceKeys(rows){
 return (Array.isArray(rows)?rows:[]).filter(row=>row?.invoice_id).map(row=>JSON.stringify([String(row.invoice_id),String(row.order_id||''),row.archive_day||null,String(row.invoice_number??''),String(row.invoice_total??'')])).sort();
}
function pb2176ArchiveLive(snapshot,view){
 return {...snapshot,archiveSnapshot:{...snapshot.archiveSnapshot,liveSchema:2176,...(view?{view}:{}),invoiceKeys:pb2176ArchiveInvoiceKeys(snapshot.orders)}};
}
function pb2176VerifyArchive(data,requestedAt=Date.now(),{useServerClock=false}={}){
 const m=data?.archiveSnapshot;
 if(data?.pb2154Offline||m?.source!=='server'||m?.version!==2154||m?.liveSchema!==2176||!Array.isArray(data?.orders)||!Array.isArray(m?.invoiceKeys))return false;
 // Keep legacy timestamp checks for older snapshots. The calendar read
 // uses a no-store response and explicit offline provenance.
 const stamp=Date.parse(m.at);
 if(!Number.isFinite(stamp)||!useServerClock&&(stamp<requestedAt-120000||stamp>Date.now()+120000))return false;
 const keys=pb2176ArchiveInvoiceKeys(data.orders);
 return m.total===data.orders.length&&keys.length===m.invoiceKeys.length&&keys.every((key,i)=>key===m.invoiceKeys[i])&&new Set(keys).size===keys.length;
}
async function pb2179ArchiveRequest(request,path,signal,timeout=15000){
 const timer=new AbortController();
 const cancel=()=>timer.abort();
 if(signal?.aborted)cancel();
 signal?.addEventListener('abort',cancel,{once:true});
 const deadline=setTimeout(cancel,timeout);
 try{return await request(path,{signal:timer.signal,cache:'no-store'});}
 finally{clearTimeout(deadline);signal?.removeEventListener('abort',cancel);}
}
function pb2179ArchiveVerified(data,compact,metadata=pb2154ArchiveMeta){
 const rows=data?.orders,m=data?.archiveSnapshot;
 if(!Array.isArray(rows)||m?.source!=='server'||data.pb2154Offline||metadata(data,rows).state!=='live')return false;
 if(new Set(rows.map(row=>row?.order_id)).size!==rows.length||rows.some(row=>!row?.order_id))return false;
 if(!compact)return true;
 return m.view==='calendar'&&pb2176VerifyArchive(data,Date.parse(m.at),{useServerClock:true});
}
async function pb2179LoadArchive(signal,allowFallback,request=Me,verify=pb2179ArchiveVerified){
 const read=(path,timeout)=>pb2179ArchiveRequest(request,path,signal,timeout);
 let failed,cached;
 try{
  const fresh=await read('/api/lab/archive-snapshot?view=calendar');
  if(verify(fresh,true))return fresh;
  if(allowFallback&&fresh?.pb2154Offline&&verify({...fresh,pb2154Offline:false},true))cached=fresh;
  failed=Error('archive_calendar_unverified');
 }catch(error){failed=error;}
 if(signal?.aborted||[401,403].includes(failed?.status))throw failed;
 // A live fallback can recover a failed refresh. An offline fallback is
 // accepted only when there is no prior list to preserve on this screen.
 try{
  const previous=await read('/api/lab/archive',30000);
  if(verify(previous,false))return previous;
  if(allowFallback&&!cached&&Array.isArray(previous?.orders))return {...previous,pb2154Offline:true};
 }catch(error){
  if(signal?.aborted||[401,403].includes(error?.status)||!cached)throw error;
 }
 if(cached)return cached;
 throw failed;
}
function patchArchiveInvoiceScope(source){
 const start=source.indexOf('async function archiveOrdersForLab(');
 const end=source.indexOf('async function financeDocumentsForCustomer(',start);
 if(start<0||end<=start)throw Error('R2178 archive query missing');
 let query=source.slice(start,end);
 const filterStart=query.indexOf('        (i.id IS NOT NULL AND (o.printed_at');
 const filterEnd=query.indexOf('\n      )\n    ORDER BY completed_at',filterStart);
 if(filterStart<0||filterEnd<=filterStart)throw Error('R2178 operational archive predicate missing');
 const operational=query.slice(filterStart,filterEnd);
 // Financial visibility uses the invoice issuance date. Retain the original
 // workflow predicate for reprint actions and for the photographer archive.
 query=once(query,operational,'        $'+'{customerId ? "FALSE" : "i.id IS NOT NULL"} OR visibility.operational');
 query=once(query,'    LEFT JOIN invoices i ON i.order_id=o.id',
  '    LEFT JOIN invoices i ON i.order_id=o.id\n    CROSS JOIN LATERAL (SELECT (\n'+operational+'\n    ) AS operational) visibility');
 query=once(query,'i.pdf_ready invoice_pdf_ready,',
  'i.pdf_ready invoice_pdf_ready,\n    (i.id IS NOT NULL AND NOT visibility.operational) archive_invoice_only,');
 return source.slice(0,start)+query+source.slice(end);
}
function patchServer(s){
 if(s.includes('/* PB2176 live archive snapshot */'))return s;
 s=patchArchiveInvoiceScope(s);
 s=once(s,"if (req.method === 'GET' && url.pathname === '/api/lab/archive') {","if (req.method === 'GET' && (url.pathname === '/api/lab/archive' || url.pathname === '/api/lab/archive-snapshot')) {");
 s=once(s,'return sendJson(res, 200, pb2154ArchiveSnapshot(await archiveOrdersForLab(c, labId)));',
 'const snapshot = pb2154ArchiveSnapshot(await archiveOrdersForLab(c, labId));\n                if (url.pathname === \'/api/lab/archive-snapshot\') {\n                    res.setHeader(\'Cache-Control\', \'no-store\');\n                    return sendJson(res, 200, pb2176ArchiveLive(snapshot));\n                }\n                return sendJson(res, 200, snapshot);');
 s=once(s,'async function archiveOrdersForLab(c, labId, customerId) {','async function archiveOrdersForLab(c, labId, customerId, { compact = false } = {}) {');
 s=once(s,'    i.items,i.subtotal,i.discount,i.account_balance_at_issue,',
  '    $'+'{compact ? "" : "i.items,"}i.subtotal,i.discount,i.account_balance_at_issue,');
 s=once(s,'const snapshot = pb2154ArchiveSnapshot(await archiveOrdersForLab(c, labId));',
  "const compact = url.pathname === '/api/lab/archive-snapshot' && url.searchParams.get('view') === 'calendar';\n                const snapshot = pb2154ArchiveSnapshot(await archiveOrdersForLab(c, labId, undefined, { compact }));");
 s=once(s,'pb2176ArchiveLive(snapshot));','pb2176ArchiveLive(snapshot, compact ? "calendar" : null));');
 return s+'\n'+[pb2176ArchiveInvoiceKeys,pb2176ArchiveLive].map(f=>f.toString()).join('\n')+'\n/* PB2176 live archive snapshot */\n';
}
function patchUi(s){
 if(s.includes('/* PB2176 live archive UI */'))return s;
 s=once(s,'const data=await Me(M,{signal:controller.signal});','const data=await pb2179LoadArchive(controller.signal,!loaded);');
 s=once(s,'if(t==="/api/lab/archive"&&p&&typeof p==="object")','if((t==="/api/lab/archive"||t==="/api/lab/archive-snapshot"||t.startsWith("/api/lab/archive-snapshot?"))&&p&&typeof p==="object")');
 s=once(s,'window.addEventListener("online",online);return()=>','const pb2179Visibility=()=>{if(document.visibilityState!=="hidden")online()};window.addEventListener("online",online);window.addEventListener("focus",online);document.addEventListener("visibilitychange",pb2179Visibility);return()=>');
 s=once(s,'window.removeEventListener("online",online);pb2154Reload.current=null;','window.removeEventListener("online",online);window.removeEventListener("focus",online);document.removeEventListener("visibilitychange",pb2179Visibility);pb2154Reload.current=null;');
 s=once(s,'!pb2155IsManual(K)&&K.raw_order_status!=="cancelled"','!pb2155IsManual(K)&&K.raw_order_status!=="cancelled"&&!K.archive_invoice_only');
 s=once(s,'K.mode==="album"?" · آلبوم":" · چاپ"','K.archive_invoice_only?" · سفارش در جریان":K.mode==="album"?" · آلبوم":" · چاپ"');
 s=once(s,"'آرشیو تأییدشده سرور'","'آرشیو زنده تأییدشده سرور'");
 s=once(s,"'اطلاعات ذخیره‌شده آفلاین؛ تعداد فعلی سرور تأیید نشده است.'","'نسخه غیرزنده آرشیو؛ ممکن است تعداد با سایت متفاوت باشد. بازخوانی کنید.'");
 return s+'\n'+[pb2176ArchiveInvoiceKeys,pb2176VerifyArchive,pb2179ArchiveRequest,pb2179ArchiveVerified,pb2179LoadArchive].map(f=>f.toString()).join('\n')+'\n/* PB2176 live archive UI */\n';
}
module.exports={patchArchiveInvoiceScope,patchServer,patchUi,pb2176ArchiveLive,pb2176VerifyArchive,pb2179ArchiveRequest,pb2179ArchiveVerified,pb2179LoadArchive};
