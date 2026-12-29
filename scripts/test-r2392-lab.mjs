import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {reconcileLabInviteCustomers} from '../dist/api/lab-invite-preregistration.js'
test('dashboard repair skips previously removed user under lock even with old SMS and opening balance',async()=>{
 const seen=[]
 const db={release(){},async query(sql,args){
   seen.push(sql)
   if(sql.includes('SELECT id,name FROM users'))return {rows:[{id:'p'}],rowCount:1}
   if(sql.includes('FROM platform_settings')){assert.deepEqual(args,['lab','p']);return {rowCount:1}}
   return {rowCount:0,rows:[]}
 }}
 const pool={connect:async()=>db,query:async sql=>{assert.match(sql,/removed_customer/);return {rows:[{mobile:'09123456789',previous_debt:100}]}}}
 await reconcileLabInviteCustomers({pool},{labId:'lab'})
 assert.equal(seen.at(-1),'COMMIT')
 assert.ok(!seen.some(q=>/INSERT|UPDATE users/.test(q)))
})
test('quote route scopes queries by lab and never writes an invoice, finance or user record',async()=>{
 const src=fs.readFileSync('scripts/r2392-routes.txt','utf8')
 const run=new Function('pool','labId','url','req','bodyJson','sendJson','res','return (async()=>{'+src+'})()')
 const calls=[],pool={async query(sql,params){calls.push([sql,params]);assert.match(sql,/lab_proformas/);assert.doesNotMatch(sql,/invoice|ledger|payment|UPDATE|users/i);return {rows:[{id:params[1]}]}}}
 const body={id:'12345678-1234-4234-8234-123456789012',customer:'نام',note:'',days:7,items:[{title:'چاپ',qty:3,price:2000}],total:1,labId:'other'}
 const request=(data,method='POST')=>run(pool,'lab',new URL('https://local/api/lab/proformas'+(method==='DELETE'?'?id='+data.id:'')),{method},async()=>data,(_,status)=>status,{})
 for(const days of [0,null,1.5,undefined,3651])assert.equal(await request({...body,days}),400)
 assert.equal(await request({...body,items:[]}),400)
 assert.equal(calls.length,0)
 assert.equal(await request(body),200)
 assert.equal(calls[0][1][5],6000)
 assert.equal(await request(null,'GET'),200)
 assert.equal(await request({id:'invalid'},'DELETE'),400)
 assert.equal(await request(body,'DELETE'),200)
 assert.match(calls.at(-1)[0],/DELETE FROM lab_proformas WHERE lab_id=\$1 AND id=\$2/)
 assert.deepEqual(calls.at(-1)[1],['lab',body.id])
 assert.ok(calls.every(([,args])=>args[0]==='lab'))
})
test('both invoice toolbars use the isolated quote dialog',()=>{
 for(const root of ['dist/web/','dist/web/lab-desktop-ui/']){
  const s=fs.readFileSync(root+'assets/index-UIRefine-v655-r84.js','utf8')
  assert.ok(s.includes('onClick:()=>pb2392Quotes(E)'))
  if(root.includes('desktop'))assert.ok(s.includes('window.pb2392LabGuides=signal'))
 }
})
