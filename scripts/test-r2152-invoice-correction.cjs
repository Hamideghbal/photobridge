'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {patch2152,pb2152CorrectionRow,pb2152Submit}=require('./r2152-invoice-correction.cjs');
const target={id:'invoice-1',number:25,customer_id:'customer',customer_name:'Studio'};
const correction={id:'corr-1',target_id:target.id,target_type:'invoice',document_number:'COR-1',amount:250,created_at:'2026-12-01T10:00:00Z',correction_kind:'invoice_decrease',note:'reason'};
test('real server identity and signed corrections, queued/mismatched rows rejected',()=>{
 assert.equal(pb2152CorrectionRow({correction},target).total,-250);
 assert.equal(pb2152CorrectionRow({correction:{...correction,correction_kind:'invoice_increase'}},target).total,250);
 assert.equal(pb2152CorrectionRow({queued:true,correction},target),null);
 assert.equal(pb2152CorrectionRow({correction:{...correction,target_id:'wrong'}},target),null);
});
function fixture(result,extra={}){
 const events=[];
 const args={target,form:{note:'reason',amount:'250',direction:'decrease'},status:label=>{events.push('pending');return{finish:state=>events.push(state)}},paint:async()=>events.push('paint'),post:async payload=>{events.push('post');assert.equal(payload.targetId,target.id);return result},reveal:row=>{assert.equal(row.id,correction.id);events.push('reveal')},close:()=>events.push('close'),refresh:()=>events.push('refresh'),failure:()=>events.push('invalid'),...extra};
 return {events,args};
}
test('confirmed row revealed before success; refresh never delays success',async()=>{
 const {events,args}=fixture({correction});await pb2152Submit(args);
 assert.deepEqual(events,['pending','paint','post','reveal','close','confirmed','refresh']);
});
test('queued, unknown, invalid, rejected and concurrent clicks never show false success',async()=>{
 for(const [result,expected] of [[{queued:true,correction},['pending','paint','post','close','queued']],[{},['pending','paint','post','unknown']]]){
  const {events,args}=fixture(result);await pb2152Submit(args);assert.deepEqual(events,expected);
 }
 let f=fixture({}, {form:{note:'reason',amount:'0',direction:'decrease'}});await pb2152Submit(f.args);assert.deepEqual(f.events,['invalid']);
 f=fixture({}, {status:()=>null});await pb2152Submit(f.args);assert.deepEqual(f.events,[]);
 f=fixture({}, {post:async()=>{throw {data:{error:'invalid_correction_amount'}}}});await pb2152Submit(f.args);assert.deepEqual(f.events,['pending','paint','rejected']);
});
test('web/native final bundle contains progress, immediate commit, signed documents and cache key',()=>{
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
  assert.equal(patch2152(ui),ui);assert(ui.includes('await pb2152Submit({target:K.target'));
  assert(ui.includes('reveal:(row,result)=>ra.flushSync('));assert(ui.includes('pb2151PendingDocuments.current.set(String(row.id),row)'));
  assert(html.includes('invoiceCorrection=r2152'));
 }
});
