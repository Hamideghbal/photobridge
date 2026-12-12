import fs from 'node:fs';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2272 anchor '+a.slice(0,120));return s.replace(a,()=>b)};
const read=p=>fs.readFileSync(p,'utf8');
function write(p,s){fs.writeFileSync(p,s);const bytes=Buffer.from(s);for(const [ext,compress] of [['.gz',zlib.gzipSync],['.br',b=>zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}})]])if(fs.existsSync(p+ext))fs.writeFileSync(p+ext,compress(bytes));}
const server='dist/api/server.js';
let s=read(server);
if(!s.includes('const pb2272LabEvents=')){
 s=once(s,'function webPushTargetUrl(kind, event, data) {',read('scripts/r2272-photographer-notifications-server.js.txt')+'\nfunction webPushTargetUrl(kind, event, data) {\n    if(kind===\'customer\'){const target=pb2272Target(event,data);if(target)return target;}');
 s=once(s,"    const copy = customerEventNotificationCopy(event, data); if (!copy) return null;\n    const metadata = { ...(data && typeof data === 'object' ? data : {}), labId: labId || undefined };",
 "    const metadata = await pb2272Metadata(customerId,event,data,labId);\n    let copy = customerEventNotificationCopy(event, metadata); if (!copy) return null;\n    if(pb2272LabEvents.has(event))copy=pb2272Copy(copy,metadata.labName);");
 // Preserve prior role predicates and query structure from the final composed server.
 // Decorate only rows that the existing authenticated list already returned.
 const start=s.indexOf("if (req.method === 'GET' && url.pathname === '/api/customer/notifications') {");
 const end=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/customer/notifications/read')",start);
 if(start<0||end<=start)throw Error('R2272 customer notifications route');
 const part=s.slice(start,end);
 const hits=[...part.matchAll(/\bnotifications\s*:\s*items\.rows\b/g)];
 if(hits.length!==1)throw Error('R2272 customer notification response '+hits.length+' '+part.slice(0,1800));
 const next=part.replace(hits[0][0],'notifications: await pb2272DecorateRows(items.rows)');
 s=s.slice(0,start)+next+s.slice(end);
 // Exact invoice lookup is scoped to the authenticated photographer and selected lab.
 const anchor='        const customerInvoiceDownload = url.pathname.match(';
 const idx=s.indexOf(anchor);if(idx<0)throw Error('R2272 invoice route');
 s=s.slice(0,idx)+read('scripts/r2272-invoice-route.js.txt')+'\n'+s.slice(idx);
 write(server,s);
}
const bundle='dist/web/assets/index-UIRefine-v655-r84.js';
s=read(bundle);
if(!s.includes('/* PB2272 photographer notification exact record */')){
 const root='children:e.jsx(ow,{})}));';
 s=once(s,root,'children:e.jsxs(e.Fragment,{children:[e.jsx(ow,{}),e.jsx(pb2272NotificationDetail,{})]})}));');
 const start=s.indexOf('function Pc({scope:t,version:a=0,mobile:s=!1})'),end=s.indexOf('function rs(',start);
 if(start<0||end<=start)throw Error('R2272 notification center');
 let p=s.slice(start,end);
 p=once(p,'className:"systemNotificationCenter",children:','className:"systemNotificationCenter",dir:"rtl",style:{textAlign:"right"},children:');
 p=once(p,'className:C.read_at?"read":"unread",children:','className:C.read_at?"read":"unread",dir:"rtl",style:{textAlign:"right",cursor:t==="customer"&&C.metadata?.targetUrl?"pointer":void 0},onClick:t==="customer"&&C.metadata?.targetUrl?()=>pb2272OpenNotification(C):void 0,children:');
 // Avoid the earlier invoice overlay using the previously selected lab.
 p=p.replace('onClick:()=>{o(!1);window.dispatchEvent(new CustomEvent("pb1661-invoice-open",{detail:{invoiceId:String(C.metadata.invoiceId)}}))}','onClick:event=>{event.stopPropagation();o(!1);if(C.metadata?.targetUrl)pb2272OpenNotification(C);else window.dispatchEvent(new CustomEvent("pb1661-invoice-open",{detail:{invoiceId:String(C.metadata.invoiceId)}}))}');
 s=s.slice(0,start)+p+s.slice(end)+'\n'+read('scripts/r2272-photographer-notifications-ui.js.txt');
 write(bundle,s);
}
const sw='dist/web/photobridge-sw-v710.js';s=read(sw);
if(!s.includes('/* PB2272 lab customer push */')){
 s=once(s,"const visible=windows.find(c=>c.visibilityState==='visible');","/* PB2272 lab customer push */\n    const customerLab=String(url).startsWith('/photographer/')&&Boolean(data.metadata?.labId||new URL(url,self.location.origin).searchParams.get('pbLab'));\n    const dest=new URL(url,self.location.origin).pathname.split('/')[1];\n    const visible=!customerLab&&windows.find(c=>c.visibilityState==='visible'&&new URL(c.url,self.location.origin).pathname.split('/')[1]===dest);");
 // R1661 installs an invoice-specialized click handler before this step.
 if(s.includes('if(isInvoice){'))s=once(s,'if(isInvoice){','if(isInvoice&&!new URL(target,self.location.origin).searchParams.has("pbLab")){');
 s=once(s,'for(const client of windows)','for(const client of windows.filter(c=>new URL(c.url,self.location.origin).pathname.split("/")[1]===new URL(target,self.location.origin).pathname.split("/")[1]))');
 write(sw,s);
}
const push='dist/web/photobridge-push-v728.js';s=read(push);
if(!s.includes('/* PB2272 RTL */')){
 s=once(s,"if(!base||!id)return;try{","if(!base||!id||params.has('pbLab'))return;try{");
 s=once(s,"el.className='pbPushToastV728';","el.className='pbPushToastV728';el.dir='rtl';");
 if(s.includes('if(pb1661OpenInvoice(payload))'))s=once(s,'if(pb1661OpenInvoice(payload))','if(!new URL(String(payload?.url||"/"),location.origin).searchParams.has("pbLab")&&pb1661OpenInvoice(payload))');
 s=s.replace(/(\bconst\s+SW\s*=\s*['"]\/photobridge-sw-v710\.js[^'"]*)(['"])/,(_m,url,quote)=>url+(url.includes('?')?'&':'?')+'notificationLab=r2272a'+quote);
 s=once(s,".pbPushToastV728 b{display:block;",".pbPushToastV728 b,.pbPushToastV728 p{direction:rtl;text-align:right;unicode-bidi:plaintext}.pbPushToastV728 b{display:block;");
 s+='\n/* PB2272 RTL */\n';write(push,s);
}
const index='dist/web/index.html';s=read(index);
if(!s.includes('pb2272NotificationRTL')){
 s=once(s,'</head>','<style id="pb2272NotificationRTL">.systemNotificationCenter,.systemNotificationCenterHead,.systemNotificationList,.systemNotificationList article,.systemNotificationList article>div,.systemNotificationList b,.systemNotificationList p,.systemNotificationList small{direction:rtl!important;text-align:right!important}.systemNotificationList p,.systemNotificationList b{unicode-bidi:plaintext}</style></head>');
 // Insert a new key early to preserve existing tail contracts from prior releases.
 for(const file of ['index-UIRefine-v655-r84.js','photobridge-push-v728.js']){
  const re=new RegExp(file.replace(/\./g,'\\.')+'\\?[^"\\s<>]+','g');
  const hits=[...s.matchAll(re)];if(hits.length!==1)throw Error('R2272 URL '+file+' '+hits.length);
  const url=hits[0][0];
  const revised=url.includes('&downloadRoot=r2270')?url.replace('&downloadRoot=r2270','&downloadRoot=r2270&notificationLab=r2272'):url+'&notificationLab=r2272';
  s=s.replace(url,revised);
 }
 write(index,s);
}
for(const p of [server,bundle,sw,push])execFileSync(process.execPath,['--check',p],{stdio:'inherit'});
console.log('[R2272] lab-labelled photographer notifications, exact record navigation and RTL');
