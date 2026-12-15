// Called only after commit. Never use a client-supplied recipient or invoice number.
export async function pb2313InvoiceNotice(pool,store,labId,invoiceId){
 if(!labId||!invoiceId)return
 const {rows:[invoice]}=await pool.query(
  `SELECT i.id,i.customer_id,i.order_id,i.number FROM invoices i
   WHERE i.lab_id=$1 AND i.id=$2 AND EXISTS (
    SELECT 1 FROM lab_memberships m WHERE m.lab_id=i.lab_id AND m.user_id=i.customer_id
     AND m.role='customer' AND m.active=true)`,[labId,invoiceId])
 if(!invoice)return
 await store(invoice.customer_id,'invoice_created',{
  invoiceId:invoice.id,invoiceNumber:invoice.number,orderId:invoice.order_id
 },labId)
}
export function photographerNoticePatch(source){
 function change(anchor,replacement){
  if(source.split(anchor).length!==2)throw Error('R2313 notice anchor: '+anchor)
  source=source.replace(anchor,()=>replacement)
 }
 // Acknowledging a price sheet on the website should not suppress native delivery.
 change('AND COALESCE(tariff_ack_at,now()) < $2','AND created_at <= $2')
 change("const pb2272LabEvents=new Set([","const pb2272LabEvents=new Set(['invoice_created',")
 change("if((event==='invoice_ready'||event==='invoice_pricing_ready')&&invoice)", "if((event==='invoice_created'||event==='invoice_ready'||event==='invoice_pricing_ready')&&invoice)")
 const copy='function customerEventNotificationCopy(event, data) {'
 change(copy,copy+`
    if(event==='invoice_created')return {title:'فاکتور صادر شد',message:'فاکتور شمارهٔ '+data.invoiceNumber+' برای شما صادر شد.'};`)
 // The manager event is deduplicated under an advisory lock per invoice.
 const manager='// Reuse the pre-existing Android/PWA Push service worker, badge and sound.'
 const notify="void pb2313InvoiceNotice(pool,storeCustomerSystemNotification,labId,"
 const failure=".catch(()=>console.warn('[photographer] invoice notification failed'));"
 change(manager,"if(event==='invoice_created')"+notify+"data.invoiceId||data.invoice?.id)"+failure+"\n    "+manager)
 const manual="await audit(a.userId, labId, 'finance.manual_invoice.create'"
 const start=source.indexOf(manual)
 if(start<0||!source.slice(start-80,start).includes("await c.query('COMMIT')"))throw Error('manual invoice commit')
 change(manual,notify+'invoice.id)'+failure+'\n                '+manual)
 return source+'\n;'+pb2313InvoiceNotice.toString()+'\n'
}
