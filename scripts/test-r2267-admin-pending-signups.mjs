import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const code=fs.readFileSync('dist/api/server.js','utf8');
test('manual approval is internal, role-scoped, current and transaction audited',async()=>{
 const guard=fs.readFileSync('scripts/r2267-manual-signup-approval.js.txt','utf8');
 const api=new Function(guard+'\nreturn {pb2267ManualAuthority,pb2267LockManualApproval,pb2267RecordApproval}')();
 const row={id:'id',mobile:'09120000000',kind:'photographer',status:'failed',created_at:new Date()};
 let calls=[];const db={query:async(sql,args)=>{calls.push(sql);return {rows:sql.startsWith('SELECT *')?[row]:sql.startsWith('SELECT id')?[{id:'id'}]:[]}}};
 await assert.rejects(api.pb2267LockManualApproval(db,'photographer','id',{actorId:'admin',mobile:row.mobile}),/forbidden/);
 const auth={authority:api.pb2267ManualAuthority,actorId:'admin',mobile:row.mobile,reason:'identity checked'};
 assert.equal(await api.pb2267LockManualApproval(db,'photographer','id',auth),row);
 row.status='used';await assert.rejects(api.pb2267LockManualApproval(db,'photographer','id',auth),/signup_not_pending/);
 row.status='pending';await assert.rejects(api.pb2267LockManualApproval(db,'photographer','id',{...auth,mobile:'09121111111'}),/signup_not_pending/);
 assert(code.includes("if(!requireRole(a,'platform_admin')||!a.userId)"));
 assert(code.includes('if(manual)await pb2267RecordApproval(c,manual,challengeId,userId,mobile'));
 assert(code.includes("if (existingAccount && !manual)"));
 assert(code.includes('smsDeliveryFailed:true,manualApprovalAvailable:true'));
 const routes=fs.readFileSync('scripts/r2267-admin-signup-routes.js.txt','utf8');
 assert(!routes.includes('createSession('));
 assert(!routes.includes('password_hash'));
});

test('R2268 sends a login notification after approval and does not undo approval on SMS failure',async()=>{
 const guard=fs.readFileSync('scripts/r2267-manual-signup-approval.js.txt','utf8');
 let calls=[];let fail=false;
 const send=async args=>{calls.push(args);if(fail)throw Error('sms_not_configured')};
 const notify=new Function('sendSms',guard+'\nreturn pb2268SendApprovalSms')(send);
 const input={userId:'user',mobile:'09120000000',challengeId:'id',actorId:'admin'};
 assert.deepEqual(await notify(input),{smsSent:true});
 assert.equal(calls[0].mobile,input.mobile);
 assert.match(calls[0].message,/https:\/\/photobridge\.ir\/photographer\/login/);
 fail=true;assert.deepEqual(await notify(input),{smsSent:false,smsError:'sms_not_configured'});
 assert(code.includes('if(manual){const notice=await pb2268SendApprovalSms'));
 assert(code.includes('const notice=await pb2268SendApprovalSms({userId:out.userId'));
 assert(!calls[0].chargePhotographerId);
});
