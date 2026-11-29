import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import {manualOrderNotification, patchServer} from './enable-r2135-lab-walkin-online.mjs';

test('manual notifications show only stages confirmed on the server', () => {
  const online = {title:'سفارش جدید', message:'ثبت شد', metadata:{source:'customer'}};
  assert.equal(manualOrderNotification(online),online);
  const manual={...online,manual_order_id:'order',downloaded:true,invoice_issued:false,metadata:{source:'lab_delegated'}};
  const pending=manualOrderNotification(manual);
  assert.match(pending.title,/سفارش دستی/);
  assert.match(pending.message,/✓ دانلود شد · ○ در انتظار صدور فاکتور/);
  assert.deepEqual(pending.metadata,{source:'lab_delegated',manualOrder:true,downloaded:true,invoiceIssued:false});
  const completed=manualOrderNotification({...manual,invoice_issued:true});
  assert.match(completed.message,/✓ دانلود شد · ✓ فاکتور صادر شد/);
});

test('the lab endpoint hydrates status from lab-scoped orders and invoices',()=>{
  const server=fs.readFileSync('dist/api/server.js','utf8');
  assert.equal(patchServer(server),server);
  assert.match(server,/o\.lab_id=n\.recipient_lab_id/);
  assert.match(server,/o\.downloaded_at IS NOT NULL downloaded/);
  assert.match(server,/i\.lab_id=o\.lab_id AND i\.order_id=o\.id/);
  assert.match(server,/if\(deferInvoiceSms&&submitted\._invoice&&smsRequested\)\s*void deliverInvoiceSms/);
});
