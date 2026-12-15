import test from 'node:test'
import assert from 'node:assert/strict'
import {pb2313DeleteOrder} from './r2313-lab-delete.mjs'

const cancelled={ok:true,order:{id:'1352',status:'cancelled'}}
async function run(result,check){
 const events=[]
 await pb2313DeleteOrder({id:'1352'},async(url,options)=>{
  if(options.method==='DELETE'){
   events.push('delete')
   if(result instanceof Error)throw result
   return result
  }
  events.push('verify')
  if(!url.startsWith('/api/lab/orders/1352?check='))return null
  return check
 },()=>events.push('removed'),async()=>{events.push('refresh');throw Error('offline')},message=>events.push(message))
 return events
}
test('refresh failure cannot reverse confirmed deletion',async()=>{
 assert.deepEqual(await run(cancelled),['delete','removed','refresh'])
})
test('lost response checks the same order without another mutation',async()=>{
 assert.deepEqual(await run(Error('timeout'),cancelled),['delete','verify','removed','refresh'])
})
test('wrong order, unavailable or pending never counted as deleted',async()=>{
 for(const data of [null,{order:{id:'other',status:'cancelled'}},{order:{id:'1352',status:'pending'}}]){
  const events=await run(Error('timeout'),data)
  assert.deepEqual(events.slice(0,3),['delete','verify','refresh'])
  assert.match(events[3],/نتیجه/)
 }
})
test('server rejection is explained',async()=>{
 assert.match((await run(Error('order_print_started'))).at(-1),/چاپ/)
})
