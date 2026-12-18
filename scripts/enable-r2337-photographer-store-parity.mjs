import fs from 'node:fs';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2337 missing or ambiguous anchor: '+a.slice(0,100));return s.replace(a,()=>b)};
const insert=(s,tag,content,last=false)=>{const i=last?s.lastIndexOf(tag):s.indexOf(tag);if(i<0)throw Error('R2337 missing '+tag);return s.slice(0,i)+content+s.slice(i)};
const read=p=>fs.readFileSync(p,'utf8');
const write=(p,s)=>{fs.writeFileSync(p,s);if(fs.existsSync(p+'.gz'))fs.writeFileSync(p+'.gz',gzipSync(s));if(fs.existsSync(p+'.br'))fs.writeFileSync(p+'.br',brotliCompressSync(s))};
const fontCSS=`@font-face{font-family:PB2337Header;src:url('/assets/photobridge-handover-vazirmatn.woff2') format('woff2');font-style:normal;font-weight:100 900;font-display:swap}
html body :is(#pb1126ChromeHost #pb1126DesktopHeader,#photographerRoleHeaderV710,#photographerStoreRoleHeader,.photographerStoreIdentityBar,.pb1126UtilityBar){font-family:PB2337Header,Vazirmatn,Tahoma,sans-serif!important}
html body :is(#pb1126ChromeHost #pb1126DesktopHeader,#photographerRoleHeaderV710,#photographerStoreRoleHeader,.photographerStoreIdentityBar,.pb1126UtilityBar) :is(button,a,span,div,strong,b,small,nav,label):not([class*="icon" i]):not([class*="symbol" i]){font-family:PB2337Header,Vazirmatn,Tahoma,sans-serif!important}`;
const bookCSS=`
html body.pb2337OuterFinance #financePanel .financeTabsV813{display:none!important}
html body #financePanel.pb2331CameraFinance .financeSectionHeadingV813{display:none!important}
html body.pb2337OuterFinance #financePanel :is(.invoiceListToolbarV813,.statementToolbarV813,#pb2331PaymentsToolbar){position:relative!important;top:auto!important;margin-top:0!important}
html body #financePanel .financeSummaryV815{margin:8px 0!important}
.pb2337QueueCard{display:grid;gap:4px;padding:12px;margin:6px 0;border:1px solid #d5e4fa;background:#f4f8ff;border-radius:10px;color:#23436d;font-size:12px}.pb2337QueueCard small{color:#486078}
[data-enter-store-r96][aria-busy="true"]{opacity:.82;cursor:wait}
`;
const bust=s=>s.replace(/((?:pb-photo-offline|photobridge-r1126-desktop-navigation|photobridge-r1095-customer-stock)\.js)(\?[^"'<> \t\r\n]*)?/g,(all,name,query)=>all.includes('r2337=1')?all:name+(query?query+'&':'?')+'r2337=1');
export function patchBook(s,runtime){
 if(s.includes('id="pb2337StoreRuntime"'))return s;
 const anchor='async function submitRentalBooking(retryProfile=true){return pb2100SubmitRentalBooking(retryProfile)}';
 s=once(s,anchor,'async function submitRentalBooking(retryProfile=true){if(window.pb2337RentalOffline?.()&&window.pb2337RentalQueue)return window.pb2337QueueBooking();return pb2100SubmitRentalBooking(retryProfile)}');
 // All stores using the shared financial workspace use the same range controls.
 const camera="const camera=()=>{const s=selectedShopRecord();return ['equipment_rental','equipment_sale','equipment_rental_sale'].includes(String(s?.business_category||''))};";
 if(!s.includes(camera))throw Error('R2337 finance scope missing');
 s=s.replaceAll(camera,'const camera=()=>Boolean(selectedShopRecord());');
 s=insert(s,'</head>','<style id="pb2337HeaderFonts">'+fontCSS+'</style>');
 s=insert(s,'</body>','<style id="pb2337StoreStyle">'+bookCSS+'</style><script id="pb2337StoreRuntime">'+runtime+'</script>',true);
 return bust(s);
}
export function patchNav(s){
 if(s.includes('pb2337StoreFinance'))return s;
 const legacy="const controls=pb1631Finance?[...doc.querySelectorAll('.financeSectionTabs>button')]:[];";
 const ordered="const controls=pb1631Finance?['فاکتورها','حساب معین','دریافت‌ها'].map(label=>[...doc.querySelectorAll('.financeSectionTabs>button')].find(button=>button.textContent.trim()===label)).filter(Boolean):[];";
 // R2000 renames the photographer payment tab after R1635 has ordered it.
 const current=ordered.replace('دریافت‌ها','پرداخت‌ها');
 const anchor=[current,ordered,legacy].find(candidate=>s.split(candidate).length===2);
 if(!anchor)throw Error('R2337 missing or ambiguous finance controls anchor');
 s=once(s,anchor,"const pb2337StoreFinance=active==='store'&&!choosing&&!!doc?.querySelector('#financePanel.mobileActive #financeContent')&&doc.querySelector('#financeContent').style.display!=='none';\n  "+anchor.replace('const controls=','const controls=pb2337StoreFinance?[...doc.querySelectorAll(\'.financeTabsV813>button\')]:')+"\n  if(active==='store'&&doc?.body)doc.body.classList.toggle('pb2337OuterFinance',pb2337StoreFinance&&controls.length>0);");
 s=once(s,"const next=controls.map(button=>button.textContent.trim()).join('|');","const next=(pb2337StoreFinance?'store|':'lab|')+controls.map(button=>button.textContent.trim()).join('|');");
 return once(s,"currentDocument()?.querySelectorAll('.financeSectionTabs>button')","currentDocument()?.querySelectorAll(pb2337StoreFinance?'.financeTabsV813>button':'.financeSectionTabs>button')");
}
export function patchOffline(s,runtime){
 if(s.includes('pb-photo-rental-queue-v1'))return s;
 s=once(s,'async function snapshot(url,secret,response){','async function snapshot(url,secret,response,namespace=cacheName){');
 s=once(s,'const cache=await caches.open(cacheName)','const cache=await caches.open(namespace)');
 return once(s,' // The gallery API issues short-lived download URLs.',runtime+'\n // The gallery API issues short-lived download URLs.');
}
export function patchStock(s){
 if(s.includes('pb2337RentalOffline'))return s;
 s=once(s,'async function refresh(force=false){',`async function refresh(force=false){
 if(strict()&&window.pb2337RentalOffline?.()){
  signature='';result=null;seq++;const dated=ready(body());
  for(const card of qa('#items label.item')){const cb=card.querySelector('input.pick'),qty=card.querySelector('input.qty');if(!cb||!qty)continue;cb.disabled=!dated;qty.disabled=!dated;qty.max='99';cb.dataset.pbR1098StockGuard='1';card.classList.remove('pbR1095ItemUnavailable','pbRentalItemUnavailable');card.querySelector('.pbR1095ItemStock')?.remove()}
  status(dated?'موجودی پس از اتصال بررسی می‌شود؛ سفارش آفلاین رزرو قطعی نیست.':'ابتدا تاریخ آفیش را انتخاب کنید.');return;
 }`);
 return once(s,'async function checkFinal(e){\n if(!strict())return;','async function checkFinal(e){\n if(!strict()||window.pb2337RentalOffline?.())return;');
}
export function patchServer(s){
 if(s.includes('photographer_rental_queue_receipts'))return s;
 const start=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/customer/equipment-rental/bookings') {"),end=s.indexOf('const customerRentalPayment =',start);
 if(start<0||end<0)throw Error('R2337 rental handler missing');
 let part=s.slice(start,end);
 const anchor="const b = await bodyJson(req, 300_000), shopId = String(b.shopId || ''), items = equipmentRentalItemsInput(b.items), startDate = equipmentRentalDate(b.startDate), endDate = equipmentRentalDate(b.endDate);";
 part=once(part,anchor,anchor+`
        const queueId=b.clientRequestId==null?null:String(b.clientRequestId);
        if(queueId&&(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(queueId)||String(b.clientOwnerId)!==String(a.userId)||b.zibalRequestId))return sendJson(res,400,{error:'invalid_offline_rental_request'});
        const queueHash=queueId?crypto.createHash('sha256').update(JSON.stringify([shopId,startDate,endDate,[...items].sort((a,b)=>a.itemId.localeCompare(b.itemId)),String(b.notes||'').trim()])).digest('hex'):null;
        if(queueId){
         const receipt=(await pool.query('SELECT payload_hash,response FROM photographer_rental_queue_receipts WHERE actor_id=$1 AND request_id=$2',[a.userId,queueId])).rows[0];
         if(receipt)return receipt.payload_hash===queueHash?sendJson(res,200,receipt.response):sendJson(res,409,{error:'offline_request_conflict'});
        }`);
 part=once(part,"await c.query('BEGIN');",`await c.query('BEGIN');
            if(queueId){
             await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['pb2337-rental:'+a.userId+':'+queueId]);
             const receipt=(await c.query('SELECT payload_hash,response FROM photographer_rental_queue_receipts WHERE actor_id=$1 AND request_id=$2',[a.userId,queueId])).rows[0];
             if(receipt){await c.query('COMMIT');return receipt.payload_hash===queueHash?sendJson(res,200,receipt.response):sendJson(res,409,{error:'offline_request_conflict'});}
            }`);
 const commit="await c.query('COMMIT');\n            await audit(a.userId, undefined, 'equipment_rental.photographer_booking_create'";
 part=once(part,commit,"if(queueId)await c.query('INSERT INTO photographer_rental_queue_receipts(actor_id,request_id,payload_hash,response) VALUES($1,$2,$3,$4::jsonb)',[a.userId,queueId,queueHash,JSON.stringify(created)]);\n            "+commit);
 return s.slice(0,start)+part+s.slice(end);
}
export function run(){
 const nav='dist/web/photobridge-r1126-desktop-navigation.js',book='dist/api/equipment-rental-book.html',index='dist/web/index.html',offline='dist/web/pb-photo-offline.js',stock='dist/web/photobridge-r1095-customer-stock.js',server='dist/api/server.js';
 const b=patchBook(read(book),read('scripts/r2337-store-runtime.js')),n=patchNav(read(nav)),o=patchOffline(read(offline),read('scripts/r2337-rental-queue-runtime.js')),t=patchStock(read(stock)),v=patchServer(read(server));
 const i=bust(insert(read(index),'</head>','<style id="pb2337HeaderFonts">'+fontCSS+'</style>'));
 for(const code of [n,o,t])new Function(code);
 for(const m of b.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 for(const [p,s] of [[book,b],[index,i],[nav,n],[offline,o],[stock,t],[server,v]])write(p,s);
 console.log('[R2337] photographer header font, shared Lab/Store finance tabs, entry feedback, encrypted offline rental outbox');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();

