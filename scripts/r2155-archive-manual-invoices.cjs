'use strict';
function once(s,a,b,label){const n=s.split(a).length-1;if(n!==1)throw Error('[R2155] '+label+' count '+n);return s.replace(a,()=>b)}
function pb2155IsManual(row){return row?.manual_invoice===true||row?.order_source==="manual_invoice"}
function pb2155DayCounts(rows){
 const invoices=new Set(),orders=new Set();
 for(const row of Array.isArray(rows)?rows:[]){if(row.invoice_id)invoices.add(String(row.invoice_id));if(row.order_id&&!pb2155IsManual(row))orders.add(String(row.order_id));}
 return {invoices:invoices.size,orders:orders.size};
}
// R2157: one unique invoice row per counted invoice; no-invoice orders retain a separate archive path.
function pb2157SplitDayRows(rows){
 const invoices=[],noInvoice=[],seenInvoices=new Set(),seenOrders=new Set();
 for(const row of Array.isArray(rows)?rows:[]){
  if(!row)continue;
  if(row.invoice_id){const id=String(row.invoice_id);if(!seenInvoices.has(id)){seenInvoices.add(id);invoices.push(row)}}
  else if(row.order_id){const id=String(row.order_id);if(!seenOrders.has(id)){seenOrders.add(id);noInvoice.push(row)}}
 }
 return {invoices,noInvoice};
}
function pb2155DayLabel(rows,format=V){
 return format(pb2157SplitDayRows(rows).invoices.length)+" فاکتور";
}
function pb2157RenderDay(role,rows,render,day,jsx=e,format=V,emptyComponent=zn){
 const list=items=>jsx.jsx("div",{className:"archiveInvoiceList",children:items.map(render)});
 if(role!=="lab")return rows.length?list(rows):jsx.jsx(emptyComponent,{text:"در این روز سفارش تحویل‌شده‌ای وجود ندارد."});
 const {invoices,noInvoice}=pb2157SplitDayRows(rows);
 const main=invoices.length?list(invoices):jsx.jsx(emptyComponent,{text:"در این روز فاکتوری صادر نشده است."});
 if(!noInvoice.length)return main;
 return jsx.jsxs(jsx.Fragment,{children:[main,jsx.jsxs("details",{className:"pb2157NoInvoiceArchive",children:[
  jsx.jsx("summary",{children:"سفارش‌های بدون فاکتور ("+format(noInvoice.length)+")"}),
  list(noInvoice)
 ]},day||"no-invoice")]});
}
function patchServer(s){
 if(s.includes('/* PB2155 manual invoices in lab archive */'))return s;
 const a=s.indexOf('async function archiveOrdersForLab('),b=s.indexOf('async function financeDocumentsForCustomer(',a);
 if(a<0||b<=a)throw Error('[R2155] archive query boundary');
 let q=s.slice(a,b);
 q=once(q,"o.mode,o.status raw_order_status","o.mode,o.source order_source,o.status raw_order_status","source projection");
 q=once(q,"AND o.status<>'cancelled'","AND (o.status<>'cancelled' OR ($"+"{customerId ? 'FALSE' : 'TRUE'} AND i.id IS NOT NULL))","preserve lab issued invoice even if order cancelled");
 q=once(q,"AND COALESCE(o.source,'')<>'manual_invoice'","AND (COALESCE(o.source,'')<>'manual_invoice' OR ($"+"{customerId ? 'FALSE' : 'TRUE'} AND i.id IS NOT NULL))","include manual invoices for lab only");
 q=once(q,"archive_id: "+String.fromCharCode(96)+"order:$"+"{row.order_id}"+String.fromCharCode(96)+",","archive_id: "+String.fromCharCode(96)+"order:$"+"{row.order_id}"+String.fromCharCode(96)+",\n        manual_invoice: row.order_source === 'manual_invoice',","manual invoice flag");
 return s.slice(0,a)+q+s.slice(b)+'\n/* PB2155 manual invoices in lab archive */\n';
}
function patchUi(s){
 if(s.includes('/* PB2155 manual invoice archive UI */'))return s;
 const a=s.indexOf('function hb('),b=s.indexOf('function ',a+15);if(a<0||b<=a)throw Error('[R2155] archive component');
 let p=s.slice(a,b);
 p=once(p,'["سفارش #",V(K.order_number)," · ",','[t==="lab"&&pb2155IsManual(K)?"فاکتور دستی #":"سفارش #",t==="lab"&&pb2155IsManual(K)?V(K.invoice_number):V(K.order_number)," · ",','manual invoice row title');
 p=once(p,'K.mode==="album"?" · آلبوم":" · چاپ"','t==="lab"&&pb2155IsManual(K)?" · بدون فایل عکس":K.mode==="album"?" · آلبوم":" · چاپ"','manual invoice row label');
 p=once(p,'t==="lab"&&e.jsx("button",{disabled:p===K.order_id,onClick:()=>$(K),children:p===K.order_id?"…":"فایل‌ها / چاپ مجدد"})','t==="lab"&&!pb2155IsManual(K)&&K.raw_order_status!=="cancelled"&&e.jsx("button",{disabled:p===K.order_id,onClick:()=>$(K),children:p===K.order_id?"…":"فایل‌ها / چاپ مجدد"})','no file actions on manual or cancelled invoice');
 p=once(p,'V(Z)," سفارش"','t==="lab"?pb2155DayLabel(B.get(be)||[]):V(Z)+" سفارش"','calendar invoice count');
 p=once(p,'ae.length?'+String.fromCharCode(96)+'$'+'{V(ae.length)} سفارش'+String.fromCharCode(96)+':""','t==="lab"?(w?pb2155DayLabel(ae):""):ae.length?'+String.fromCharCode(96)+'$'+'{V(ae.length)} سفارش'+String.fromCharCode(96)+':""','selected day invoice count');
 p=once(p,'onClick:()=>{F(be);if(t==="lab")window.dispatchEvent(new CustomEvent("pb1967-lab-archive-day",{detail:{day:be,role:t}}))},children:[e.jsx("b",{children:V(fe.day)})','onClick:()=>F(be),children:[e.jsx("b",{children:V(fe.day)})','R2156 calendar selects date without popup');
 p=once(p,'ae.length?e.jsx("div",{className:"archiveInvoiceList",children:ae.map(K=>','pb2157RenderDay(t,ae,K=>','R2157 shared invoice list renderer');
 p=once(p,'},K.archive_id||K.order_id))}):e.jsx(zn,{text:"در این روز سفارش تحویل‌شده‌ای وجود ندارد."})','},K.archive_id||K.order_id),w)','R2157 preserve separate no-invoice access');
 s=s.slice(0,a)+p+s.slice(b);
 s=once(s,"+' سفارش در کل آرشیو'","+' مورد در کل آرشیو'",'total archive entries wording');
 s=once(s,"+' سفارش بدون تاریخ معتبر'","+' مورد بدون تاریخ معتبر'",'undated archive entries wording');
 return s+'\n'+[pb2155IsManual,pb2155DayCounts,pb2157SplitDayRows,pb2155DayLabel,pb2157RenderDay].map(f=>f.toString()).join('\n')+'\n/* PB2155 manual invoice archive UI */\n';
}
function patchLegacyDayModal(s){
 const delegated="document.addEventListener('click',pb1968ArchiveDayClick,true);";
 const custom="window.addEventListener('pb1967-lab-archive-day',e=>{if(e.detail?.role==='lab')void show(String(e.detail.day||''));});";
 if(s.includes('/* PB2156 inline archive day only */'))return s;
 s=once(s,delegated,'/* PB2156 inline archive day only */','legacy capture click disabled');
 return once(s,custom,'','legacy event popup disabled');
}
module.exports={patchServer,patchUi,pb2155DayCounts,pb2155DayLabel,patchLegacyDayModal,pb2157SplitDayRows,pb2157RenderDay};
