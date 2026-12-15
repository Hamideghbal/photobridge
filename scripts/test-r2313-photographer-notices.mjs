import test from 'node:test'
import assert from 'node:assert/strict'
import {pb2313InvoiceNotice} from './r2313-photographer-notices.mjs'

test('only the persisted invoice owner receives a creation notice',async()=>{
 const events=[]
 const pool={query:async(sql,params)=>{
  assert.deepEqual(params,['lab','invoice'])
  assert.match(sql,/i.lab_id=\$1 AND i.id=\$2/)
  assert.match(sql,/m.user_id=i.customer_id/)
  assert.match(sql,/m.role='customer' AND m.active=true/)
  return {rows:[{id:'invoice',number:432,order_id:'order',customer_id:'recipient'}]}
 }}
 await pb2313InvoiceNotice(pool,(...args)=>events.push(args),'lab','invoice')
 assert.deepEqual(events,[['recipient','invoice_created',{invoiceId:'invoice',invoiceNumber:432,orderId:'order'},'lab']])
})
test('unmatched lab or inactive recipient never broadcasts a notice',async()=>{
 await pb2313InvoiceNotice({query:async()=>({rows:[]})},()=>assert.fail(),'other','invoice')
})
