'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const moduleUrl=pathToFileURL(path.resolve('dist/api/shared-credentials.js')).href;
const pending={id:'placeholder',mobile:'09120000000',active:true,platform_role:'user',signup_pending_invite:true,password_hash:'random-placeholder-password'};
const verified={...pending,id:'verified',mobile_verified_at:'2026-12-09'};
const dbFor=rows=>({query:async()=>({rowCount:rows.length,rows})});
test('only genuine pre-registration rows need a new password; existing roles and verified accounts stay protected',async()=>{
 const m=await import(moduleUrl);
 assert.equal(m.invitePasswordRequired([]),true);
 assert.equal(m.invitePasswordRequired([pending]),true);
 for(const flag of ['photographer_enabled','photographer_profile_user_id','photographer_password_hash','public_retouch_enabled','signup_has_lab_role','signup_has_rental_role','signup_redeemed','signup_verified_history','account_deleted_at','mobile_verified_at']){
  assert.equal(m.invitePasswordRequired([{...pending,[flag]:true}]),false,flag);
 }
 assert.equal(m.invitePasswordRequired([{...pending,signup_pending_invite:false}]),false);
 assert.equal(m.invitePasswordRequired([{...pending,active:false}]),false);
 assert.equal(m.invitePasswordRequired([pending,verified]),false);
});
test('pending invitation keeps the chosen password, not the random placeholder; empty password is rejected',async()=>{
 const m=await import(moduleUrl);
 for(const kind of ['photographer','invite']){
  const db=dbFor([pending]);
  await assert.rejects(m.prepareSignupCredential(db,{kind,mobile:pending.mobile,payload:{existingCredentialUserId:pending.id},password:''}),e=>e.message==='password_too_short');
  const payload=await m.prepareSignupCredential(db,{kind,mobile:pending.mobile,payload:{existingCredentialUserId:pending.id},password:'chosen-new-password'});
  assert.equal(payload.sharedCredential.claimPending,true);assert.equal(payload.sharedCredential.userId,pending.id);assert.equal(payload.sharedCredential.linkOnly,undefined);
  assert.equal(await m.signupCredentialPasswordHash(db,payload,'chosen-new-password',p=>'hashed:'+p),'hashed:chosen-new-password');
  await m.lockSignupCredential(db,{mobile:pending.mobile,payload});
  await assert.rejects(m.lockSignupCredential(dbFor([{...pending,mobile_verified_at:'now'}]),{mobile:pending.mobile,payload}),e=>e.message==='existing_account_invalid');
 }
});
test('a previously registered account may only link; password is not replaced',async()=>{
 const m=await import(moduleUrl);
 const db=dbFor([{...verified,password_hash:'a'.repeat(32)+':'+ 'b'.repeat(128)}]);
 const payload=await m.prepareSignupCredential(db,{kind:'photographer',mobile:verified.mobile,payload:{existingUserId:verified.id,existingAccount:true},password:'ignored'});
 assert.equal(payload.sharedCredential.linkOnly,true);assert.equal(payload.sharedCredential.claimPending,undefined);
 assert.equal(await m.signupCredentialPasswordHash(db,payload,'ignored',()=>{throw Error('must not hash replacement')}),'a'.repeat(32)+':'+ 'b'.repeat(128));
});
test('public lookup and invite overlays preserve new-account password controls on both deployed variants',()=>{
 const api=fs.readFileSync('dist/api/server.js','utf8');assert.match(api,/body\.purpose==='invite'&&invitePasswordRequired\(rows\)/);
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/photobridge-signup-sms.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
  assert(ui.includes('purpose:/'));assert(ui.includes('?"invite":"signup"'));assert(html.includes('invitePassword=r2244'));
  const name=root+'/photobridge-v904r98-invite-stable.js';
  if(fs.existsSync(name)){const stable=fs.readFileSync(name,'utf8');assert(stable.includes('pb2244RestoreLabel'));assert(stable.includes("x.existingAccount.exists===false"));}
 }
});
