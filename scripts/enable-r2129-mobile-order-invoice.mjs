import fs from 'node:fs';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';

function once(source,before,after){
 if(source.split(before).length!==2)throw Error('R2129 missing or ambiguous anchor: '+before.slice(0,110));
 return source.replace(before,()=>after);
}

export function patchOrders(source){
 if(source.includes('pb2129MobileInvoice'))return source;
 const detail='e.jsx("button",{className:"detail",onClick:()=>y(De),children:"جزئیات"})';
 // Earlier build stages may decorate or suppress the old invoice button.
 const railStart=source.indexOf('className:"customerOrderQuickActions"');
 const railEnd=source.indexOf(detail,railStart);
 if(railStart<0||railEnd<railStart||railEnd-railStart>3000)throw Error('R2129 order action rail not found: '+source.slice(railStart,railStart+1200));
 const rail=source.slice(railStart,railEnd);
 const legacy=/e\.jsx\("button",\{([^{}]*?)children:"(?:(?:مشاهده )?فاکتور|PDF)"\}\)/g;
 const tagged=rail.replace(legacy,(button,props)=>{
  if(/className:"[^"]*"/.test(props))return button.replace(/className:"([^"]*)"/,(_,classes)=>'className:"'+classes+' pb2129LegacyInvoice"');
  return button.replace('e.jsx("button",{','e.jsx("button",{className:"pb2129LegacyInvoice",');
 });
 source=source.slice(0,railStart)+tagged+source.slice(railEnd);

 source=once(source,detail,detail+', De.invoice_id&&e.jsx("button",{type:"button",className:"pb2129MobileInvoice",title:"مشاهده فاکتور","aria-label":"مشاهده فاکتور",onClick:()=>{if(De.invoice_id)window.dispatchEvent(new CustomEvent("pb1661-invoice-open",{detail:{invoiceId:String(De.invoice_id)}}))},children:"مشاهده فاکتور"})');
 const stagger='if(L(0),!Ce.length)return;let De=0;';
 // Render the first mobile screen at once, then batch the rest. Desktop animation is unchanged.
 if(!source.includes(stagger))return source; // preserve prior order rendering optimizations in the final bundle
 return once(source,stagger,'if(L(0),!Ce.length)return;if(window.matchMedia("(max-width:820px)").matches){let count=Math.min(Ce.length,8);L(count);if(count>=Ce.length)return;const timer=window.setInterval(()=>{count=Math.min(Ce.length,count+8);L(count);if(count>=Ce.length)window.clearInterval(timer)},40);return()=>window.clearInterval(timer)}let De=0;');
}

export function patchHome(source){
 if(source.includes('/* PB2129 parallel home status */'))return source;
 const before='const [wallet, simplePrintUploadPilot] = await Promise.all([photographerWalletSnapshot(a.userId), simplePrintUploadPilotEnabled(a.userId)]);';
 source=once(source,before,'/* PB2129 parallel home status */ const [wallet, simplePrintUploadPilot, openStatus] = await Promise.all([photographerWalletSnapshot(a.userId), simplePrintUploadPilotEnabled(a.userId), labOpenStatus(labId)]);');
 return once(source,'profile: profile.rows[0] || {}, status: await labOpenStatus(labId), prices:', 'profile: profile.rows[0] || {}, status: openStatus, prices:');
}

export const css=`
/* PB2129 mobile-only order actions */
html body #root main.photographerMain .ordersWorkspace.liveCustomerOrders .customerOrderCard.liveOrderCard .customerOrderQuickRail .customerOrderQuickActions>button.pb2129MobileInvoice{display:none!important}
@media(max-width:820px){
 html body #root main.photographerMain .ordersWorkspace.liveCustomerOrders .customerOrderCard.liveOrderCard .customerOrderQuickRail .customerOrderQuickActions>button.pb2129LegacyInvoice{display:none!important}
 /* R2254: an issued invoice replaces the delete action, not an extra disabled button. */
 html body #root main.photographerMain .ordersWorkspace.liveCustomerOrders .customerOrderCard.liveOrderCard .customerOrderQuickRail .customerOrderQuickActions:has(>button.pb2129MobileInvoice)>button.danger{display:none!important}
 html body #root main.photographerMain .ordersWorkspace.liveCustomerOrders .customerOrderCard.liveOrderCard .customerOrderQuickRail .customerOrderQuickActions>button.detail{order:-2!important}
 html body #root main.photographerMain .ordersWorkspace.liveCustomerOrders .customerOrderCard.liveOrderCard .customerOrderQuickRail .customerOrderQuickActions>button.pb2129MobileInvoice{display:flex!important;align-items:center!important;justify-content:center!important;order:-1!important;min-height:34px!important;height:auto!important;white-space:normal!important;line-height:1.35!important;padding:4px 6px!important;color:#315efb!important;background:#eef3ff!important;border:1px solid #c4d2ff!important;border-radius:8px!important;box-sizing:border-box!important}
 html body #root main.photographerMain .ordersWorkspace.liveCustomerOrders .customerOrderCard.liveOrderCard .customerOrderQuickRail .customerOrderQuickActions>button.pb2129MobileInvoice:disabled{opacity:.65!important;color:#667085!important;background:#f4f5f7!important;border-color:#dfe5ef!important;cursor:default!important}
}
`;
export function patchHtml(source){
 if(source.includes('id="pb2129MobileInvoiceStyle"'))return source;
 // The rental documents also contain print-template HTML strings; patch only the real head.
 const head=/<\/head>\s*<body\b/i;
 if(!head.test(source))throw Error('R2129 real document head missing');
 source=source.replace(head,match=>'<style id="pb2129MobileInvoiceStyle">'+css+'</style>'+match);
 return source.replace(/index-UIRefine-v655-r84\.js(?:\?[^"'<>\s]*)?/g,u=>u+(u.includes('?')?'&':'?')+'mobileInvoice=r2129');
}
function write(path,source){
 const bytes=Buffer.from(source);fs.writeFileSync(path,bytes);
 for(const [ext,encode] of [['.br',zlib.brotliCompressSync],['.gz',zlib.gzipSync]])if(fs.existsSync(path+ext))fs.writeFileSync(path+ext,encode(bytes));
}
export function run(){
 const bundle='dist/web/assets/index-UIRefine-v655-r84.js',server='dist/api/server.js';
 write(bundle,patchOrders(fs.readFileSync(bundle,'utf8')));
 write(server,patchHome(fs.readFileSync(server,'utf8')));
 for(const path of [bundle,server])execFileSync(process.execPath,['--check',path],{stdio:'inherit'});
 for(const path of ['dist/web/index.html','dist/api/equipment-rental-book.html','dist/api/equipment-rental-portal.html'])write(path,patchHtml(fs.readFileSync(path,'utf8')));
 console.log('[R2129] Mobile active order invoice and faster first paint; parallel home status.');
}
if(process.argv[1]?.endsWith('enable-r2129-mobile-order-invoice.mjs'))run();
