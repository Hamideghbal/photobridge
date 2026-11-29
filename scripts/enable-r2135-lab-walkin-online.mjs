import fs from 'node:fs';
import {brotliCompressSync, gzipSync} from 'node:zlib';

function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) throw Error('R2135 missing unique anchor: '+before.slice(0,100));
  return source.replace(before, () => after);
}

export function manualOrderNotification(row) {
  if (!row.manual_order_id) return row;
  const {manual_order_id, downloaded, invoice_issued, ...notification} = row;
  const title = notification.title.includes('دستی') ? notification.title : 'سفارش دستی · '+notification.title;
  const stages = (downloaded ? '✓ دانلود شد' : '○ در انتظار دانلود')+' · '+
    (invoice_issued ? '✓ فاکتور صادر شد' : '○ در انتظار صدور فاکتور');
  return {
    ...notification,
    title,
    message: notification.message+'\n'+stages,
    metadata: {...notification.metadata, manualOrder: true, downloaded, invoiceIssued: invoice_issued}
  };
}

export function patchServer(source) {
  if (source.includes('/* R2135 manual order notifications */')) return source;
  const oldQuery = 'SELECT id,event_key,title,message,metadata,read_at,created_at FROM system_notifications WHERE recipient_lab_id=$1 AND ${mobileFilter} ORDER BY created_at DESC LIMIT $3';
  const query = `SELECT n.id,n.event_key,n.title,n.message,n.metadata,n.read_at,n.created_at,
                    o.id manual_order_id,o.downloaded_at IS NOT NULL downloaded,
                    EXISTS(SELECT 1 FROM invoices i WHERE i.lab_id=o.lab_id AND i.order_id=o.id) invoice_issued
                    FROM (SELECT * FROM system_notifications WHERE recipient_lab_id=$1 AND \${mobileFilter} ORDER BY created_at DESC LIMIT $3) n
                    LEFT JOIN orders o ON n.event_key='order_submitted' AND o.lab_id=n.recipient_lab_id
                        AND o.id=CASE WHEN n.metadata->>'orderId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
                            THEN (n.metadata->>'orderId')::uuid END
                        AND o.source IN ('lab_delegated','walkin')
                    ORDER BY n.created_at DESC`;
  source = replaceOnce(source, oldQuery, query);
  source = replaceOnce(source, ", [labId, managerMobile])\n    ]);\n    return sendJson(res, 200, { notifications: items.rows, unread:",
    ", [labId, managerMobile])\n    ]);\n    return sendJson(res, 200, { notifications: items.rows.map(manualOrderNotification), unread:");
  source = replaceOnce(source, 'function labEventNotificationCopy(event, data) {',
    '/* R2135 manual order notifications */\n'+manualOrderNotification.toString()+'\nfunction labEventNotificationCopy(event, data) {');
  const type = "        const album = String(data?.mode || 'print') === 'album';";
  source = replaceOnce(source,type,type+`
        if (['lab_delegated','walkin'].includes(data?.source))
            return { title: album ? 'سفارش دستی آلبوم' : 'سفارش دستی · حضوری', message: \`سفارش\${notificationOrderNo(data)}\${data?.customerName ? \` از \${data.customerName}\` : ''} ثبت شد\${data?.files ? \` · \${data.files} فایل\` : ''}.\` };`);
  const sms = "const invoiceSms=await (smsBody.sendOrderSms===true?dispatchIntakeOrderSms:dispatchIntakeInvoiceSms)({pool,sendSms,normalizeMobile},labId,orderId).catch(()=>({requested:smsBody.sendInvoiceSms===true,status:'pending'}));";
  return replaceOnce(source,sms,`// The committed order and its invoice can be shown while the SMS provider responds.
            const smsRequested=smsBody.sendInvoiceSms===true;
            const deliverInvoiceSms=()=>(smsBody.sendOrderSms===true?dispatchIntakeOrderSms:dispatchIntakeInvoiceSms)({pool,sendSms,normalizeMobile},labId,orderId);
            const deferInvoiceSms=localPhotoInvoice&&smsBody.sendOrderSms!==true;
            const invoiceSms=deferInvoiceSms
                ? {requested:smsRequested,status:smsRequested?'pending':'not_requested'}
                : await deliverInvoiceSms().catch(()=>({requested:smsRequested,status:'pending'}));
            if(deferInvoiceSms&&submitted._invoice&&smsRequested)
                void deliverInvoiceSms().catch(e=>console.error('Intake invoice SMS failed',e?.message||e));`);
}

export function run() {
  const file='dist/api/server.js';
  const contents=patchServer(fs.readFileSync(file,'utf8'));
  fs.writeFileSync(file,contents);
  for(const [suffix, compress] of [['.gz',gzipSync],['.br',brotliCompressSync]]) {
    if(fs.existsSync(file+suffix)) fs.writeFileSync(file+suffix,compress(contents));
  }
}
if(process.argv[1]?.endsWith('enable-r2135-lab-walkin-online.mjs')) run();
