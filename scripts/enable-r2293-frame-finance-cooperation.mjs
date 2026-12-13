import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
function once(s,a,b){if(s.split(a).length!==2)throw Error('R2293 anchor missing: '+a.slice(0,120));return s.replace(a,()=>b)}
export function patchServer(s){
 if(s.includes('/* R2293 approved collaboration */'))return s;
 // All customer catalog/select/finance/checkout routes use this common gate.
 s=once(s,"    if(channel==='sale'){const sq=await db.query('SELECT business_category FROM equipment_rental_shops WHERE id=$1',[shopId]);if(isProductionShop(sq.rows[0]))return true;}",
  "    /* R2293 approved collaboration */\n    // Frame/chassis uses the same active photographer membership gate as equipment.");
 s=once(s,"canBuy:available&&(previewPrivate||reachAllows(shop,'sale',viewer))","canBuy:available&&(!isProductionShop(shop)||Boolean(shop.connected))&&(previewPrivate||reachAllows(shop,'sale',viewer))");
 // Recheck inside the checkout transaction: revocation may race the initial route check.
 s=once(s,"const out=await createProductionOrders(c,{shop,userId:a.userId,items:b.items,body:b,price:equipmentSalePrice});",
  "const membership=await c.query(\"SELECT 1 FROM equipment_rental_shop_memberships WHERE shop_id=$1 AND user_id=$2 AND role='photographer' AND active=true FOR SHARE\",[shopId,a.userId]);if(!membership.rowCount)throw Object.assign(new Error('rental_shop_scope_forbidden'),{status:403});\n        const out=await createProductionOrders(c,{shop,userId:a.userId,items:b.items,body:b,price:equipmentSalePrice});");
 // Historical production orders can be processed without silently approving collaboration.
 s=once(s,"if(b.action==='confirm'){await equipmentRentalEnsurePhotographerLink(c,shop.id,order.buyer_user_id);await frameLedger(c,order);}",
  "if(b.action==='confirm'){await frameLedger(c,order);}");
 // The common receipt list, marks and unlinked accounting entries are shop-scoped.
 // Keep production-linked bank receipt corrections in the original production flow.
 const start=s.indexOf('async function pb2186ReceiptsRoute(');
 const end=s.indexOf('async function equipmentRentalAccountingOverview(',start);
 if(start<0||end<=start)throw Error('R2293 receipt handler missing');
 let part=s.slice(start,end);
 part=once(part,"['equipment_rental','equipment_sale','equipment_rental_sale',''].includes(String(shop.business_category||'').trim().toLowerCase())",
 "['equipment_rental','equipment_sale','equipment_rental_sale','','frame','chassis','frame_chassis'].includes(String(shop.business_category||'').trim().toLowerCase())");
 part=once(part,"row.booking_id||row.manual_invoice_id||!row.photographer_id","row.booking_id||row.manual_invoice_id||row.sale_order_id||!row.photographer_id");
 return s.slice(0,start)+part+s.slice(end);
}
export function patchBook(s){
 if(s.includes('/* R2293 approved cooperation */'))return s;
 s=once(s,"action=pbProductionStore(s)?'<span class=\"storeCompactShopAction\">ورود و سفارش</span>':s.connected?","action=s.connected?");
 s=once(s,"connected=Boolean(s.connected)||pbProductionStore(s)","connected=Boolean(s.connected)");
 s=once(s,"state=pbProductionStore(s)&&!s.connected?'تأیید عضویت با اولین سفارش':connected?","state=connected?");
 s=once(s,"if(!target.connected&&!pbProductionStore(target)){","/* R2293 approved cooperation */if(!target.connected){");
 return s.replace('فروشگاه‌های فقط‌فروش هم برای همه قابل مشاهده‌اند.','فروشگاه‌های فقط‌فروش برای درخواست همکاری قابل مشاهده‌اند؛ ورود پس از تأیید همکاری امکان‌پذیر است.');
}
export function patchFinance(s){
 if(s.includes('/* R2293 shared finance presentation */'))return s;
 s=once(s,"const active=()=>typeof data!=='undefined'&&!data?.staffMode&&equipmentCategory(data?.shop);",
 "/* R2293 shared finance presentation */\nconst frameCategory=shop=>!!shop&&['frame','chassis','frame_chassis'].includes(String(shop.business_category||'').trim().toLowerCase());\nconst active=()=>typeof data!=='undefined'&&!data?.staffMode&&(equipmentCategory(data?.shop)||frameCategory(data?.shop));");
 // Production orders are not rental invoices. Preserve original bank-transfer flow.
 s=once(s,"const availableInvoices=()=>(accountingData?.invoices||[]).filter(invoice=>String(invoice.photographer_id)===f.person.value);",
 "const availableInvoices=()=>(accountingData?.invoices||[]).filter(invoice=>!frameCategory(data?.shop)&&String(invoice.photographer_id)===f.person.value);");
 s=once(s,"!r.booking_id&&!r.manual_invoice_id?","!r.booking_id&&!r.manual_invoice_id&&!r.sale_order_id?");
 s=once(s,"!row.booking_id&&!row.manual_invoice_id)openCorrection(row)","!row.booking_id&&!row.manual_invoice_id&&!row.sale_order_id)openCorrection(row)");
 const anchor=" if(!p||!l)return;";
 s=once(s,anchor,anchor+"\n if(frameCategory(data?.shop)&&i){const picker=q('[data-pb2180-invoice-picker]'),select=q('#pb855FinanceInvoicePhotographer'),range=q('#pb890InvoiceRange');if(picker&&picker.parentElement!==i)i.prepend(picker);else if(!picker&&select&&select.parentElement!==i)i.prepend(select);if(range&&range.parentElement!==i)i.append(range);}");
 return s;
}
export function patchPortal(s){
 if(s.includes('id="pb2293FrameFinance"'))return s;
 const re=/<script id="pb2187EquipmentFinanceRuntime">([\s\S]*?)<\/script>/g;
 if([...s.matchAll(re)].length!==1)throw Error('R2293 inline finance runtime missing');
 s=s.replace(re,(_,inner)=>'<script id="pb2187EquipmentFinanceRuntime">'+patchFinance(inner)+'</script>');
 s=s.replace(/photobridge-r2186-equipment-finance\.js\?[^"'<> \t\r\n]+/g,url=>url+'&r2293');
 // Reuse the exact shared toolbar styles and table renderer; do not activate
 // the equipment-only rental invoice writer for production orders.
 const css='/* R2293 frame financial presentation */\nhtml body.rentalAppReady.pb2186Equipment #accounting #pb1442StoreBar [data-pb1442-mode="invoices"]{display:flex!important;align-items:center!important;gap:6px!important;direction:rtl!important;flex-wrap:nowrap!important}html body.rentalAppReady.pb2186Equipment #accounting #pb1442StoreBar [data-pb1442-mode="invoices"][hidden]{display:none!important}\nhtml body.rentalAppReady.pb2186Equipment #accounting #pb1442StoreBar #pb890InvoiceRange{display:flex!important;flex-flow:row nowrap!important;align-items:center!important;gap:6px!important;padding:0!important;margin:0!important;width:auto!important;min-width:0!important;background:transparent!important;border:0!important;box-shadow:none!important}html body.rentalAppReady.pb2186Equipment #accounting #pb1442StoreBar #pb890InvoiceRange label{display:block!important;font-size:0!important;min-width:0!important;margin:0!important}\n';
 // The portal contains nested printable HTML templates with their own closing body tags.
 const at=s.lastIndexOf('</body>');
 if(at<0)throw Error('R2293 outer portal closing body missing');
 return s.slice(0,at)+'<style id="pb2293FrameFinance">'+css+'</style>'+s.slice(at);
}
function write(file,s){
 const b=Buffer.from(s);fs.writeFileSync(file,b);
 if(fs.existsSync(file+'.gz'))fs.writeFileSync(file+'.gz',gzipSync(b));
 if(fs.existsSync(file+'.br'))fs.writeFileSync(file+'.br',brotliCompressSync(b));
}
export function run(){
 const targets=[['dist/api/server.js',patchServer],['dist/api/equipment-rental-book.html',patchBook],['dist/web/photobridge-r2186-equipment-finance.js',patchFinance],['dist/api/equipment-rental-portal.html',patchPortal]];
 for(const [file,patch] of targets){const out=patch(fs.readFileSync(file,'utf8'));if(file.endsWith('finance.js'))new Function(out);write(file,out);}
 execFileSync(process.execPath,['--check','dist/api/server.js'],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2293] frame finance shares equipment UI; photographer entry and checkout require approved cooperation');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)run();
