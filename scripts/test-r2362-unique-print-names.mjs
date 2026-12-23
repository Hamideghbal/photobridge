import test from 'node:test';
import assert from 'node:assert/strict';
import {planUniquePrintNames,makePrintOrderNamesUnique} from '../dist/api/unique-print-names.js';
const f=(id,name,prepared=null)=>({id,original_name:name,print_name:prepared});
test('same names, case, JPEG conversion and preexisting suffix stay distinct',()=>{
 const rows=[f('a','DSC.JPG'),f('b','dsc.jpg'),f('c','DSC_2.jpg'),f('d','DSC.png','DSC.jpg'),f('e','DSC.jpg')];
 assert.deepEqual(planUniquePrintNames(rows),[f('b','dsc_3.jpg'),f('d','DSC_4.png','DSC_4.jpg'),f('e','DSC_5.jpg')]);
 assert.equal(rows[1].original_name,'dsc.jpg');
});
test('copy marker and extension preserved; no change for unique files',()=>{
 assert.deepEqual(planUniquePrintNames([f('a','photo = 3.jpg'),f('b','photo = 3.jpg')]),[f('b','photo_2 = 3.jpg')]);
 assert.deepEqual(planUniquePrintNames([f('a','image.jpg'),f('b','another.tif','another.jpg')]),[]);
});
test('long duplicate names retain unique suffix before extension',()=>{
 const name='X'.repeat(135)+'.jpg';
 const [next]=planUniquePrintNames([f('a',name),f('b',name)]);
 assert.match(next.original_name,/_2\.jpg$/);assert(next.original_name.length<=110);
});
test('updates only scoped file names, not object keys, photo IDs or counts; idempotent',async()=>{
 const rows=[f('a','a.jpg'),f('b','a.jpg')],calls=[];
 const c={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith('SELECT id FROM orders'))return{rowCount:1};
 if(sql.startsWith('SELECT id,original_name'))return{rows};
 assert.match(sql,/SET original_name=\$4,print_name=\$5 WHERE id=\$1 AND order_id=\$2 AND lab_id=\$3 AND customer_id=\$6/);
 const item=rows.find(x=>x.id===params[0]);item.original_name=params[3];item.print_name=params[4];return{rowCount:1}}};
 const scope={orderId:'order',labId:'lab',customerId:'owner'};
 assert.equal(await makePrintOrderNamesUnique(c,scope),1);
 assert.deepEqual(calls[2].params,['b','order','lab','a_2.jpg',null,'owner']);
 assert.equal(await makePrintOrderNamesUnique(c,scope),0);
});
test('already submitted or inaccessible orders never updated',async()=>{
 let calls=0;await assert.rejects(makePrintOrderNamesUnique({query:async()=>{calls++;return{rowCount:0}}},{orderId:'order',labId:'lab',customerId:'owner'}),/not_uploading/);assert.equal(calls,1);
});
test('prepared names participate even if original names differ',()=>{
 const rows=[f('a','first.tif','same.jpg'),f('b','second.psd','same.jpg')];
 assert.deepEqual(planUniquePrintNames(rows),[f('b','second_2.psd','same_2.jpg')]);
});
