import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const serverPath='dist/api/server.js',portalPath='dist/api/equipment-rental-portal.html';
const replaceOnce=(text,oldValue,newValue,label)=>{const count=text.split(oldValue).length-1;if(count!==1)throw new Error(`[R2164] expected one ${label} anchor, found ${count}`);return text.replace(oldValue,newValue)};
function patchServer(s){
 if(!s.includes("accounting_discount_exceeds_invoice_balance")){
  const start="    if (req.method === 'POST' && url.pathname === '/api/rental/accounting/entries') {";
  const end="    if (req.method === 'POST' && url.pathname === '/api/rental/accounting/settlement-sms') {";
  const a=s.indexOf(start),b=s.indexOf(end,a);if(a<0||b<a)throw new Error('[R2164] accounting route bounds missing');
  const route=String.raw`    if (req.method === 'POST' && (url.pathname === '/api/rental/accounting/entries' || url.pathname === '/api/rental/accounting/invoice-payment')) {
        // The Windows host queues the legacy entries path without an invoice link.
        const linkedReceipt = url.pathname === '/api/rental/accounting/invoice-payment';
        const shop = await equipmentRentalCurrentShop(a);
        if (!shop) return sendJson(res, 401, { error: 'rental_auth_required' });
        if (linkedReceipt && !['equipment_rental', 'equipment_sale', 'equipment_rental_sale', ''].includes(String(shop.business_category || '').trim().toLowerCase()))
            return sendJson(res, 403, { error: 'forbidden' });
        await ensureEquipmentRentalV620Schema();
        const b = await bodyJson(req, 120_000), kind = String(b.kind || 'payment'), amount = equipmentRentalMoney(b.amount), note = String(b.note || '').trim().slice(0, 500);
        if (!amount) return sendJson(res, 400, { error: 'accounting_amount_required' });
        let photographerId = String(b.photographerId || '').trim();
        if (!/^[0-9a-f-]{36}$/i.test(photographerId) && b.mobile) {
            const mobile = normalizeMobile(String(b.mobile || ''));
            const pq = await pool.query(\`SELECT u.id FROM equipment_rental_shop_memberships m JOIN users u ON u.id=m.user_id WHERE m.shop_id=$1 AND m.role='photographer' AND m.active=true AND right(regexp_replace(coalesce(u.mobile,''),'[^0-9]','','g'),10)=right(regexp_replace($2,'[^0-9]','','g'),10) LIMIT 2\`, [shop.id, mobile]);
            photographerId = pq.rowCount === 1 ? String(pq.rows[0].id) : '';
        }
        if (!/^[0-9a-f-]{36}$/i.test(photographerId)) return sendJson(res, 400, { error: 'accounting_photographer_required' });
        const mq = await pool.query(\`SELECT 1 FROM equipment_rental_shop_memberships WHERE shop_id=$1 AND user_id=$2 AND role='photographer' AND active=true LIMIT 1\`, [shop.id, photographerId]);
        if (!mq.rowCount) return sendJson(res, 404, { error: 'accounting_photographer_not_found' });
        const typeMap = { payment: ['payment','credit'], debit: ['adjustment_debit','debit'], credit: ['adjustment_credit','credit'], discount: ['adjustment_credit','credit'] };
        const mapped = typeMap[kind];
        if (!mapped) return sendJson(res, 400, { error: 'invalid_accounting_entry_kind' });
        const entryDate = equipmentRentalDate(b.entryDate) || new Date().toISOString().slice(0,10), id = crypto.randomUUID();
        const invoiceId=String(b.invoiceId||'').trim(),method=String(b.paymentMethod||'cash'),methods=['cash','card','cheque','transfer','other'];
        if(linkedReceipt&&(kind!=='payment'||!invoiceId))return sendJson(res,400,{error:'accounting_invoice_required'});
        if(kind==='payment'&&!methods.includes(method))return sendJson(res,400,{error:'invalid_payment_method'});
        if(kind==='discount'&&!invoiceId)return sendJson(res,400,{error:'accounting_invoice_required'});
        const c=await pool.connect();let invoice=null,bookingId=null,remaining=null;
        try{
          await c.query('BEGIN');
          if(invoiceId){
            if(!/^[0-9a-f-]{36}$/i.test(invoiceId)){await c.query('ROLLBACK');return sendJson(res,400,{error:'invalid_accounting_invoice'})}
            const iq=await c.query(\`SELECT id,booking_id,photographer_id,total_amount,invoice_number FROM equipment_rental_invoices WHERE id=$1 AND shop_id=$2 FOR UPDATE\`,[invoiceId,shop.id]);
            if(!iq.rowCount){await c.query('ROLLBACK');return sendJson(res,404,{error:'accounting_invoice_not_found'})}
            invoice=iq.rows[0];if(String(invoice.photographer_id)!==photographerId){await c.query('ROLLBACK');return sendJson(res,409,{error:'accounting_invoice_photographer_mismatch'})}
            bookingId=String(invoice.booking_id);
            const totals=await c.query(\`SELECT COALESCE(sum(amount) FILTER(WHERE entry_type='payment'),0)::bigint paid,COALESCE(sum(amount) FILTER(WHERE entry_type='adjustment_credit' AND coalesce(description,'') LIKE 'تخفیف فاکتور%'),0)::bigint discounted FROM equipment_rental_accounting_entries WHERE shop_id=$1 AND booking_id=$2\`,[shop.id,bookingId]);
            remaining=Math.max(0,Number(invoice.total_amount||0)-Number(totals.rows[0]?.paid||0)-Number(totals.rows[0]?.discounted||0));
            if(kind==='discount'&&amount>remaining){await c.query('ROLLBACK');return sendJson(res,409,{error:'accounting_discount_exceeds_invoice_balance',remaining})}
          }
          const methodLabel={cash:'نقدی',card:'کارت‌خوان',cheque:'چک',transfer:'کارت‌به‌کارت / انتقال بانکی',other:'سایر'}[method];
          let description=note|| (kind==='payment'?'دریافت از عکاس':kind==='debit'?'بدهکار دستی':kind==='discount'?'تخفیف فاکتور':'بستانکار دستی');
          if(kind==='discount')description=\`تخفیف فاکتور \${invoice.invoice_number||''}\${note?' · '+note:''}\`.trim();
          if(kind==='payment')description+=\` · روش دریافت: \${methodLabel}\`;
          await c.query(\`INSERT INTO equipment_rental_accounting_entries(id,shop_id,photographer_id,booking_id,entry_type,direction,amount,description,payment_method,entry_date,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)\`, [id, shop.id, photographerId, bookingId, mapped[0], mapped[1], amount, description, kind==='payment'?method:null, entryDate, a.userId]);
          await c.query('COMMIT');
        }catch(error){await c.query('ROLLBACK').catch(()=>{});throw error}finally{c.release()}
        await audit(a.userId, undefined, 'equipment_rental.accounting_entry', 'equipment_rental_accounting_entry', id, { shopId: shop.id, photographerId, kind, amount, invoiceId:invoice?.id||null, paymentMethod:kind==='payment'?method:null }).catch(() => {});
        return sendJson(res, 201, { ok: true, id, invoiceId:invoice?.id||null, remaining:remaining===null?null:Math.max(0,remaining-amount) });
    }
`.replaceAll('\\`','`').replaceAll('\\${','${');
  s=s.slice(0,a)+route+s.slice(b);
 }
 if(!s.includes('ALTER TABLE equipment_rental_accounting_entries ADD COLUMN IF NOT EXISTS payment_method text')){
  s=replaceOnce(s,"              amount bigint NOT NULL DEFAULT 0 CHECK (amount >= 0),\n              description text,\n              entry_date date NOT NULL DEFAULT current_date,\n              created_by uuid REFERENCES users(id) ON DELETE SET NULL,\n              created_at timestamptz NOT NULL DEFAULT now()\n            )`);","              amount bigint NOT NULL DEFAULT 0 CHECK (amount >= 0),\n              description text,\n              payment_method text,\n              entry_date date NOT NULL DEFAULT current_date,\n              created_by uuid REFERENCES users(id) ON DELETE SET NULL,\n              created_at timestamptz NOT NULL DEFAULT now()\n            )`);\n            await pool.query(`ALTER TABLE equipment_rental_accounting_entries ADD COLUMN IF NOT EXISTS payment_method text`);",'accounting schema');
 }
 if(!s.includes("'cdn-cache-control': 'no-store'")){
  const legacyOld="    const html = fs.readFileSync(full, 'utf8');\n    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': Buffer.byteLength(html), 'cache-control': 'no-store, max-age=0, must-revalidate', 'pragma': 'no-cache', 'expires': '0', 'x-robots-tag': robots, 'x-photobridge-build': 'v904r100f64', 'x-photobridge-deploy-revision': DEPLOY_REVISION });\n    res.end(html);";
  const compressedOld="    const {body: html, headers: encodingHeaders} = rentalHtmlPayload(req, full);\n    res.writeHead(200, { ...encodingHeaders, 'content-type': 'text/html; charset=utf-8', 'content-length': Buffer.byteLength(html), 'cache-control': 'no-store, max-age=0, must-revalidate', 'pragma': 'no-cache', 'expires': '0', 'x-robots-tag': robots, 'x-photobridge-build': 'v904r100f64', 'x-photobridge-deploy-revision': DEPLOY_REVISION });\n    res.end(req.method === 'HEAD' ? undefined : html);";
  const next="    let body, encodingHeaders;\n    if (fileName === 'equipment-rental-portal.html') {\n        let portalHtml = fs.readFileSync(full, 'utf8');\n        if (!portalHtml.includes('photobridge-r2164-store-finance.js?v=r2164')) {\n            const bodyEnd = portalHtml.lastIndexOf('</body>');\n            if (bodyEnd >= 0) portalHtml = portalHtml.slice(0, bodyEnd) + '<link rel=\"stylesheet\" href=\"/photobridge-r2164-store-finance.css?v=r2164\"><script defer src=\"/photobridge-r2164-store-finance.js?v=r2164\"></script>' + portalHtml.slice(bodyEnd);\n        }\n        body = Buffer.from(portalHtml);\n        encodingHeaders = {'vary': 'Accept-Encoding'};\n    } else {\n        ({body, headers: encodingHeaders} = rentalHtmlPayload(req, full));\n    }\n    res.writeHead(200, { ...encodingHeaders, 'content-type': 'text/html; charset=utf-8', 'content-length': body.length, 'cache-control': 'no-store, no-cache, max-age=0, must-revalidate, proxy-revalidate, no-transform', 'cdn-cache-control': 'no-store', 'surrogate-control': 'no-store', 'pragma': 'no-cache', 'expires': '0', 'x-robots-tag': robots, 'x-photobridge-build': 'v904r100f64', 'x-photobridge-deploy-revision': DEPLOY_REVISION });\n    res.end(req.method === 'HEAD' ? undefined : body);";
  const compressionCount=(s.match(/function rentalHtmlPayload\(/g)||[]).length;
  s=replaceOnce(s, compressionCount ? compressedOld : legacyOld, next, 'rental response compression/cache headers');
 }
 if(!s.includes('invoice_paid_amount'))s=replaceOnce(s,"pool.query(`SELECT inv.id,inv.invoice_number,inv.booking_id,inv.total_amount,inv.deposit_amount,inv.issued_at,\n          to_char(b.rental_start,'YYYY-MM-DD')", "pool.query(`SELECT inv.id,inv.invoice_number,inv.booking_id,inv.total_amount,inv.deposit_amount,inv.issued_at,\n          COALESCE((SELECT sum(pe.amount) FROM equipment_rental_accounting_entries pe WHERE pe.shop_id=inv.shop_id AND pe.booking_id=inv.booking_id AND pe.entry_type='payment'),0)::bigint invoice_paid_amount,\n          COALESCE((SELECT sum(de.amount) FROM equipment_rental_accounting_entries de WHERE de.shop_id=inv.shop_id AND de.booking_id=inv.booking_id AND de.entry_type='adjustment_credit' AND coalesce(de.description,'') LIKE 'تخفیف فاکتور%'),0)::bigint invoice_discount_amount,\n          COALESCE((SELECT sum(CASE WHEN ae.direction='debit' THEN ae.amount ELSE -ae.amount END) FROM equipment_rental_accounting_entries ae WHERE ae.shop_id=inv.shop_id AND ae.photographer_id=inv.photographer_id AND NOT (ae.booking_id IS NOT NULL AND ae.entry_type IN ('booking_charge','booking_reversal') AND EXISTS (SELECT 1 FROM equipment_rental_bookings cb WHERE cb.id=ae.booking_id AND cb.status IN ('pending_approval','rejected','cancelled')))),0)::bigint account_balance,\n          to_char(b.rental_start,'YYYY-MM-DD')",'invoice totals');
 return s;
}
function patchPortal(s){
 if(!s.includes("paymentMethod:f.paymentMethod?.value"))s=replaceOnce(s,"note:f.note.value})});message('#accountingMsg','سند حسابداری ثبت شد.'","note:f.note.value,invoiceId:f.invoiceId?.value||'',paymentMethod:f.paymentMethod?.value||'cash'})});message('#accountingMsg','سند حسابداری ثبت شد.'",'accounting form payload');
 const ledgerOld="const rendered=rows.map(x=>{running+=x.direction==='debit'?Number(x.amount||0):-Number(x.amount||0);return '<tr><td>'+dateFa(x.entry_date||x.created_at)+'</td><td>'+esc(x.description||'—')+'</td><td>'+esc(accountTypeLabel(x.entry_type))+'</td><td class=\"entryDebit\">'+(x.direction==='debit'?money(x.amount):'—')+'</td><td class=\"entryCredit\">'+(x.direction==='credit'?money(x.amount):'—')+'</td><td class=\"'+(running>0?'balanceDebt':running<0?'balanceCredit':'')+'\">'+(running===0?'تسویه':money(Math.abs(running)))+'</td></tr>'}).reverse().join('');";
 if(!s.includes("'روش دریافت: '+esc(method)")){const i=s.lastIndexOf(ledgerOld);if(i<0)throw new Error('[R2164] ledger display anchor missing');s=s.slice(0,i)+s.slice(i).replace(ledgerOld,"const rendered=rows.map(x=>{running+=x.direction==='debit'?Number(x.amount||0):-Number(x.amount||0);const method=x.payment_method?({cash:'نقدی',card:'کارت‌خوان',cheque:'چک',transfer:'انتقال بانکی',other:'سایر'}[x.payment_method]||x.payment_method):'';return '<tr><td>'+dateFa(x.entry_date||x.created_at)+'</td><td>'+esc(x.description||'—')+(method?'<small>روش دریافت: '+esc(method)+'</small>':'')+'</td><td>'+esc(accountTypeLabel(x.entry_type))+'</td><td class=\"entryDebit\">'+(x.direction==='debit'?money(x.amount):'—')+'</td><td class=\"entryCredit\">'+(x.direction==='credit'?money(x.amount):'—')+'</td><td class=\"'+(running>0?'balanceDebt':running<0?'balanceCredit':'')+'\">'+(running===0?'تسویه':money(Math.abs(running)))+'</td></tr>'}).reverse().join('');")}
 if(!s.includes("accounting_discount_exceeds_invoice_balance'?'مبلغ تخفیف"))s=replaceOnce(s,"x.error==='accounting_amount_required'?'مبلغ را وارد کن.':'ثبت سند حسابداری انجام نشد.'","x.error==='accounting_amount_required'?'مبلغ را وارد کن.':x.error==='accounting_discount_exceeds_invoice_balance'?'مبلغ تخفیف از مانده فاکتور بیشتر است.':x.error==='accounting_invoice_required'?'برای تخفیف، فاکتور را انتخاب کن.':x.error==='accounting_invoice_photographer_mismatch'?'فاکتور انتخابی متعلق به این عکاس نیست.':'ثبت سند حسابداری انجام نشد.'",'accounting validation message');
 if(!s.includes('pb2164-store-finance.js?v=r2164')){const i=s.lastIndexOf('</body>');if(i<0)throw new Error('[R2164] portal body end missing');s=s.slice(0,i)+'<link rel="stylesheet" href="/photobridge-r2164-store-finance.css?v=r2164"><script defer src="/photobridge-r2164-store-finance.js?v=r2164"></script>'+s.slice(i)}
 return s;
}
export function run(){
 let server=fs.readFileSync(serverPath,'utf8'),portal=fs.readFileSync(portalPath,'utf8');
 server=patchServer(server);portal=patchPortal(portal);
 fs.writeFileSync(serverPath,server);fs.writeFileSync(portalPath,portal);
 execFileSync(process.execPath,['--check','dist/api/server.js'],{stdio:'inherit'});
 execFileSync(process.execPath,['--check','dist/web/photobridge-r2164-store-finance.js'],{stdio:'inherit'});
 console.log('[R2164] Store invoice settlement, discount, payment method and header polish applied.');
}
if(import.meta.url===new URL(`file://${process.argv[1]}`).href)run();
